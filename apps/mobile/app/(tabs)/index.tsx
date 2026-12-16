import { useCallback } from 'react';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { apiRequest, type Appointment, type Medication } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { useFocusedResource } from '@/lib/use-resource';
import { formatDateTime } from '@/lib/format';
import { Badge, Card, EmptyState, ErrorBanner, LoadingView, PrimaryButton } from '@/components/ui';
import { Screen, SectionHeading } from '@/components/screen';
import { colors, radius, space, type } from '@/theme';

type HomeData = {
  appointments: Appointment[];
  medications: Medication[];
  unread: number;
};

export default function PatientHome() {
  const router = useRouter();
  const { token, user } = useAuth();
  const { ar, t } = useLocale();
  const load = useCallback(async () => {
    const [appointments, medicationResult, notifications] = await Promise.all([
      apiRequest<{ items: Appointment[] }>('/api/v1/appointments?upcoming=true', { token }),
      apiRequest<{ items: Medication[] }>('/api/v1/me/medications', { token }),
      apiRequest<{ unread: number }>('/api/v1/notifications', { token }),
    ]);
    return {
      appointments: appointments.items ?? [],
      medications: medicationResult.items ?? [],
      unread: notifications.unread ?? 0,
    };
  }, [token]);
  const { data, loading, refreshing, error, refresh } = useFocusedResource(load);
  const nextAppointment = data?.appointments.find((item) => !['CANCELLED', 'COMPLETED', 'NO_SHOW'].includes(item.status));

  return (
    <Screen
      title={ar ? `مرحبًا، ${user?.name?.split(' ')[0] ?? 'بك'}` : `Welcome, ${user?.name?.split(' ')[0] ?? 'there'}`}
      subtitle={ar ? 'ملخص رحلتك الصحية في مكان واحد.' : 'Your care, appointments, and records in one place.'}
      refreshing={refreshing}
      onRefresh={() => void refresh(true)}
      action={
        <Pressable onPress={() => router.push('/(tabs)/profile')} style={styles.avatar} accessibilityLabel={ar ? 'الملف الشخصي' : 'Profile'}>
          <Ionicons name="person-outline" size={19} color={colors.navy} />
        </Pressable>
      }
    >
      <Card style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.heroIcon}><Ionicons name="heart" size={19} color={colors.coral} /></View>
          <Badge label={ar ? 'بوابتك الصحية' : 'Your health space'} tone="success" />
        </View>
        <Text style={[styles.heroTitle, ar && styles.rtl]}>{ar ? 'رعايتك الصحية، واضحة ومترابطة.' : 'Your healthcare, clear and connected.'}</Text>
        <Text style={[styles.heroBody, ar && styles.rtl]}>{ar ? 'تابع مواعيدك ونتائجك وأدويتك من حسابك الآمن.' : 'Keep track of your visits, results, and medicines in your secure account.'}</Text>
        <PrimaryButton label={ar ? 'ابحث عن طبيب واحجز' : 'Find a doctor and book'} icon="search-outline" onPress={() => router.push('/book')} tone="red" />
      </Card>

      <Pressable onPress={() => router.push('/(tabs)/assistant')} style={({ pressed }) => [styles.aiPressable, { opacity: pressed ? 0.82 : 1 }]}>
        <Card style={styles.aiCard}>
          <View style={styles.aiMark}><Ionicons name="sparkles" size={20} color={colors.white} /></View>
          <View style={styles.aiCopy}>
            <Text style={[styles.aiEyebrow, ar && styles.rtl]}>{ar ? 'اسأل نبض' : 'ASK NABD'}</Text>
            <Text style={[styles.aiTitle, ar && styles.rtl]}>{ar ? 'مساعدك الصحي الشخصي' : 'Your personal health assistant'}</Text>
            <Text style={[styles.aiBody, ar && styles.rtl]}>{ar ? 'افهم مواعيدك وسجلك الصحي المسجل — بخصوصية ووضوح.' : 'Understand your recorded care and appointments, privately and clearly.'}</Text>
          </View>
          <View style={styles.aiArrow}><Ionicons name={ar ? 'arrow-back' : 'arrow-forward'} size={17} color={colors.red} /></View>
        </Card>
      </Pressable>

      <View style={styles.section}>
        <SectionHeading title={ar ? 'موعدك القادم' : 'Next appointment'} action={
          <Link href="/(tabs)/appointments" asChild><Pressable><Text style={styles.link}>{ar ? 'كل المواعيد' : 'All visits'}</Text></Pressable></Link>
        } />
        {loading ? <LoadingView label={ar ? 'جارٍ تحميل المواعيد…' : 'Loading visits…'} /> : null}
        {error ? <ErrorBanner message={error} /> : null}
        {!loading && !error && nextAppointment ? (
          <Card style={styles.appointmentCard}>
            <View style={styles.appointmentLine}>
              <View style={styles.appointmentIcon}><Ionicons name="calendar-clear-outline" size={18} color={colors.navy} /></View>
              <View style={styles.appointmentInfo}>
                <Text style={[styles.appointmentDoctor, ar && styles.rtl]}>{nextAppointment.doctorProfile.user.name}</Text>
                <Text style={[styles.muted, ar && styles.rtl]}>{nextAppointment.organization.name} · {nextAppointment.branch?.name ?? (ar ? 'الموقع غير محدد' : 'Location pending')}</Text>
              </View>
            </View>
            <View style={styles.appointmentFoot}>
              <Text style={styles.date}>{formatDateTime(nextAppointment.startAt, nextAppointment.organization.timezone, ar)}</Text>
              <Badge label={t('مؤكد', 'Upcoming')} />
            </View>
          </Card>
        ) : null}
        {!loading && !error && !nextAppointment ? (
          <Card><EmptyState title={ar ? 'لا توجد مواعيد قادمة' : 'No upcoming appointments'} body={ar ? 'يمكنك البحث عن طبيب وحجز موعد من هنا.' : 'Find a doctor and book a visit whenever you need one.'} icon="calendar-outline" /></Card>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionHeading title={ar ? 'وصول سريع' : 'Quick access'} />
        <View style={styles.shortcuts}>
          {[
            { title: ar ? 'سجلي الصحي' : 'Health record', icon: 'folder-open-outline' as const, href: '/(tabs)/records' as const, tint: colors.blueMist },
            { title: ar ? 'أدويتي' : 'Medicines', icon: 'medkit-outline' as const, href: '/(tabs)/medications' as const, tint: colors.coralMist },
            { title: ar ? 'رسائلي' : 'Messages', icon: 'chatbubble-ellipses-outline' as const, href: '/(tabs)/messages' as const, tint: '#E8F4EF' },
            { title: ar ? 'الإشعارات' : 'Notifications', icon: 'notifications-outline' as const, href: '/notifications' as const, tint: '#F3EFE5' },
          ].map((item) => (
            <Link key={item.title} href={item.href} asChild>
              <Pressable style={({ pressed }) => [styles.shortcut, { opacity: pressed ? 0.78 : 1 }]}>
                <View style={[styles.shortcutIcon, { backgroundColor: item.tint }]}><Ionicons name={item.icon} size={19} color={colors.navy} /></View>
                <Text style={[styles.shortcutTitle, ar && styles.rtl]}>{item.title}</Text>
                {item.title === (ar ? 'الإشعارات' : 'Notifications') && data?.unread ? <Badge label={String(data.unread)} tone="danger" /> : null}
              </Pressable>
            </Link>
          ))}
        </View>
      </View>

      <Card style={styles.medicationCard}>
        <View style={styles.medicationRow}>
          <View style={styles.medicationIcon}><Ionicons name="medkit-outline" size={18} color={colors.coral} /></View>
          <View style={styles.medicationCopy}>
            <Text style={[styles.medicationTitle, ar && styles.rtl]}>{ar ? 'متابعة الأدوية' : 'Medication follow-up'}</Text>
            <Text style={[styles.muted, ar && styles.rtl]}>{loading ? (ar ? 'جارٍ تحميل قائمة الدواء…' : 'Loading your medicines…') : t(`لديك ${data?.medications.length ?? 0} دواء في الوصفات النشطة`, `${data?.medications.length ?? 0} medicines in active prescriptions`)}</Text>
          </View>
          <Pressable style={styles.arrow} onPress={() => router.push('/(tabs)/medications')}><Ionicons name={ar ? 'arrow-back' : 'arrow-forward'} size={17} color={colors.navy} /></Pressable>
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 42, height: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  hero: { backgroundColor: colors.navy, borderColor: colors.navy, padding: space[5], gap: space[2] },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: colors.white, fontSize: 20, lineHeight: 30, fontWeight: '800', textAlign: 'right', marginTop: 8 },
  heroBody: { color: '#DDE9F0', fontSize: 12, lineHeight: 21, textAlign: 'right', marginBottom: 7 },
  aiPressable: { borderRadius: radius.xl },
  aiCard: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[3], borderColor: '#F2D1D4', backgroundColor: '#FFFEFE', padding: space[4] },
  aiMark: { width: 44, height: 44, borderRadius: 16, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
  aiCopy: { flex: 1, gap: 3 },
  aiEyebrow: { color: colors.red, fontSize: 8, fontWeight: '900', letterSpacing: 1, textAlign: 'right' },
  aiTitle: { color: colors.navy, fontSize: 12, fontWeight: '900', textAlign: 'right' },
  aiBody: { color: colors.textMuted, fontSize: 9, lineHeight: 15, textAlign: 'right' },
  aiArrow: { width: 30, height: 30, borderRadius: 11, backgroundColor: colors.coralMist, alignItems: 'center', justifyContent: 'center' },
  section: { gap: space[2] },
  link: { color: colors.blue, fontSize: 11, fontWeight: '700' },
  appointmentCard: { gap: space[3] },
  appointmentLine: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2] },
  appointmentIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.blueMist, alignItems: 'center', justifyContent: 'center' },
  appointmentInfo: { flex: 1, gap: 3 },
  appointmentDoctor: { fontSize: 14, fontWeight: '800', color: colors.ink, textAlign: 'right' },
  muted: { color: colors.textMuted, fontSize: 10, lineHeight: 17, textAlign: 'right' },
  appointmentFoot: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space[2] },
  date: { color: colors.navy, fontSize: 11, fontWeight: '700' },
  shortcuts: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: space[2] },
  shortcut: { width: '48%', minHeight: 84, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, padding: space[3], gap: space[2], justifyContent: 'center' },
  shortcutIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  shortcutTitle: { color: colors.ink, fontSize: 11, fontWeight: '700', textAlign: 'right' },
  medicationCard: { marginBottom: space[2] },
  medicationRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2] },
  medicationIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.coralMist, alignItems: 'center', justifyContent: 'center' },
  medicationCopy: { flex: 1, gap: 3 },
  medicationTitle: { fontSize: 13, fontWeight: '800', color: colors.ink, textAlign: 'right' },
  arrow: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.blueMist, alignItems: 'center', justifyContent: 'center' },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
});
