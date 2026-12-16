import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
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
import { API_URL } from '@/lib/api';
import type { TextInputInstance } from 'react-native';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { colors, shadow, space } from '@/theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const router = useRouter();
  const { status, signIn } = useAuth();
  const { ar, setLocale } = useLocale();
  const [step, setStep] = useState<'email' | 'password'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState<'email' | 'password' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const passwordRef = useRef<TextInputInstance>(null);

  useEffect(() => {
    if (status === 'signedIn') router.replace('/(tabs)');
  }, [router, status]);

  useEffect(() => {
    if (step !== 'password') return;
    const timer = setTimeout(() => passwordRef.current?.focus(), 150);
    return () => clearTimeout(timer);
  }, [step]);

  function continueToPassword() {
    const normalized = email.trim();
    if (!normalized) {
      setError(ar ? 'أدخل البريد الإلكتروني.' : 'Enter your email.');
      return;
    }
    if (!EMAIL_PATTERN.test(normalized)) {
      setError(ar ? 'تحقق من صيغة البريد الإلكتروني.' : 'Check the email format.');
      return;
    }
    setError('');
    setStep('password');
  }

  function changeEmail() {
    setStep('email');
    setPassword('');
    setShowPassword(false);
    setError('');
  }

  async function submit() {
    if (!password) {
      setError(ar ? 'أدخل كلمة المرور.' : 'Enter your password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await signIn(email.trim(), password);
      router.replace('/(tabs)');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تسجيل الدخول.' : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  async function openCreateAccount() {
    setError('');
    try {
      await Linking.openURL(`${API_URL}/join#patient`);
    } catch {
      setError(ar ? 'تعذر فتح صفحة إنشاء الحساب.' : 'Could not open account creation.');
    }
  }

  const arrowIcon = ar ? 'arrow-back' : 'arrow-forward';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.shell}>
            <View style={styles.decorBlue} pointerEvents="none" />
            <View style={styles.decorRed} pointerEvents="none" />

            <View style={styles.topBar}>
              <View style={styles.languageSwitch}>
                <Pressable
                  onPress={() => setLocale('ar')}
                  accessibilityRole="button"
                  accessibilityState={{ selected: ar }}
                  style={[styles.languageOption, ar && styles.languageOptionActive]}
                >
                  <Text style={[styles.languageText, ar && styles.languageTextActive]}>العربية</Text>
                </Pressable>
                <Pressable
                  onPress={() => setLocale('en')}
                  accessibilityRole="button"
                  accessibilityState={{ selected: !ar }}
                  style={[styles.languageOption, !ar && styles.languageOptionActive]}
                >
                  <Text style={[styles.languageText, !ar && styles.languageTextActive]}>English</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.main}>
              <Image
                source={require('../assets/images/splash.png')}
                style={styles.logo}
                resizeMode="contain"
                accessibilityLabel={ar ? 'شعار نبض NABD' : 'NABD logo'}
              />
              <Text style={[styles.tagline, ar ? styles.rtlText : styles.ltrText]}>
                {ar ? 'صحتك… أونلاين' : 'Your health… online'}
              </Text>

              <View style={styles.form}>
                <View style={styles.stepRow}>
                  <Text style={[styles.stepLabel, ar ? styles.rtlText : styles.ltrText]}>
                    {step === 'email'
                      ? ar
                        ? 'الخطوة ١ من ٢ · بريدك الإلكتروني'
                        : 'Step 1 of 2 · Your email'
                      : ar
                        ? 'الخطوة ٢ من ٢ · كلمة المرور'
                        : 'Step 2 of 2 · Your password'}
                  </Text>
                  <View style={styles.stepBars}>
                    <View style={[styles.stepBar, styles.stepBarOn]} />
                    <View style={[styles.stepBar, step === 'password' && styles.stepBarOn]} />
                  </View>
                </View>

                {step === 'email' ? (
                  <View style={styles.field}>
                    <Text style={[styles.label, ar ? styles.rtlText : styles.ltrText]}>
                      {ar ? 'البريد الإلكتروني' : 'Email'}
                    </Text>
                    <View style={[styles.inputShell, focused === 'email' && styles.inputShellFocused]}>
                      <Ionicons name="mail-outline" size={19} color={focused === 'email' ? colors.coral : colors.textMuted} />
                      <TextInput
                        value={email}
                        onChangeText={(value) => {
                          setEmail(value);
                          if (error) setError('');
                        }}
                        onFocus={() => setFocused('email')}
                        onBlur={() => setFocused(null)}
                        onSubmitEditing={continueToPassword}
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="email"
                        keyboardType="email-address"
                        textContentType="emailAddress"
                        returnKeyType="next"
                        placeholder="name@example.com"
                        placeholderTextColor="#9AA9B8"
                        style={[styles.input, ar ? styles.rtlInput : styles.ltrInput]}
                      />
                    </View>
                  </View>
                ) : (
                  <>
                    <Pressable
                      onPress={changeEmail}
                      accessibilityRole="button"
                      accessibilityLabel={ar ? 'تغيير البريد الإلكتروني' : 'Change email'}
                      style={[styles.emailChip, ar ? styles.rowRtl : styles.rowLtr]}
                    >
                      <Ionicons name="mail-outline" size={15} color={colors.navy} />
                      <Text style={styles.emailChipText} numberOfLines={1}>
                        {email.trim()}
                      </Text>
                      <Text style={styles.changeLink}>{ar ? 'تغيير' : 'Change'}</Text>
                    </Pressable>

                    <View style={styles.field}>
                      <Text style={[styles.label, ar ? styles.rtlText : styles.ltrText]}>
                        {ar ? 'كلمة المرور' : 'Password'}
                      </Text>
                      <View style={[styles.inputShell, focused === 'password' && styles.inputShellFocused]}>
                        <Ionicons name="lock-closed-outline" size={19} color={focused === 'password' ? colors.coral : colors.textMuted} />
                        <TextInput
                          ref={passwordRef}
                          value={password}
                          onChangeText={(value) => {
                            setPassword(value);
                            if (error) setError('');
                          }}
                          onFocus={() => setFocused('password')}
                          onBlur={() => setFocused(null)}
                          onSubmitEditing={submit}
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          autoComplete="current-password"
                          textContentType="password"
                          returnKeyType="go"
                          placeholder="••••••••"
                          placeholderTextColor="#9AA9B8"
                          style={[styles.input, ar ? styles.rtlInput : styles.ltrInput]}
                        />
                        <Pressable
                          onPress={() => setShowPassword((current) => !current)}
                          accessibilityRole="button"
                          accessibilityLabel={
                            showPassword
                              ? ar
                                ? 'إخفاء كلمة المرور'
                                : 'Hide password'
                              : ar
                                ? 'إظهار كلمة المرور'
                                : 'Show password'
                          }
                          hitSlop={10}
                          style={styles.eyeButton}
                        >
                          <Ionicons
                            name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                            size={19}
                            color={colors.textMuted}
                          />
                        </Pressable>
                      </View>
                    </View>
                  </>
                )}

                {error ? (
                  <View style={styles.errorBox}>
                    <Ionicons name="alert-circle-outline" size={16} color={colors.error} />
                    <Text style={[styles.errorText, ar ? styles.rtlText : styles.ltrText]}>{error}</Text>
                  </View>
                ) : null}

                {step === 'email' ? (
                  <Pressable
                    onPress={continueToPassword}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.primaryPill, pressed && styles.pressed]}
                  >
                    <Text style={styles.primaryPillText}>{ar ? 'متابعة' : 'Continue'}</Text>
                    <Ionicons name={arrowIcon} size={18} color="#FFFFFF" />
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={submit}
                    disabled={busy}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.primaryPill,
                      pressed && styles.pressed,
                      busy && styles.disabled,
                    ]}
                  >
                    {busy ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Text style={styles.primaryPillText}>{ar ? 'تسجيل الدخول' : 'Sign in'}</Text>
                        <Ionicons name={arrowIcon} size={18} color="#FFFFFF" />
                      </>
                    )}
                  </Pressable>
                )}

                <Pressable
                  onPress={openCreateAccount}
                  accessibilityRole="link"
                  style={({ pressed }) => [styles.outlinePill, pressed && styles.pressed]}
                >
                  <Ionicons name="person-add-outline" size={17} color={colors.navy} />
                  <Text style={styles.outlinePillText}>
                    {ar ? 'إنشاء حساب جديد' : 'Create a new account'}
                  </Text>
                </Pressable>

                <View style={[styles.notice, ar ? styles.rowRtl : styles.rowLtr]}>
                  <Ionicons name="shield-checkmark-outline" size={14} color={colors.navy} />
                  <Text style={[styles.noticeText, ar ? styles.rtlText : styles.ltrText]}>
                    {ar
                      ? 'تطبيق المريض · حسابات الأطباء والمؤسسات عبر بوابة NABD.'
                      : 'Patient app · clinician and organization accounts use the NABD portal.'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.city}>
            <Image
              source={require('../assets/images/sanaa-city.jpg')}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
            <Image
              source={require('../assets/images/city-fade.png')}
              style={styles.cityFade}
              resizeMode="stretch"
            />
            <Image
              source={require('../assets/images/login-ribbons.png')}
              style={styles.cityRibbons}
              resizeMode="stretch"
            />
            <View style={styles.cityBadge}>
              <View style={styles.cityDot} />
              <Text style={styles.cityBadgeText}>{ar ? 'صُنع في اليمن' : 'Made in Yemen'}</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F6F8FB' },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, backgroundColor: '#F6F8FB' },
  shell: {
    flex: 1,
    overflow: 'hidden',
    paddingHorizontal: 26,
    paddingTop: space[2],
    paddingBottom: 18,
    backgroundColor: '#F6F8FB',
  },
  decorBlue: {
    position: 'absolute',
    top: -110,
    end: -80,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: '#DBEBFA',
    opacity: 0.75,
  },
  decorRed: {
    position: 'absolute',
    bottom: -80,
    start: -90,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: '#F9E1E4',
    opacity: 0.8,
  },
  topBar: {
    alignItems: 'flex-end',
    paddingTop: 4,
    zIndex: 2,
  },
  languageSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#E3EAF2',
  },
  languageOption: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  languageOptionActive: { backgroundColor: colors.navy },
  languageText: { fontSize: 11, fontWeight: '700', color: '#65758B' },
  languageTextActive: { color: '#FFFFFF' },
  main: {
    flex: 1,
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    zIndex: 2,
  },
  logo: { width: 236, height: 94 },
  tagline: {
    marginTop: 4,
    marginBottom: 20,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '800',
    color: colors.navy,
    letterSpacing: 0.2,
  },
  form: { width: '100%' },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  stepLabel: { fontSize: 11, fontWeight: '700', color: '#5F7187', flex: 1 },
  stepBars: { flexDirection: 'row-reverse', gap: 5 },
  stepBar: { width: 18, height: 4, borderRadius: 999, backgroundColor: '#D9E3EE' },
  stepBarOn: { backgroundColor: colors.coral },
  field: { gap: 6 },
  label: { fontSize: 12, fontWeight: '800', color: colors.navy },
  inputShell: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#DCE6F0',
    backgroundColor: '#FFFFFF',
  },
  inputShellFocused: { borderColor: colors.coral },
  rowRtl: { flexDirection: 'row-reverse' },
  rowLtr: { flexDirection: 'row' },
  rtlText: { textAlign: 'right', writingDirection: 'rtl' },
  ltrText: { textAlign: 'left', writingDirection: 'ltr' },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: colors.ink,
    paddingVertical: 0,
  },
  rtlInput: { textAlign: 'right', writingDirection: 'rtl' },
  ltrInput: { textAlign: 'left', writingDirection: 'ltr' },
  eyeButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emailChip: {
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    marginBottom: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCE6F0',
    backgroundColor: '#FFFFFF',
  },
  emailChipText: { flexShrink: 1, fontSize: 12, fontWeight: '600', color: colors.ink },
  changeLink: { fontSize: 11, fontWeight: '800', color: colors.coral },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: '#FDEBED',
  },
  errorText: { flex: 1, fontSize: 12, lineHeight: 18, color: colors.error, fontWeight: '600' },
  primaryPill: {
    marginTop: 16,
    height: 54,
    borderRadius: 999,
    backgroundColor: '#D91F35',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#B0162A',
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  primaryPillText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  outlinePill: {
    marginTop: 11,
    height: 52,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#123247',
    backgroundColor: 'rgba(255,255,255,0.86)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  outlinePillText: { fontSize: 14, fontWeight: '800', color: colors.navy },
  pressed: { opacity: 0.84 },
  disabled: { opacity: 0.65 },
  notice: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 14,
    paddingHorizontal: 6,
  },
  noticeText: { flex: 1, fontSize: 10, lineHeight: 16, color: '#74869A' },
  city: {
    width: '100%',
    height: 190,
    overflow: 'hidden',
    backgroundColor: '#DCE7F2',
  },
  cityFade: { position: 'absolute', top: 0, left: 0, right: 0, width: '100%', height: 86 },
  cityRibbons: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: 112,
  },
  cityBadge: {
    position: 'absolute',
    bottom: 14,
    start: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.92)',
    ...shadow.card,
  },
  cityDot: { width: 5, height: 5, borderRadius: 999, backgroundColor: '#D91F35' },
  cityBadgeText: { fontSize: 10, fontWeight: '800', color: colors.navy },
});
