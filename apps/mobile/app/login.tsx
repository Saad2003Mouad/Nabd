import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { ErrorBanner, PrimaryButton } from '@/components/ui';
import { colors, radius, shadow, space, type } from '@/theme';

export default function LoginScreen() {
  const router = useRouter();
  const { status, signIn } = useAuth();
  const { ar, setLocale } = useLocale();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (status === 'signedIn') router.replace('/(tabs)');
  }, [router, status]);

  async function submit() {
    if (!email.trim() || !password) {
      setError(ar ? 'أدخل البريد الإلكتروني وكلمة المرور.' : 'Enter your email and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await signIn(email, password);
      router.replace('/(tabs)');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تسجيل الدخول.' : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.languageRow, ar && styles.rowReverse]}>
            <Pressable onPress={() => setLocale('ar')} style={[styles.languageButton, ar && styles.languageActive]}>
              <Text style={[styles.languageText, ar && styles.languageTextActive]}>العربية</Text>
            </Pressable>
            <Pressable onPress={() => setLocale('en')} style={[styles.languageButton, !ar && styles.languageActive]}>
              <Text style={[styles.languageText, !ar && styles.languageTextActive]}>English</Text>
            </Pressable>
          </View>

          <View style={styles.brandBlock}>
            <View style={styles.logo}>
              <Text style={styles.logoText}>N</Text>
            </View>
            <Text style={styles.brand}>NABD · نبض</Text>
            <Text style={[styles.tagline, ar && styles.rtlText]}>
              {ar ? 'رعاية صحية أوضح، خطوة بخطوة.' : 'Clearer healthcare, step by step.'}
            </Text>
          </View>

          <View style={styles.panel}>
            <Text style={[type.title, ar && styles.rtlText]}>{ar ? 'تسجيل الدخول' : 'Sign in'}</Text>
            <Text style={[type.muted, styles.panelHint, ar && styles.rtlText]}>
              {ar ? 'استخدم البريد وكلمة المرور الخاصين بحساب المريض.' : 'Use the email and password for your patient account.'}
            </Text>

            <View style={styles.field}>
              <Text style={[styles.label, ar && styles.rtlText]}>{ar ? 'البريد الإلكتروني' : 'Email'}</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                placeholder="name@example.com"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, ar && styles.rtlInput]}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, ar && styles.rtlText]}>{ar ? 'كلمة المرور' : 'Password'}</Text>
              <View style={styles.passwordRow}>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, styles.passwordInput, ar && styles.rtlInput]}
                  onSubmitEditing={submit}
                  returnKeyType="go"
                />
                <Pressable onPress={() => setShowPassword((current) => !current)} style={styles.eyeButton} accessibilityLabel={ar ? 'إظهار كلمة المرور' : 'Show password'}>
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.textMuted} />
                </Pressable>
              </View>
            </View>

            <ErrorBanner message={error} />

            <PrimaryButton
              label={ar ? 'دخول' : 'Sign in'}
              onPress={submit}
              loading={busy}
              disabled={busy}
              icon="log-in-outline"
            />
          </View>

          <View style={styles.notice}>
            <Ionicons name="shield-checkmark-outline" size={16} color={colors.navy} />
            <Text style={[styles.noticeText, ar && styles.rtlText]}>
              {ar
                ? 'هذا التطبيق مخصص للمريض لمتابعة مواعيده وسجله وأدويته. يستخدم الأطباء والمؤسسات بوابة NABD المخصصة لهم.'
                : 'This app helps patients manage appointments, records, and medicines. Clinicians and organizations use their NABD workspaces.'}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  flex: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', padding: space[4], gap: space[4] },
  languageRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 4 },
  rowReverse: { flexDirection: 'row-reverse' },
  languageButton: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  languageActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  languageText: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  languageTextActive: { color: colors.white },
  brandBlock: { alignItems: 'center', gap: 6 },
  logo: { width: 72, height: 72, borderRadius: 22, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center', ...shadow.floating },
  logoText: { color: colors.white, fontSize: 34, fontWeight: '900' },
  brand: { fontSize: 24, fontWeight: '900', color: colors.navy, letterSpacing: 0.4 },
  tagline: { fontSize: 12, color: colors.textMuted, textAlign: 'center' },
  panel: { backgroundColor: colors.card, borderRadius: radius.xl, padding: space[4], gap: 10, borderWidth: 1, borderColor: colors.line, ...shadow.card },
  panelHint: { marginBottom: 4 },
  field: { gap: 5 },
  label: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  input: { height: 46, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.soft, paddingHorizontal: 12, fontSize: 14, color: colors.ink },
  rtlInput: { textAlign: 'right', writingDirection: 'rtl' },
  passwordRow: { position: 'relative' },
  passwordInput: { paddingHorizontal: 40 },
  eyeButton: { position: 'absolute', end: 4, top: 4, width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingHorizontal: space[2] },
  noticeText: { flex: 1, fontSize: 10, lineHeight: 17, color: colors.textMuted },
  rtlText: { textAlign: 'right', writingDirection: 'rtl' },
});
