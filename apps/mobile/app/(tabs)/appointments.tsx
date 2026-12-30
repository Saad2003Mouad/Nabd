import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest, type Appointment } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { useFocusedResource } from '@/lib/use-resource';
import { formatDateTime, statusLabel } from '@/lib/format';
import { Badge, Card, EmptyState, ErrorBanner, LoadingView, PrimaryButton } from '@/components/ui';
import { Screen } from '@/components/screen';
import { colors, radius, space } from '@/theme';

export default function AppointmentsScreen() {
  const router = useRouter();
  const { token } = useAuth();
  const { ar, t } = useLocale();
  const [workingId, setWorkingId] = useState('');
  const load = useCallback(() => apiRequest<{ items: Appointment[] }>('/api/v1/appointments', { token }).then((result) => result.items ?? []), [token]);
  const { data, loading, refreshing, error, refresh } = useFocusedResource(load);
  const now = Date.now();
  const appointments = [...(data ?? [])].sort((a, b) => {
    const aUpcoming = new Date(a.endAt).getTime() >= now && !['CANCELLED', 'COMPLETED', 'NO_SHOW'].includes(a.status);
    const bUpcoming = new Date(b.endAt).getTime() >= now && !['CANCELLED', 'COMPLETED', 'NO_SHOW'].includes(b.status);
    if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
    return aUpcoming ? a.startAt.localeCompare(b.startAt) : b.startAt.localeCompare(a.startAt);
  });

  function cancelAppointment(appointment: Appointment) {
    const confirm = async () => {
      setWorkingId(appointment.id);
      try {
        await apiRequest(`/api/v1/appointments/${appointment.id}/cancel`, { token, method: 'POST', body: { reason: 'Patient cancelled in the mobile app' } });
        await refresh(true);
      } catch (caught) {
        Alert.alert(ar ? 'تعذر إلغاء الموعد' : 'Could not cancel', caught instanceof Error ? caught.message : '');
      } finally {
        setWorkingId('');
      }
    };
    Alert.alert(
      ar ? 'إلغاء الموعد؟' : 'Cancel appointment?',
      ar ? 'سيتم تحديث حالة الموعد وإشعار المؤسسة.' : 'The appointment status will be updated and the provider will be notified.',
      [{ text: ar ? 'إبقاء الموعد' : 'Keep appointment', style: 'cancel' }, { text: ar ? 'إلغاء الموعد' : 'Cancel visit', style: 'destructive', onPress: () => void confirm() }],
    );
  }

  return (
    <Screen title={ar ? 'مواعيدي' : 'My appointments'} subtitle={ar ? 'مواعيدك الحقيقية مع الأطباء والمنشآت.' : 'Your appointments with doctors and care locations.'} refreshing={refreshing} onRefresh={() => void refresh(true)}>
      <PrimaryButton label={ar ? 'ابحث عن موعد جديد' : 'Book a new visit'} icon="add-outline" onPress={() => router.push('/book')} tone="navy" />
      {loading ? <LoadingView label={ar ? 'جارٍ تحميل مواعيدك…' : 'Loading your appointments…'} /> : null}
      <ErrorBanner message={error} onRetry={() => void refresh(true)} ar={ar} />
      {!loading && !error && appointments.length === 0 ? <Card><EmptyState title={ar ? 'لا توجد مواعيد بعد' : 'No appointments yet'} body={ar ? 'ستظهر هنا المواعيد التي تحجزها أو تشاركها معك منشأتك.' : 'Visits you book or receive from your provider will appear here.'} icon="calendar-outline" /></Card> : null}
      {appointments.map((appointment) => {
        const cancellable = ['PENDING', 'CONFIRMED', 'CHECKED_IN'].includes(appointment.status);
        const isPast = new Date(appointment.endAt).getTime() < Date.now();
        const tone = ['CANCELLED', 'NO_SHOW'].includes(appointment.status) ? 'danger' : appointment.status === 'COMPLETED' ? 'success' : isPast ? 'warning' : 'soft';
        return (
          <Card key={appointment.id} style={styles.card}>
            <View style={[styles.topLine, !ar && styles.ltrRow]}>
              <Badge label={statusLabel(appointment.status, ar)} tone={tone} />
              <Text style={styles.reference}>{appointment.reference}</Text>
            </View>
            <View style={[styles.providerLine, !ar && styles.ltrRow]}>
              <View style={styles.providerIcon}><Ionicons name="medical-outline" size={18} color={colors.navy} /></View>
              <View style={styles.providerText}>
                <Text style={[styles.doctor, ar && styles.rtl]}>{appointment.doctorProfile.user.name}</Text>
                <Text style={[styles.muted, ar && styles.rtl]}>{appointment.service?.name ?? (ar ? 'موعد طبي' : 'Medical visit')}</Text>
              </View>
            </View>
            <View style={styles.locationBox}>
              <Ionicons name="location-outline" size={15} color={colors.coral} />
              <Text style={[styles.locationText, ar && styles.rtl]}>{appointment.organization.name} · {appointment.branch?.name ?? (ar ? 'سيتم تحديد الفرع' : 'Location to be confirmed')}</Text>
            </View>
            {appointment.branch?.city ? <Text style={[styles.city, ar && styles.rtl]}>{appointment.branch.city}</Text> : null}
            <View style={styles.dateLine}>
              <Ionicons name="time-outline" size={15} color={colors.blue} />
              <Text style={styles.dateText}>{formatDateTime(appointment.startAt, appointment.organization.timezone, ar)}</Text>
            </View>
            {appointment.reason ? <Text style={[styles.reason, ar && styles.rtl]}>{appointment.reason}</Text> : null}
            {cancellable ? <Pressable disabled={workingId === appointment.id} onPress={() => cancelAppointment(appointment)} style={({ pressed }) => [styles.cancelButton, { opacity: pressed || workingId === appointment.id ? 0.6 : 1 }]}>
              <Text style={styles.cancelText}>{workingId === appointment.id ? (ar ? 'جارٍ الإلغاء…' : 'Cancelling…') : t('إلغاء الموعد', 'Cancel appointment')}</Text>
            </Pressable> : null}
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space[3] },
  topLine: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  ltrRow: { flexDirection: 'row' },
  reference: { fontSize: 10, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  providerLine: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2] },
  providerIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.blueMist, alignItems: 'center', justifyContent: 'center' },
  providerText: { flex: 1, gap: 3 },
  doctor: { fontSize: 14, fontWeight: '800', color: colors.ink, textAlign: 'right' },
  muted: { fontSize: 10, color: colors.textMuted, textAlign: 'right' },
  locationBox: { flexDirection: 'row-reverse', gap: 5, alignItems: 'center', backgroundColor: '#FFF7F4', borderRadius: radius.md, padding: space[2] },
  locationText: { flex: 1, fontSize: 11, color: colors.ink, textAlign: 'right', fontWeight: '600' },
  city: { marginTop: -space[2], fontSize: 10, color: colors.textMuted, textAlign: 'right' },
  dateLine: { flexDirection: 'row-reverse', gap: 6, alignItems: 'center' },
  dateText: { fontSize: 11, color: colors.navy, fontWeight: '700' },
  reason: { fontSize: 11, lineHeight: 18, color: colors.textMuted, textAlign: 'right' },
  cancelButton: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.redMist, borderRadius: 11 },
  cancelText: { color: colors.error, fontSize: 10, fontWeight: '800' },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
});
