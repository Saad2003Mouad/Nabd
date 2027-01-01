import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ApiError, apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { Badge, Card, ErrorBanner, LoadingView, PrimaryButton } from '@/components/ui';
import { colors, radius, space } from '@/theme';

type Branch = { id: string; name: string; city: string | null; address?: string | null };
type Service = { id: string; name: string; durationMinutes: number; price: string; currency: string };
type WorkLocation = {
  organization: { id: string; name: string; city: string | null; type: string; timezone: string; branches: Branch[]; services: Service[] };
  branch: Branch | null;
};
type DoctorSummary = { id: string; user: { name: string }; specialties: string[]; yearsOfExperience: number; organizations: Array<{ organization: { id: string; name: string; city: string | null } }> };
type DoctorDetails = { id: string; user: { name: string }; specialties: string[]; yearsOfExperience: number; organizations: WorkLocation[] };
type Slot = { startAt: string; endAt: string };
type DateChoice = { key: string; label: string };

const typeLabels: Record<string, { ar: string; en: string }> = {
  HOSPITAL: { ar: 'مستشفى', en: 'Hospital' },
  CLINIC: { ar: 'عيادة', en: 'Clinic' },
  MEDICAL_CENTER: { ar: 'مركز طبي', en: 'Medical center' },
  LABORATORY: { ar: 'مختبر', en: 'Laboratory' },
  IMAGING_CENTER: { ar: 'مركز أشعة', en: 'Imaging center' },
};

