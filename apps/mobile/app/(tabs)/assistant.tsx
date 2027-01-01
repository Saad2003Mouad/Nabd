import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { colors, radius, space } from '@/theme';

type Turn = { id: string; role: 'user' | 'assistant'; content: string; mode?: 'external-ai' | 'grounded' };
type ChatResponse = {
  answer: string;
  mode: 'external-ai' | 'grounded';
  disclaimer: string;
  suggestions: string[];
};

const initialSuggestions = {
  ar: ['لخّص مواعيدي القادمة', 'ما أحدث سجلاتي الصحية؟', 'كيف أراجع أدويتي؟'],
  en: ['Summarize my upcoming visits', 'What are my latest health records?', 'How can I review my medicines?'],
};

export default function PatientAssistantScreen() {
  const { token } = useAuth();
  const { ar, locale } = useLocale();
  const [consent, setConsent] = useState(false);
  const [consentBusy, setConsentBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>(initialSuggestions[ar ? 'ar' : 'en']);
  const [disclaimer, setDisclaimer] = useState(ar
    ? 'معلومات مسجلة للتلخيص فقط؛ لا تشخّص ولا تستبدل الطبيب.'
    : 'Recorded information is summarized only; this is not a diagnosis or a substitute for your clinician.');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const mode = [...turns].reverse().find((turn) => turn.mode)?.mode ?? 'grounded';

  useEffect(() => {
    if (!turns.length) setSuggestions(initialSuggestions[ar ? 'ar' : 'en']);
  }, [ar, turns.length]);

  useEffect(() => {
    if (turns.length) requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }, [turns]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void apiRequest<{ granted: boolean }>('/api/v1/ai/consent?scope=CHAT', { token })
      .then((status) => {
        if (!cancelled && status.granted) setConsent(true);
      })
      .catch(() => {
        // Fail closed: keep the local notice until the server status loads.
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function acceptConsent() {
    if (consentBusy) return;
    setConsentBusy(true);
    setError('');
    try {
      await apiRequest<{ granted: boolean }>('/api/v1/ai/consent', {
        token,
        method: 'POST',
        body: { scope: 'CHAT', accepted: true },
      });
      setConsent(true);
    } catch (caught) {
      setError(caught instanceof ApiError
        ? caught.message
        : ar ? 'تعذر تسجيل الموافقة على الخادم. حاول مرة أخرى.' : 'Could not record consent on the server. Please try again.');
    } finally {
      setConsentBusy(false);
    }
  }

  async function send(raw = draft) {
    const message = raw.trim();
    if (!message || busy || !consent) return;
    const userTurn: Turn = { id: `${Date.now()}-user`, role: 'user', content: message };
    const history = [...turns, userTurn];
    setTurns(history);
    setDraft('');
    setError('');
    setBusy(true);
    try {
      const response = await apiRequest<ChatResponse>('/api/v1/ai/chat', {
        token,
        method: 'POST',
        body: {
          message,
          surface: 'patient',
          locale,
          history: turns.slice(-10).map(({ role, content }) => ({ role, content })),
        },
      });
      setTurns((current) => [...current, { id: `${Date.now()}-assistant`, role: 'assistant', content: response.answer, mode: response.mode }]);
      setDisclaimer(response.disclaimer);
      setSuggestions(response.suggestions.slice(0, 4));
    } catch (caught) {
      const messageText = caught instanceof ApiError
        ? caught.message
        : ar ? 'تعذر الاتصال بالمساعد الآن. تحقق من اتصالك ثم حاول مجددًا.' : 'The assistant is unavailable right now. Check your connection and try again.';
      setError(messageText);
      setTurns((current) => current.filter((turn) => turn.id !== userTurn.id));
      setDraft(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.container}>
          <View style={styles.header}>
            <View style={styles.headerMark}><Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.white} /></View>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, ar && styles.rtl]}>{ar ? 'مساعدك الصحي' : 'YOUR NABD ASSISTANT'}</Text>
              <Text style={[styles.title, ar && styles.rtl]}>{ar ? 'اسأل نبض' : 'Ask NABD'}</Text>
            </View>
            <View style={styles.modeBadge}><View style={styles.modeDot} /><Text style={styles.modeText}>{mode === 'external-ai' ? 'AI' : ar ? 'خاص' : 'Private'}</Text></View>
          </View>

          <View style={styles.notice}>
            <Ionicons name="shield-checkmark-outline" size={15} color={colors.success} />
            <Text style={[styles.noticeText, ar && styles.rtl]}>{ar ? 'محادثتك مؤقتة على هذا الجهاز ولا تُحفظ ضمن رسائلك الطبية.' : 'This conversation stays temporary on this device and is not saved as a medical message.'}</Text>
          </View>

          <ScrollView ref={scrollRef} style={styles.messages} contentContainerStyle={styles.messagesContent} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}>
            {!consent ? (
              <View style={styles.consentCard}>
                <View style={styles.consentIcon}><Ionicons name="lock-closed-outline" size={22} color={colors.red} /></View>
                <Text style={[styles.consentTitle, ar && styles.rtl]}>{ar ? 'قبل أن تبدأ' : 'Before you start'}</Text>
                <Text style={[styles.consentBody, ar && styles.rtl]}>
                  {ar
                    ? 'يمكن للمساعد الاطلاع على ملخص سجلك ومواعيدك للإجابة عن أسئلتك. إذا كان نموذج خارجي مفعّلًا، قد تُرسل رسالتك وهذا الملخص إلى مزود الذكاء الاصطناعي. لا يشخّص ولا يوصي بجرعات.'
                    : 'The assistant may use a summary of your records and appointments. If an external model is enabled, your message and that summary may be sent to its provider. It does not diagnose or recommend doses.'}
                </Text>
                <Pressable disabled={consentBusy} onPress={() => void acceptConsent()} style={({ pressed }) => [styles.consentButton, pressed && styles.pressed, consentBusy && styles.sendDisabled]}>
                  <Text style={styles.consentButtonText}>{consentBusy ? (ar ? 'جارٍ تسجيل الموافقة…' : 'Recording consent…') : ar ? 'أوافق وأبدأ المحادثة' : 'I agree and continue'}</Text>
                  <Ionicons name={ar ? 'arrow-back' : 'arrow-forward'} size={16} color={colors.white} />
                </Pressable>
                {error ? <Text role="alert" style={styles.error}>{error}</Text> : null}
                <Text style={[styles.emergency, ar && styles.rtl]}>{ar ? 'في حالة طارئة، اتصل بالطوارئ أو راجع أقرب منشأة صحية.' : 'For an emergency, contact emergency services or go to the nearest care facility.'}</Text>
              </View>
            ) : (
              <>
                {!turns.length ? <View style={styles.welcome}><Text style={[styles.welcomeTitle, ar && styles.rtl]}>{ar ? 'مرحبًا بك 👋' : 'Welcome 👋'}</Text><Text style={[styles.welcomeBody, ar && styles.rtl]}>{ar ? 'أستطيع مساعدتك في فهم ما هو مسجل في حسابك والتنقل بين خدمات نبض.' : 'I can help you understand what is recorded in your account and find your way around NABD.'}</Text></View> : null}
                {turns.map((turn) => (
                  <View key={turn.id} style={[styles.messageRow, turn.role === 'user' ? styles.userRow : styles.assistantRow]}>
                    {turn.role === 'assistant' ? <View style={styles.botMark}><Ionicons name="chatbubble-ellipses-outline" size={14} color={colors.red} /></View> : null}
                    <View style={[styles.bubble, turn.role === 'user' ? styles.userBubble : styles.assistantBubble]}>
                      <Text style={[styles.bubbleText, turn.role === 'user' && styles.userText, ar && styles.rtl]}>{turn.content}</Text>
                      {turn.role === 'assistant' && turn.mode ? <Text style={[styles.bubbleMeta, ar && styles.rtl]}>{turn.mode === 'external-ai' ? (ar ? 'مساعد الذكاء الاصطناعي' : 'AI assistant') : (ar ? 'وضع خصوصية داخل نبض' : 'Private NABD mode')}</Text> : null}
                    </View>
                  </View>
                ))}
                {busy ? <View style={[styles.messageRow, styles.assistantRow]}><View style={styles.botMark}><Ionicons name="chatbubble-ellipses-outline" size={14} color={colors.red} /></View><View style={[styles.bubble, styles.assistantBubble]}><Text style={styles.typing}>{ar ? 'أراجع المعلومات المسجلة…' : 'Checking your recorded information…'}</Text></View></View> : null}
                {error ? <Text role="alert" style={styles.error}>{error}</Text> : null}
                <View style={styles.suggestions}>{suggestions.map((suggestion) => <Pressable key={suggestion} disabled={busy} onPress={() => void send(suggestion)} style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}><Text style={[styles.suggestionText, ar && styles.rtl]}>{suggestion}</Text></Pressable>)}</View>
              </>
            )}
          </ScrollView>

          <View style={styles.disclaimer}><Ionicons name="information-circle-outline" size={14} color={colors.textMuted} /><Text style={[styles.disclaimerText, ar && styles.rtl]}>{disclaimer}</Text></View>
          <View style={styles.composer}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              editable={consent && !busy}
              placeholder={consent ? (ar ? 'اكتب سؤالك هنا…' : 'Ask a question…') : (ar ? 'وافق على الخصوصية للبدء' : 'Agree to privacy notice to start')}
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={2000}
              textAlignVertical="center"
              returnKeyType="send"
              onSubmitEditing={() => void send()}
              style={[styles.input, ar && styles.rtl]}
            />
            <Pressable disabled={!consent || busy || !draft.trim()} onPress={() => void send()} style={({ pressed }) => [styles.sendButton, (!consent || busy || !draft.trim()) && styles.sendDisabled, pressed && styles.pressed]} accessibilityLabel={ar ? 'إرسال السؤال' : 'Send question'}>
              <Ionicons name={busy ? 'hourglass-outline' : ar ? 'arrow-up' : 'arrow-up'} size={19} color={colors.white} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  flex: { flex: 1 },
  container: { flex: 1, paddingHorizontal: space[4], paddingTop: space[3], gap: space[3] },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[3], paddingVertical: space[1] },
  headerMark: { width: 48, height: 48, borderRadius: 17, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center', shadowColor: colors.navy, shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 5 },
  headerCopy: { flex: 1, gap: 1 },
  eyebrow: { color: colors.red, fontSize: 8, fontWeight: '900', letterSpacing: 1.1, textAlign: 'right' },
  title: { color: colors.navy, fontSize: 23, lineHeight: 30, fontWeight: '900', textAlign: 'right' },
  modeBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.pill, backgroundColor: colors.surface, paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderColor: colors.line },
  modeDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.success },
  modeText: { color: colors.textMuted, fontSize: 9, fontWeight: '800' },
  notice: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7, borderRadius: radius.md, backgroundColor: '#EAF6F1', paddingHorizontal: 11, paddingVertical: 8 },
  noticeText: { flex: 1, color: colors.success, fontSize: 9, lineHeight: 15, textAlign: 'right' },
  messages: { flex: 1 },
  messagesContent: { flexGrow: 1, justifyContent: 'flex-end', gap: 13, paddingTop: space[2], paddingBottom: space[3] },
  consentCard: { borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: space[5], gap: space[3], shadowColor: colors.navy, shadowOpacity: 0.05, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  consentIcon: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.coralMist, alignItems: 'center', justifyContent: 'center' },
  consentTitle: { color: colors.navy, fontSize: 17, fontWeight: '900', textAlign: 'right' },
  consentBody: { color: colors.textMuted, fontSize: 11, lineHeight: 20, textAlign: 'right' },
  consentButton: { minHeight: 48, borderRadius: radius.md, backgroundColor: colors.red, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: space[4] },
  consentButtonText: { color: colors.white, fontSize: 12, fontWeight: '900' },
  emergency: { color: colors.textMuted, fontSize: 9, lineHeight: 16, textAlign: 'right' },
  welcome: { alignSelf: 'flex-end', maxWidth: '90%', borderRadius: 22, borderBottomRightRadius: 7, backgroundColor: colors.surface, padding: space[4], gap: 6, borderWidth: 1, borderColor: colors.line },
  welcomeTitle: { color: colors.navy, fontSize: 16, fontWeight: '900', textAlign: 'right' },
  welcomeBody: { color: colors.textMuted, fontSize: 11, lineHeight: 19, textAlign: 'right' },
  messageRow: { maxWidth: '94%', flexDirection: 'row', alignItems: 'flex-end', gap: 7 },
  assistantRow: { alignSelf: 'flex-start' },
  userRow: { alignSelf: 'flex-end', justifyContent: 'flex-end' },
  botMark: { width: 28, height: 28, borderRadius: 10, backgroundColor: colors.coralMist, alignItems: 'center', justifyContent: 'center' },
  bubble: { maxWidth: '100%', borderRadius: 19, paddingHorizontal: 14, paddingVertical: 11, gap: 7 },
  assistantBubble: { backgroundColor: colors.surface, borderBottomLeftRadius: 5, borderWidth: 1, borderColor: colors.line },
  userBubble: { backgroundColor: colors.navy, borderBottomRightRadius: 5 },
  bubbleText: { color: colors.ink, fontSize: 12, lineHeight: 20, textAlign: 'left' },
  userText: { color: colors.white },
  bubbleMeta: { color: colors.textMuted, fontSize: 8, textAlign: 'right' },
  typing: { color: colors.textMuted, fontSize: 10, textAlign: 'right' },
  suggestions: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 },
  suggestion: { maxWidth: '100%', borderRadius: radius.pill, borderWidth: 1, borderColor: '#F0C8CC', backgroundColor: colors.surface, paddingHorizontal: 11, paddingVertical: 8 },
  suggestionText: { color: colors.navy, fontSize: 9, fontWeight: '700', textAlign: 'right' },
  error: { borderRadius: radius.md, backgroundColor: colors.redMist, padding: 10, color: colors.red, fontSize: 10, lineHeight: 17, textAlign: 'right' },
  disclaimer: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 5, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 },
  disclaimerText: { flex: 1, color: colors.textMuted, fontSize: 8, lineHeight: 14, textAlign: 'right' },
  composer: { flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 8, paddingBottom: 8 },
  input: { flex: 1, minHeight: 46, maxHeight: 110, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 11, color: colors.ink, fontSize: 12, textAlign: 'right' },
  sendButton: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', shadowColor: colors.red, shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  sendDisabled: { backgroundColor: '#B8C3CC', shadowOpacity: 0, elevation: 0 },
  pressed: { opacity: 0.72, transform: [{ scale: 0.98 }] },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
});
