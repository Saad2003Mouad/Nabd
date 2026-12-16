import { useCallback } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ApiError, apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { useFocusedResource } from '@/lib/use-resource';
import { formatDateTime } from '@/lib/format';
import { Badge, Card, EmptyState, ErrorBanner, LoadingView, PrimaryButton } from '@/components/ui';
import { Screen } from '@/components/screen';
import { colors, radius, space } from '@/theme';

type NotificationItem = { id: string; type: string; title: string; body: string; readAt: string | null; createdAt: string; organization: { name: string } | null };
type Notifications = { items: NotificationItem[]; unread: number };

export default function NotificationsScreen() {
  const router = useRouter();
  const { status, token } = useAuth();
  const { ar } = useLocale();
  const load = useCallback(() => apiRequest<Notifications>('/api/v1/notifications', { token }), [token]);
  const { data, loading, refreshing, error, refresh } = useFocusedResource(load);

  async function markRead(id?: string) {
    try {
      await apiRequest(id ? `/api/v1/notifications/${id}/read` : '/api/v1/notifications/read-all', { token, method: 'POST' });
      await refresh(true);
    } catch (caught) {
      if (caught instanceof ApiError) Alert.alert(ar ? 'تعذر تحديث الإشعارات' : 'Could not update notifications', caught.message);
    }
  }

  if (status === 'signedOut') return <Redirect href="/login" />;
  if (status === 'offline') return <Redirect href="/" />;

  return (
    <Screen
      title={ar ? 'الإشعارات' : 'Notifications'}
      subtitle={ar ? 'تحديثات المواعيد والأنشطة المرتبطة بحسابك.' : 'Updates related to your appointments and account.'}
      refreshing={refreshing}
      onRefresh={() => void refresh(true)}
      action={<Pressable onPress={() => router.back()} style={styles.back}><Ionicons name={ar ? 'arrow-forward' : 'arrow-back'} size={18} color={colors.navy} /></Pressable>}
    >
      {data?.unread ? <PrimaryButton label={ar ? `قراءة الكل (${data.unread})` : `Mark all read (${data.unread})`} icon="checkmark-done-outline" onPress={() => void markRead()} tone="soft" compact /> : null}
      {loading ? <LoadingView label={ar ? 'جارٍ تحميل الإشعارات…' : 'Loading notifications…'} /> : null}
      <ErrorBanner message={error} />
      {!loading && !error && !data?.items.length ? <Card><EmptyState title={ar ? 'لا توجد إشعارات' : 'No notifications'} body={ar ? 'ستظهر هنا تحديثات حسابك.' : 'Account updates will appear here.'} icon="notifications-outline" /></Card> : null}
      {data?.items.map((item) => (
        <Pressable key={item.id} onPress={() => !item.readAt && void markRead(item.id)}>
          <Card style={[styles.card, !item.readAt && styles.unread]}>
            <View style={styles.icon}><Ionicons name={item.type.includes('APPOINTMENT') ? 'calendar-outline' : 'notifications-outline'} size={17} color={item.readAt ? colors.blue : colors.coral} /></View>
            <View style={styles.copy}>
              <View style={styles.titleLine}><Text style={[styles.title, ar && styles.rtl]}>{item.title}</Text>{!item.readAt ? <Badge label={ar ? 'جديد' : 'New'} tone="warning" /> : null}</View>
              <Text style={[styles.body, ar && styles.rtl]}>{item.body}</Text>
              <Text style={[styles.time, ar && styles.rtl]}>{item.organization?.name ? `${item.organization.name} · ` : ''}{formatDateTime(item.createdAt, undefined, ar)}</Text>
            </View>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  card: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: space[2], borderWidth: 1 },
  unread: { borderColor: colors.coral, backgroundColor: '#FFF9F7' },
  icon: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blueMist },
  copy: { flex: 1, gap: 5 },
  titleLine: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  title: { flex: 1, color: colors.ink, fontSize: 11, fontWeight: '800', textAlign: 'right' },
  body: { color: colors.textMuted, fontSize: 10, lineHeight: 17, textAlign: 'right' },
  time: { color: colors.blue, fontSize: 8, textAlign: 'right' },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
});