export default function BookAppointmentScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string }>();
  const initialQuery = typeof params.q === 'string' ? params.q : '';
  const { status, token } = useAuth();
  const { ar, t } = useLocale();
  const [query, setQuery] = useState(initialQuery);
  const [doctors, setDoctors] = useState<DoctorSummary[]>([]);
  const [doctor, setDoctor] = useState<DoctorDetails | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<WorkLocation | null>(null);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [serviceId, setServiceId] = useState('');
  const [dateKey, setDateKey] = useState('');
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [loadingDoctor, setLoadingDoctor] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState('');

  const locations = useMemo(() => {
    if (!doctor) return [];
    return doctor.organizations.flatMap((work) => {
      const branches = work.branch ? [work.branch] : work.organization.branches;
      return branches.map((candidate) => ({ ...work, branch: candidate }));
    });
  }, [doctor]);
  const service = selectedLocation?.organization.services.find((item) => item.id === serviceId) ?? null;
  const dateChoices = useMemo(() => createDateChoices(selectedLocation?.organization.timezone ?? 'Asia/Aden', ar), [ar, selectedLocation]);

  async function searchDoctors(term?: string) {
    setLoadingDoctors(true);
    setError('');
    setDoctor(null);
    setSelectedLocation(null);
    setBranch(null);
    setServiceId('');
    setSlots([]);
    setSlot(null);
    const searchTerm = (term ?? query).trim();
    try {
      const result = await apiRequest<{ items: DoctorSummary[] }>('/api/v1/public/doctors?page=1&pageSize=30' + (searchTerm ? `&q=${encodeURIComponent(searchTerm)}` : ''));
      setDoctors(result.items ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : (ar ? 'تعذر البحث عن الأطباء.' : 'Could not search for doctors.'));
    } finally {
      setLoadingDoctors(false);
    }
  }

  async function chooseDoctor(item: DoctorSummary) {
    setLoadingDoctor(true);
    setError('');
    setSelectedLocation(null);
    setBranch(null);
    setServiceId('');
    setDateKey('');
    setSlots([]);
    setSlot(null);
    try {
      const details = await apiRequest<DoctorDetails>(`/api/v1/public/doctors/${item.id}`);
      setDoctor(details);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : (ar ? 'تعذر تحميل مواقع عمل الطبيب.' : 'Could not load the clinician’s practice locations.'));
    } finally {
      setLoadingDoctor(false);
    }
  }

  function chooseLocation(item: WorkLocation) {
    setSelectedLocation(item);
    setBranch(item.branch);
    setServiceId(item.organization.services[0]?.id ?? '');
    setDateKey('');
    setSlots([]);
    setSlot(null);
  }

  const loadSlots = useCallback(async () => {
    if (!doctor || !selectedLocation || !branch || !service || !dateKey) {
      setSlots([]);
      setSlot(null);
      return;
    }
    setLoadingSlots(true);
    setError('');
    setSlots([]);
    setSlot(null);
    const params = new URLSearchParams({
      organizationId: selectedLocation.organization.id,
      branchId: branch.id,
      doctorProfileId: doctor.id,
      serviceId: service.id,
      date: dateKey,
    });
    try {
      const result = await apiRequest<{ slots: Slot[] }>(`/api/v1/public/appointments/slots?${params.toString()}`);
      setSlots(result.slots ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : (ar ? 'تعذر تحميل الأوقات المتاحة.' : 'Could not load available times.'));
    } finally {
      setLoadingSlots(false);
    }
  }, [ar, branch, dateKey, doctor, selectedLocation, service]);

  useEffect(() => { void loadSlots(); }, [loadSlots]);

  useEffect(() => {
    if (initialQuery.trim()) void searchDoctors(initialQuery);
    // Run only for the initial deep link query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function confirmBooking() {
    if (!doctor || !selectedLocation || !branch || !service || !slot || !token) return;
    setBooking(true);
    setError('');
    try {
      const appointment = await apiRequest<{ reference: string; status: string }>('/api/v1/appointments', {
        token,
        method: 'POST',
        body: {
          organizationId: selectedLocation.organization.id,
          branchId: branch.id,
          doctorProfileId: doctor.id,
          serviceId: service.id,
          startAt: slot.startAt,
          type: 'IN_PERSON',
          idempotencyKey: `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`,
        },
      });
      Alert.alert(
        ar ? 'تم تأكيد موعدك' : 'Appointment confirmed',
        ar ? `رقم الموعد ${appointment.reference}. يمكنك مراجعة التفاصيل في صفحة مواعيدي.` : `Reference ${appointment.reference}. You can review the details in My appointments.`,
      );
      router.replace('/(tabs)/appointments');
    } catch (caught) {
      const message = caught instanceof ApiError && caught.status === 409
        ? (ar ? 'لم يعد هذا الوقت متاحًا. حدّث الأوقات واختر موعدًا آخر.' : 'That time is no longer available. Refresh and choose another slot.')
        : caught instanceof Error ? caught.message : (ar ? 'تعذر إنشاء الموعد.' : 'Could not create the appointment.');
      setError(message);
      setSlot(null);
    } finally {
      setBooking(false);
    }
  }

  if (status === 'signedOut') return <Redirect href="/login" />;
  if (status === 'offline') return <Redirect href="/" />;
  if (status === 'loading') return <SafeAreaView style={styles.safe}><LoadingView label={ar ? 'جارٍ التحقق من الجلسة…' : 'Checking your session…'} /></SafeAreaView>;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          contentContainerStyle={styles.content}
        >
        <View style={styles.heading}>
          <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name={ar ? 'arrow-forward' : 'arrow-back'} size={18} color={colors.navy} /></Pressable>
          <View style={styles.headingCopy}>
            <Text style={[styles.title, ar && styles.rtl]}>{ar ? 'احجز موعدًا' : 'Book a visit'}</Text>
            <Text style={[styles.subtitle, ar && styles.rtl]}>{ar ? 'اختر طبيبًا ومكان عمله ووقتًا متاحًا.' : 'Choose a clinician, their practice location, and an available time.'}</Text>
          </View>
          <View style={styles.stepMark}><Text style={styles.stepNumber}>1</Text></View>
        </View>

        <Card style={styles.searchCard}>
          <Text style={[styles.sectionTitle, ar && styles.rtl]}>{ar ? 'ابحث عن طبيب' : 'Find a clinician'}</Text>
          <View style={styles.searchRow}>
            <TextInput value={query} onChangeText={setQuery} onSubmitEditing={() => void searchDoctors()} placeholder={ar ? 'الاسم أو التخصص' : 'Name or specialty'} placeholderTextColor={colors.textMuted} style={[styles.searchInput, ar && styles.rtl]} returnKeyType="search" />
            <Pressable onPress={() => void searchDoctors()} disabled={loadingDoctors} style={styles.searchButton}>
              {loadingDoctors ? <LoadingView label="" /> : <Ionicons name="search-outline" size={18} color={colors.white} />}
            </Pressable>
          </View>
        </Card>

        <ErrorBanner message={error} />

        {!doctor ? (
          <View style={styles.list}>
            {loadingDoctors ? <LoadingView label={ar ? 'جارٍ البحث…' : 'Searching…'} /> : null}
            {doctors.map((item) => (
              <Pressable key={item.id} onPress={() => void chooseDoctor(item)}>
                <Card style={styles.doctorCard}>
                  <View style={styles.doctorAvatar}><Ionicons name="person-outline" size={20} color={colors.navy} /></View>
                  <View style={styles.doctorCopy}>
                    <Text style={[styles.doctorName, ar && styles.rtl]}>{item.user.name}</Text>
                    <Text style={[styles.doctorSpecialty, ar && styles.rtl]}>{item.specialties.join(ar ? '، ' : ', ')}</Text>
                    <Text style={[styles.providerCount, ar && styles.rtl]}>{item.organizations.length} {ar ? 'موقع عمل مسجل' : 'practice locations'}</Text>
                  </View>
                  <Ionicons name={ar ? 'chevron-back' : 'chevron-forward'} size={17} color={colors.textMuted} />
                </Card>
              </Pressable>
            ))}
            {!loadingDoctors && !doctors.length ? <Card style={styles.tip}><Text style={[styles.tipText, ar && styles.rtl]}>{ar ? 'اكتب اسم الطبيب أو التخصص، ثم اضغط البحث لعرض الأطباء المعتمدين والمتاحين.' : 'Search by clinician name or specialty to see verified, available providers.'}</Text></Card> : null}
          </View>
        ) : (
          <>
            <Card style={styles.selectedDoctor}>
              <View style={styles.doctorAvatar}><Ionicons name="person-outline" size={20} color={colors.navy} /></View>
              <View style={styles.doctorCopy}>
                <Text style={[styles.doctorName, ar && styles.rtl]}>{doctor.user.name}</Text>
                <Text style={[styles.doctorSpecialty, ar && styles.rtl]}>{doctor.specialties.join(ar ? '، ' : ', ')}</Text>
              </View>
              <Pressable onPress={() => setDoctor(null)} style={styles.changeButton}><Text style={styles.changeText}>{ar ? 'تغيير' : 'Change'}</Text></Pressable>
            </Card>

            <Text style={[styles.sectionTitle, ar && styles.rtl]}>{ar ? 'اختر مكان عمل الطبيب' : 'Choose where the clinician works'}</Text>
            <Text style={[styles.helper, ar && styles.rtl]}>{ar ? 'قد يعمل الطبيب في أكثر من عيادة أو مستشفى. اختر الموقع الذي يناسبك.' : 'A clinician may work at several clinics or hospitals. Choose the location that works for you.'}</Text>
            {locations.map((item, index) => {
              const active = selectedLocation?.organization.id === item.organization.id && branch?.id === item.branch?.id;
              const typeLabel = typeLabels[item.organization.type]?.[ar ? 'ar' : 'en'] ?? item.organization.type;
              return (
                <Pressable key={`${item.organization.id}-${item.branch?.id}-${index}`} onPress={() => chooseLocation(item)}>
                  <Card style={[styles.locationCard, active && styles.activeCard]}>
                    <View style={[styles.locationIcon, active && styles.activeIcon]}><Ionicons name={item.organization.type === 'HOSPITAL' ? 'business-outline' : 'medkit-outline'} size={18} color={active ? colors.white : colors.navy} /></View>
                    <View style={styles.locationCopy}>
                      <View style={styles.locationNameLine}><Badge label={typeLabel} tone={active ? 'success' : 'soft'} /><Text style={[styles.locationName, ar && styles.rtl]}>{item.organization.name}</Text></View>
                      <Text style={[styles.locationDetail, ar && styles.rtl]}>{[item.branch?.name, item.branch?.city ?? item.organization.city, item.branch?.address].filter(Boolean).join(' · ')}</Text>
                      {!item.organization.services.length ? <Text style={[styles.unavailable, ar && styles.rtl]}>{ar ? 'لا توجد خدمة قابلة للحجز في هذا الموقع.' : 'No bookable service is configured at this location.'}</Text> : null}
                    </View>
                    {active ? <Ionicons name="checkmark-circle" size={18} color={colors.coral} /> : null}
                  </Card>
                </Pressable>
              );
            })}

            {selectedLocation?.organization.services.length ? (
              <>
                <Text style={[styles.sectionTitle, ar && styles.rtl]}>{ar ? 'الخدمة' : 'Service'}</Text>
                <View style={styles.chipList}>
                  {selectedLocation.organization.services.map((item) => <Pressable key={item.id} onPress={() => { setServiceId(item.id); setSlots([]); setSlot(null); }} style={[styles.chip, serviceId === item.id && styles.chipActive]}><Text style={[styles.chipText, serviceId === item.id && styles.chipTextActive]}>{item.name} · {item.durationMinutes} {ar ? 'د' : 'min'}</Text></Pressable>)}
                </View>
                {service ? <Text style={[styles.price, ar && styles.rtl]}>{ar ? 'رسوم الخدمة' : 'Service fee'}: {service.price} {service.currency}</Text> : null}

                <Text style={[styles.sectionTitle, ar && styles.rtl]}>{ar ? 'التاريخ' : 'Date'}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateList}>
                  {dateChoices.map((item) => <Pressable key={item.key} onPress={() => { setDateKey(item.key); setSlot(null); }} style={[styles.dateChip, dateKey === item.key && styles.dateChipActive]}><Text style={[styles.dateChipText, dateKey === item.key && styles.dateChipTextActive]}>{item.label}</Text></Pressable>)}
                </ScrollView>

                <Text style={[styles.sectionTitle, ar && styles.rtl]}>{ar ? 'الأوقات المتاحة' : 'Available times'}</Text>
                {loadingSlots ? <LoadingView label={ar ? 'جارٍ التحقق من الجدول…' : 'Checking availability…'} /> : null}
                {!loadingSlots && dateKey && !slots.length ? <Card style={styles.tip}><Text style={[styles.tipText, ar && styles.rtl]}>{ar ? 'لا توجد أوقات متاحة في هذا اليوم. اختر تاريخًا آخر.' : 'No times are available on this date. Choose another day.'}</Text></Card> : null}
                <View style={styles.slotList}>
                  {slots.map((item) => {
                    const active = slot?.startAt === item.startAt;
                    return <Pressable key={item.startAt} onPress={() => setSlot(item)} style={[styles.slotChip, active && styles.slotActive]}><Text style={[styles.slotText, active && styles.slotTextActive]}>{new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-GB', { timeZone: selectedLocation.organization.timezone, hour: 'numeric', minute: '2-digit' }).format(new Date(item.startAt))}</Text></Pressable>;
                  })}
                </View>
                {slot ? <Card style={styles.confirmCard}>
                  <Text style={[styles.confirmSummary, ar && styles.rtl]}>{doctor.user.name} · {selectedLocation.organization.name} · {branch?.name}</Text>
                  <Text style={[styles.confirmTime, ar && styles.rtl]}>{new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-GB', { timeZone: selectedLocation.organization.timezone, dateStyle: 'full', timeStyle: 'short' }).format(new Date(slot.startAt))}</Text>
                  <PrimaryButton label={ar ? 'تأكيد حجز الموعد' : 'Confirm appointment'} icon="checkmark-outline" onPress={() => void confirmBooking()} loading={booking} disabled={booking} tone="navy" />
                </Card> : null}
              </>
            ) : null}
          </>
        )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createDateChoices(timeZone: string, ar: boolean): DateChoice[] {
  const result: DateChoice[] = [];
  const now = new Date();
  for (let offset = 1; offset <= 10; offset += 1) {
    const date = new Date(now.getTime() + offset * 86_400_000);
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
    const value = (name: string) => parts.find((part) => part.type === name)?.value ?? '';
    const key = `${value('year')}-${value('month')}-${value('day')}`;
    result.push({ key, label: new Intl.DateTimeFormat(ar ? 'ar-YE' : 'en-GB', { timeZone, weekday: 'short', day: 'numeric', month: 'short' }).format(date) });
  }
  return result;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: space[4], paddingTop: space[3], paddingBottom: space[8], gap: space[3] },
  heading: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2], marginBottom: space[2] },
  back: { width: 38, height: 38, borderRadius: 13, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  headingCopy: { flex: 1, gap: 3 },
  title: { color: colors.navy, fontSize: 22, fontWeight: '900', textAlign: 'right' },
  subtitle: { color: colors.textMuted, fontSize: 10, lineHeight: 16, textAlign: 'right' },
  stepMark: { width: 30, height: 30, borderRadius: 11, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center' },
  stepNumber: { color: colors.white, fontSize: 12, fontWeight: '900' },
  searchCard: { gap: space[2] },
  sectionTitle: { color: colors.navy, fontSize: 13, fontWeight: '900', textAlign: 'right' },
  searchRow: { flexDirection: 'row-reverse', gap: space[2] },
  searchInput: { flex: 1, height: 44, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: space[3], backgroundColor: colors.canvas, color: colors.ink, fontSize: 12, textAlign: 'right' },
  searchButton: { width: 46, height: 44, borderRadius: radius.md, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  list: { gap: space[2] },
  doctorCard: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2] },
  selectedDoctor: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2], backgroundColor: colors.blueMist },
  doctorAvatar: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.coralMist, alignItems: 'center', justifyContent: 'center' },
  doctorCopy: { flex: 1, gap: 3 },
  doctorName: { color: colors.ink, fontSize: 12, fontWeight: '800', textAlign: 'right' },
  doctorSpecialty: { color: colors.blue, fontSize: 10, textAlign: 'right' },
  providerCount: { color: colors.textMuted, fontSize: 9, textAlign: 'right' },
  changeButton: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 9, backgroundColor: colors.surface },
  changeText: { color: colors.blue, fontSize: 9, fontWeight: '800' },
  helper: { color: colors.textMuted, fontSize: 10, lineHeight: 17, textAlign: 'right', marginTop: -space[2] },
  locationCard: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2], padding: space[3] },
  activeCard: { borderColor: colors.coral, borderWidth: 1.5 },
  locationIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: colors.blueMist, alignItems: 'center', justifyContent: 'center' },
  activeIcon: { backgroundColor: colors.navy },
  locationCopy: { flex: 1, gap: 4 },
  locationNameLine: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5 },
  locationName: { flex: 1, color: colors.ink, fontSize: 11, fontWeight: '800', textAlign: 'right' },
  locationDetail: { color: colors.textMuted, fontSize: 9, lineHeight: 15, textAlign: 'right' },
  unavailable: { color: colors.error, fontSize: 9, textAlign: 'right' },
  chipList: { gap: 7 },
  chip: { paddingHorizontal: 11, paddingVertical: 9, borderRadius: 11, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignSelf: 'flex-end' },
  chipActive: { borderColor: colors.coral, backgroundColor: colors.coralMist },
  chipText: { color: colors.textMuted, fontSize: 10, fontWeight: '700' },
  chipTextActive: { color: colors.navy },
  price: { color: colors.textMuted, fontSize: 9, textAlign: 'right' },
  dateList: { flexDirection: 'row', gap: 7, paddingVertical: 2 },
  dateChip: { minWidth: 72, alignItems: 'center', paddingHorizontal: 10, paddingVertical: 9, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  dateChipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  dateChipText: { color: colors.textMuted, fontSize: 9, fontWeight: '700' },
  dateChipTextActive: { color: colors.white },
  tip: { backgroundColor: colors.blueMist },
  tipText: { color: colors.navy, fontSize: 10, lineHeight: 17, textAlign: 'right' },
  slotList: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 },
  slotChip: { minWidth: 72, alignItems: 'center', paddingHorizontal: 11, paddingVertical: 9, borderRadius: 11, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  slotActive: { backgroundColor: colors.coralMist, borderColor: colors.coral },
  slotText: { color: colors.ink, fontSize: 10, fontWeight: '700' },
  slotTextActive: { color: colors.navy },
  confirmCard: { gap: space[2], backgroundColor: '#FFF7F4', borderColor: colors.coralMist },
  confirmSummary: { color: colors.ink, fontSize: 10, lineHeight: 17, textAlign: 'right', fontWeight: '700' },
  confirmTime: { color: colors.navy, fontSize: 11, fontWeight: '800', textAlign: 'right' },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
});
