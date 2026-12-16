import { useCallback, useState } from 'react';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ApiError, apiRequest, type Conversation, type Message } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { formatDateTime } from '@/lib/format';
import { ErrorBanner } from '@/components/ui';
import { colors, radius, space } from '@/theme';

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { status, token, user, signOut } = useAuth();
  const { ar } = useLocale();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token || !id) return;
    try {
      const payload = await apiRequest<{ conversation: Conversation; lastReadAt: string | null }>(`/api/v1/conversations/${id}`, { token });
      setConversation(payload.conversation);
      setMessages(payload.conversation.messages ?? []);
      setError('');
      void apiRequest(`/api/v1/conversations/${id}/read`, { token, method: 'POST' }).catch(() => null);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) await signOut();
      else setError(caught instanceof Error ? caught.message : (ar ? 'تعذر تحميل المحادثة.' : 'Could not load this conversation.'));
    } finally {
      setLoading(false);
    }
  }, [ar, id, signOut, token]);

  useFocusEffect(useCallback(() => {
    void load();
    const timer = setInterval(() => void load(), 25_000);
    return () => clearInterval(timer);
  }, [load]));

  async function send() {
    const message = body.trim();
    if (!message || sending || !token) return;
    setSending(true);
    setError('');
    try {
      const sent = await apiRequest<Message>(`/api/v1/conversations/${id}/messages`, { token, method: 'POST', body: { body: message } });
      setMessages((current) => [...current, sent]);
      setBody('');
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : (ar ? 'تعذر إرسال الرسالة.' : 'Could not send the message.'));
    } finally {
      setSending(false);
    }
  }

  if (status === 'signedOut') return <Redirect href="/login" />;
  if (status === 'offline') return <Redirect href="/" />;
  if (status === 'loading') return <View style={styles.center}><ActivityIndicator color={colors.coral} /></View>;

  const other = conversation?.participants.find((item) => item.userId !== user?.id)?.user.name;
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 6 : 0}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.back}><Ionicons name={ar ? 'arrow-forward' : 'arrow-back'} size={19} color={colors.navy} /></Pressable>
          <View style={styles.headerCopy}>
            <Text numberOfLines={1} style={[styles.headerTitle, ar && styles.rtl]}>{other ?? conversation?.organization.name ?? (ar ? 'المحادثة' : 'Conversation')}</Text>
            <Text numberOfLines={1} style={[styles.headerSub, ar && styles.rtl]}>{conversation?.organization.name ?? ''}</Text>
          </View>
          <View style={styles.secure}><Ionicons name="lock-closed-outline" size={15} color={colors.success} /></View>
        </View>
        <View style={styles.rule} />
        {error ? <View style={styles.errorWrap}><ErrorBanner message={error} /></View> : null}
        {loading && !messages.length ? <View style={styles.center}><ActivityIndicator color={colors.coral} /></View> : null}
        {!loading && !error && !messages.length ? <View style={styles.empty}><Text style={styles.emptyTitle}>{ar ? 'ابدأ المحادثة' : 'Start the conversation'}</Text><Text style={styles.emptyText}>{ar ? 'اكتب رسالة للطرف الآخر في هذه المحادثة.' : 'Send a message to the other participant.'}</Text></View> : null}
        <FlatList
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          renderItem={({ item }) => {
            const mine = item.senderId === user?.id;
            return (
              <View style={[styles.messageRow, mine ? styles.mineRow : styles.theirsRow]}>
                <View style={[styles.bubble, mine ? styles.mineBubble : styles.theirBubble]}>
                  {item.body ? <Text style={[styles.messageText, mine && styles.mineText, ar && styles.rtl]}>{item.body}</Text> : null}
                  {item.files.map((file) => <Text key={file.id} style={[styles.fileText, ar && styles.rtl]}>{file.fileName}</Text>)}
                  <Text style={[styles.stamp, mine && styles.mineStamp]}>{formatDateTime(item.createdAt, conversation?.organization.timezone, ar)}{mine && item.readAt ? ` · ${ar ? 'مقروءة' : 'Read'}` : ''}</Text>
                </View>
              </View>
            );
          }}
        />
        <View style={styles.composer}>
          <Pressable disabled={sending || !body.trim()} onPress={() => void send()} style={[styles.sendButton, (!body.trim() || sending) && styles.sendDisabled]} accessibilityLabel={ar ? 'إرسال الرسالة' : 'Send message'}>
            {sending ? <ActivityIndicator size="small" color={colors.white} /> : <Ionicons name={ar ? 'arrow-up' : 'arrow-forward'} size={18} color={colors.white} />}
          </Pressable>
          <TextInput value={body} onChangeText={setBody} placeholder={ar ? 'اكتب رسالتك…' : 'Write a message…'} placeholderTextColor={colors.textMuted} multiline maxLength={4000} style={[styles.input, ar && styles.rtl]} onSubmitEditing={() => void send()} returnKeyType="send" />
        </View>
        <Text style={[styles.disclaimer, ar && styles.rtl]}>{ar ? 'المراسلة ليست خدمة طوارئ. للحالات العاجلة اتصل بخدمات الطوارئ المحلية.' : 'Messages are not an emergency service. Contact local emergency services for urgent care.'}</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  flex: { flex: 1 },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2], paddingHorizontal: space[4], paddingVertical: space[2] },
  back: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  headerCopy: { flex: 1, gap: 2 },
  headerTitle: { color: colors.ink, fontSize: 13, fontWeight: '800', textAlign: 'right' },
  headerSub: { color: colors.textMuted, fontSize: 9, textAlign: 'right' },
  secure: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#E8F4EF' },
  rule: { height: 1, backgroundColor: colors.line },
  errorWrap: { paddingHorizontal: space[3], paddingTop: space[2] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 6, padding: space[5] },
  emptyTitle: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  emptyText: { color: colors.textMuted, fontSize: 10, textAlign: 'center' },
  list: { padding: space[3], gap: space[2], paddingBottom: space[4] },
  messageRow: { flexDirection: 'row' },
  mineRow: { justifyContent: 'flex-start' },
  theirsRow: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '84%', borderRadius: 17, paddingHorizontal: space[3], paddingVertical: space[2], gap: 6 },
  mineBubble: { backgroundColor: colors.navy, borderBottomLeftRadius: 5 },
  theirBubble: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderBottomRightRadius: 5 },
  messageText: { color: colors.ink, fontSize: 12, lineHeight: 19 },
  mineText: { color: colors.white },
  fileText: { color: colors.blue, fontSize: 11, textDecorationLine: 'underline' },
  stamp: { color: colors.textMuted, fontSize: 8 },
  mineStamp: { color: '#C6D7E4', textAlign: 'left' },
  composer: { flexDirection: 'row-reverse', alignItems: 'flex-end', gap: space[2], paddingHorizontal: space[3], paddingTop: space[2], borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface },
  sendButton: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.coral, marginBottom: 5 },
  sendDisabled: { opacity: 0.45 },
  input: { flex: 1, minHeight: 42, maxHeight: 120, borderRadius: radius.lg, backgroundColor: colors.canvas, paddingHorizontal: space[3], paddingVertical: space[2], color: colors.ink, fontSize: 12, textAlignVertical: 'center' },
  disclaimer: { color: colors.textMuted, fontSize: 8, textAlign: 'center', paddingHorizontal: space[3], paddingVertical: 5, backgroundColor: colors.surface },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
});
