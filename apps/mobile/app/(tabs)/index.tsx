import { useCallback, useState } from 'react';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest, type Appointment } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { useFocusedResource } from '@/lib/use-resource';
import { formatDateTime } from '@/lib/format';
import { Badge, Card, EmptyState, ErrorBanner, LoadingView } from '@/components/ui';
import { colors, radius, shadow, space } from '@/theme';

const logoMark = require('../../assets/images/logo-mark.png');

type HomeData = {
  appointments: Appointment[];
  unread: number;
};

type QuickCard = {
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  href: '/book' | '/(tabs)/appointments' | '/(tabs)/records' | '/(tabs)/medications';
};

export default function PatientHome() {
  const router = useRouter();
  const { token, user } = useAuth();
  const { ar, t } = useLocale();
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const [appointments, notifications] = await Promise.all([
      apiRequest<{ items: Appointment[] }>('/api/v1/appointments?upcoming=true', { token }),
      apiRequest<{ unread: number }>('/api/v1/notifications', { token }),
    ]);
    return {
      appointments: appointments.items ?? [],
      unread: notifications.unread ?? 0,
    };
  }, [token]);
  const { data, loading, refreshing, error, refresh } = useFocusedResource(load);
  const nextAppointment = data?.appointments.find((item) => !['CANCELLED', 'COMPLETED', 'NO_SHOW'].includes(item.status));
  const firstName = user?.name?.trim().split(' ')[0] ?? (ar ? 'بك' : 'there');

  const quickCards: QuickCard[] = [
    { title: ar ? 'احجز موعدًا' : 'Book a visit', subtitle: ar ? 'ابحث عن طبيب' : 'Find a doctor', icon: 'calendar-outline', href: '/book' },
    { title: ar ? 'مواعيدي' : 'My visits', subtitle: ar ? 'قادمة وسابقة' : 'Upcoming & past', icon: 'time-outline', href: '/(tabs)/appointments' },
    { title: ar ? 'سجلي الصحي' : 'Health record', subtitle: ar ? 'ملفاتك الطبية' : 'Your medical files', icon: 'folder-open-outline', href: '/(tabs)/records' },
    { title: ar ? 'أدويتي' : 'My medicines', subtitle: ar ? 'الوصفات النشطة' : 'Active prescriptions', icon: 'medkit-outline', href: '/(tabs)/medications' },
  ];

  function openSearch() {
    const term = search.trim();
    if (term) router.push({ pathname: '/book', params: { q: term } });
    else router.push('/book');
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh(true)} tintColor={colors.blue} colors={[colors.blue]} />}
      >
        <View style={[styles.topBar, !ar && styles.ltrRow]}>
          <View style={[styles.brand, !ar && styles.ltrRow]}>
            <View style={styles.logoWrap}>
              <Image source={logoMark} style={styles.logo} resizeMode="contain" accessibilityLabel={ar ? 'شعار نبض' : 'NABD logo'} />
            </View>
            <View style={ar ? styles.brandCopyRtl : styles.brandCopyLtr}>
              <Text style={[styles.brandName, !ar && styles.ltrText]}>{ar ? 'نبض' : 'NABD'}</Text>
              <Text style={[styles.brandTag, !ar && styles.ltrText]}>{ar ? 'رعايتك الصحية' : 'Your health companion'}</Text>
            </View>
          </View>
          <View style={[styles.topActions, !ar && styles.ltrRow]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={ar ? 'الإشعارات' : 'Notifications'}
              hitSlop={8}
              onPress={() => router.push('/notifications')}
              style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            >
              <Ionicons name="notifications-outline" size={21} color={colors.navy} />
              {data?.unread ? (
                <View style={styles.notifDot}><Text style={styles.notifCount}>{data.unread > 9 ? '9+' : data.unread}</Text></View>
              ) : null}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={ar ? 'الملف الشخصي' : 'Profile'}
              hitSlop={8}
              onPress={() => router.push('/(tabs)/profile')}
              style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}
            >
              <Ionicons name="person-outline" size={19} color={colors.blue} />
            </Pressable>
          </View>
        </View>

        <View style={styles.welcome}>
          <Text style={[styles.welcomeTitle, ar && styles.rtl]}>{ar ? `مرحبًا، ${firstName}` : `Welcome, ${firstName}`}</Text>
          <Text style={[styles.welcomeSubtitle, ar && styles.rtl]}>{ar ? 'كيف يمكننا مساعدتك في رحلتك الصحية اليوم؟' : 'How can we help with your health today?'}</Text>
        </View>

        <View style={[styles.searchCard, !ar && styles.ltrRow]}>
          <Ionicons name="search-outline" size={19} color={colors.blue} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={openSearch}
            placeholder={ar ? 'ابحث عن طبيب أو تخصص...' : 'Search for a doctor or specialty...'}
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            accessibilityLabel={ar ? 'البحث عن طبيب' : 'Search for a doctor'}
            style={[styles.searchInput, ar && styles.rtl]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={ar ? 'ابدأ البحث' : 'Start search'}
            onPress={openSearch}
            style={({ pressed }) => [styles.searchButton, pressed && styles.pressed]}
          >
            <Ionicons name={ar ? 'arrow-back' : 'arrow-forward'} size={17} color={colors.white} />
          </Pressable>
        </View>

        <View style={styles.quickGrid}>
          {quickCards.map((item) => (
            <Link key={item.title} href={item.href} asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.title} — ${item.subtitle}`}
                style={({ pressed }) => [styles.quickCard, pressed && styles.pressedCard]}
              >
                <View style={styles.quickIcon}>
                  <Ionicons name={item.icon} size={21} color={colors.blue} />
                </View>
                <Text style={[styles.quickTitle, ar && styles.rtl]}>{item.title}</Text>
                <Text style={[styles.quickSubtitle, ar && styles.rtl]}>{item.subtitle}</Text>
              </Pressable>
            </Link>
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ar ? 'افتح مساعد نبض الصحي' : 'Open NABD health assistant'}
          onPress={() => router.push('/(tabs)/assistant')}
          style={({ pressed }) => [styles.bannerPressable, pressed && styles.pressed]}
        >
          <View style={[styles.banner, !ar && styles.ltrRow]}>
            <View style={styles.bannerIcon}>
              <Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.blue} />
            </View>
            <View style={styles.bannerCopy}>
              <Text style={[styles.bannerEyebrow, ar && styles.rtl]}>{ar ? 'مساعد نبض' : 'NABD ASSISTANT'}</Text>
              <Text style={[styles.bannerTitle, ar && styles.rtl]}>{ar ? 'اسأل عن مواعيدك وسجلك المسجل' : 'Ask about your visits and recorded care'}</Text>
              <Text style={[styles.bannerBody, ar && styles.rtl]}>{ar ? 'ملخصات واضحة بخصوصية، دون تشخيص أو وصف.' : 'Clear private summaries, without diagnosis or prescribing.'}</Text>
            </View>
            <View style={styles.bannerArrow}>
              <Ionicons name={ar ? 'arrow-back' : 'arrow-forward'} size={17} color={colors.blue} />
            </View>
          </View>
        </Pressable>

        <View style={styles.section}>
          <View style={[styles.sectionHeading, !ar && styles.ltrRow]}>
            <Text style={[styles.sectionTitle, !ar && styles.ltrText]}>{ar ? 'موعدك القادم' : 'Next appointment'}</Text>
            <Link href="/(tabs)/appointments" asChild>
              <Pressable accessibilityRole="button" accessibilityLabel={ar ? 'عرض كل المواعيد' : 'View all visits'} hitSlop={8}>
                <Text style={styles.link}>{ar ? 'كل المواعيد' : 'All visits'}</Text>
              </Pressable>
            </Link>
          </View>
          {loading ? <LoadingView label={ar ? 'جارٍ تحميل المواعيد…' : 'Loading visits…'} /> : null}
          <ErrorBanner message={error} onRetry={() => void refresh(true)} ar={ar} />
          {!loading && !error && nextAppointment ? (
            <Card style={styles.appointmentCard}>
              <View style={[styles.appointmentLine, !ar && styles.ltrRow]}>
                <View style={styles.appointmentIcon}>
                  <Ionicons name="calendar-clear-outline" size={19} color={colors.blue} />
                </View>
                <View style={styles.appointmentInfo}>
                  <Text style={[styles.appointmentDoctor, ar && styles.rtl]}>{nextAppointment.doctorProfile.user.name}</Text>
                  <Text style={[styles.muted, ar && styles.rtl]}>
                    {nextAppointment.organization.name} · {nextAppointment.branch?.name ?? (ar ? 'الموقع غير محدد' : 'Location pending')}
                  </Text>
                </View>
                <Badge label={t('قادم', 'Upcoming')} />
              </View>
              <View style={[styles.appointmentFoot, !ar && styles.ltrRow]}>
                <Ionicons name="time-outline" size={15} color={colors.blue} />
                <Text style={styles.date}>{formatDateTime(nextAppointment.startAt, nextAppointment.organization.timezone, ar)}</Text>
              </View>
            </Card>
          ) : null}
          {!loading && !error && !nextAppointment ? (
            <Card>
              <EmptyState
                title={ar ? 'لا توجد مواعيد قادمة' : 'No upcoming appointments'}
                body={ar ? 'ابحث عن طبيب واحجز موعدك بسهولة.' : 'Find a doctor and book a visit whenever you need one.'}
                icon="calendar-outline"
              />
            </Card>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: space[4], paddingTop: space[3], paddingBottom: space[8], gap: space[4] },
  topBar: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: space[2] },
  ltrRow: { flexDirection: 'row' },
  brand: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  logoWrap: { width: 44, height: 44, borderRadius: 15, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, ...shadow.card },
  logo: { width: 32, height: 32 },
  brandCopyRtl: { alignItems: 'flex-end' },
  brandCopyLtr: { alignItems: 'flex-start' },
  brandName: { color: colors.navy, fontSize: 18, fontWeight: '900', lineHeight: 22 },
  brandTag: { color: colors.textMuted, fontSize: 9, fontWeight: '600' },
  topActions: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  iconButton: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border },
  avatar: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.blueMist, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D2EAFB' },
  notifDot: { position: 'absolute', top: -3, right: -3, minWidth: 17, height: 17, paddingHorizontal: 3, borderRadius: 9, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.background },
  notifCount: { color: colors.white, fontSize: 8, fontWeight: '800' },
  welcome: { gap: 3, marginTop: 2 },
  welcomeTitle: { color: colors.navy, fontSize: 24, lineHeight: 32, fontWeight: '900' },
  welcomeSubtitle: { color: colors.textMuted, fontSize: 12, lineHeight: 19 },
  searchCard: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 7, ...shadow.card },
  searchInput: { flex: 1, minHeight: 42, color: colors.ink, fontSize: 12, paddingVertical: 0 },
  searchButton: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  quickGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'space-between', gap: space[3] },
  quickCard: { width: '47.8%', minHeight: 126, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space[3], gap: 4, ...shadow.card },
  quickIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.blueMist, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  quickTitle: { color: colors.navy, fontSize: 13, fontWeight: '800' },
  quickSubtitle: { color: colors.textMuted, fontSize: 10, lineHeight: 15 },
  bannerPressable: { borderRadius: radius.xl },
  banner: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[3], backgroundColor: colors.blueMist, borderRadius: radius.xl, borderWidth: 1, borderColor: '#CDE8FA', padding: space[4] },
  bannerIcon: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  bannerCopy: { flex: 1, gap: 2 },
  bannerEyebrow: { color: colors.blue, fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
  bannerTitle: { color: colors.navy, fontSize: 13, fontWeight: '800', lineHeight: 19 },
  bannerBody: { color: colors.textMuted, fontSize: 10, lineHeight: 16 },
  bannerArrow: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  section: { gap: space[2] },
  sectionHeading: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: space[2] },
  sectionTitle: { color: colors.navy, fontSize: 16, lineHeight: 24, fontWeight: '800' },
  link: { color: colors.blue, fontSize: 11, fontWeight: '800' },
  appointmentCard: { gap: space[3], borderColor: colors.border, backgroundColor: colors.surface },
  appointmentLine: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2] },
  appointmentIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.blueMist, alignItems: 'center', justifyContent: 'center' },
  appointmentInfo: { flex: 1, gap: 3 },
  appointmentDoctor: { fontSize: 14, fontWeight: '800', color: colors.ink },
  muted: { color: colors.textMuted, fontSize: 10, lineHeight: 17 },
  appointmentFoot: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space[2] },
  date: { color: colors.navy, fontSize: 11, fontWeight: '700' },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
  ltrText: { textAlign: 'left', writingDirection: 'ltr' },
  pressed: { opacity: 0.82 },
  pressedCard: { opacity: 0.88, transform: [{ scale: 0.99 }] },
});
