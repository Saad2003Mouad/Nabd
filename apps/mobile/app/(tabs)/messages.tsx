import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest, type Conversation } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { useFocusedResource } from '@/lib/use-resource';
import { formatDateTime } from '@/lib/format';
import { Card, EmptyState, ErrorBanner, LoadingView } from '@/components/ui';
import { Screen } from '@/components/screen';
import { colors, radius, space } from '@/theme';

export default function MessagesScreen() {
  const router = useRouter();
  const { token, user } = useAuth();
  const { ar } = useLocale();
  const load = useCallback(() => apiRequest<{ items: Conversation[] }>('/api/v1/conversations', { token }).then((result) => result.items ?? []), [token]);
  const { data, loading, refreshing, error, refresh } = useFocusedResource(load);

  return (
    <Screen title={ar ? 'رسائلي' : 'Messages'} subtitle={ar ? 'محادثاتك المرتبطة برعايتك الطبية.' : 'Conversations connected to your care.'} refreshing={refreshing} onRefresh={() => void refresh(true)}>
      <Card style={styles.privacy}><Ionicons name="lock-closed-outline" size={17} color={colors.success} /><Text style={[styles.privacyText, ar && styles.rtl]}>{ar ? 'المحادثات متاحة لأطرافها المصرح لهم فقط.' : 'Only authorized conversation participants can access these messages.'}</Text></Card>
      {loading ? <LoadingView label={ar ? 'جارٍ تحميل الرسائل…' : 'Loading messages…'} /> : null}
      <ErrorBanner message={error} />
      {!loading && !error && !data?.length ? <Card><EmptyState title={ar ? 'لا توجد محادثات بعد' : 'No conversations yet'} body={ar ? 'يمكنك مراسلة الطبيب من موعد أو ملف علاجي مرتبط بحسابك.' : 'You can message a clinician through a care relationship linked to your account.'} icon="chatbubbles-outline" /></Card> : null}
      {data?.map((conversation) => {
        const last = conversation.messages.at(-1);
        const participant = conversation.participants.find((item) => item.userId !== user?.id);
        const name = participant?.user.name ?? conversation.organization.name;
        return (
          <Pressable key={conversation.id} onPress={() => router.push(`/messages/${conversation.id}`)} style={({ pressed }) => [styles.pressable, { opacity: pressed ? 0.78 : 1 }]}>
            <Card style={styles.row}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{name.slice(0, 1)}</Text></View>
              <View style={styles.copy}>
                <View style={styles.nameLine}>
                  <Text numberOfLines={1} style={[styles.name, ar && styles.rtl]}>{name}</Text>
                  {last && last.senderId !== user?.id && !last.readAt ? <View style={styles.unreadDot} /> : null}
                </View>
                <Text style={[styles.organization, ar && styles.rtl]}>{conversation.organization.name}{conversation.subject ? ` · ${conversation.subject}` : ''}</Text>
                <Text numberOfLines={1} style={[styles.message, ar && styles.rtl]}>{last?.body || (last?.files.length ? last.files[0].fileName : (ar ? 'ابدأ المحادثة' : 'Start the conversation'))}</Text>
              </View>
              <Text style={styles.time}>{formatDateTime(last?.createdAt ?? conversation.updatedAt, conversation.organization.timezone, ar)}</Text>
            </Card>
          </Pressable>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  privacy: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2], backgroundColor: '#F0F8F4' },
  privacyText: { flex: 1, fontSize: 9, lineHeight: 16, color: colors.success, textAlign: 'right' },
  pressable: { borderRadius: radius.lg },
  row: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2], padding: space[3] },
  avatar: { width: 42, height: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.navy },
  avatarText: { color: colors.white, fontSize: 15, fontWeight: '800' },
  copy: { flex: 1, gap: 4 },
  nameLine: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5 },
  name: { flex: 1, color: colors.ink, fontSize: 12, fontWeight: '800', textAlign: 'right' },
  organization: { color: colors.blue, fontSize: 9, textAlign: 'right' },
  message: { color: colors.textMuted, fontSize: 10, textAlign: 'right' },
  time: { maxWidth: 72, color: colors.textMuted, fontSize: 8, textAlign: 'right' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.coral },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
});
