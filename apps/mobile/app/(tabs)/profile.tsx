import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ApiError, apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { useFocusedResource } from '@/lib/use-resource';
import { Card, ErrorBanner, PrimaryButton } from '@/components/ui';
import { Screen, SectionHeading } from '@/components/screen';
import { colors, radius, space } from '@/theme';

type Profile = {
  user: { id: string; name: string; email: string; phone: string | null; locale: string; timezone: string };
  patient: { city: string | null; address: string | null; bloodType: string | null; emergencyName: string | null; emergencyPhone: string | null } | null;
};

export default function ProfileScreen() {
  const { token, signOut, refreshUser } = useAuth();
  const { ar, locale, setLocale } = useLocale();
  const [values, setValues] = useState({ name: '', phone: '', city: '', address: '', emergencyName: '', emergencyPhone: '' });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState(false);
  const load = useCallback(() => apiRequest<Profile>('/api/v1/me/profile', { token }), [token]);
  const { data, loading, refreshing, error, refresh } = useFocusedResource(load);

  useEffect(() => {
    if (!data) return;
    setValues({
      name: data.user.name ?? '',
      phone: data.user.phone ?? '',
      city: data.patient?.city ?? '',
      address: data.patient?.address ?? '',
      emergencyName: data.patient?.emergencyName ?? '',
      emergencyPhone: data.patient?.emergencyPhone ?? '',
    });
  }, [data]);

  async function save() {
    if (!values.name.trim() || values.name.trim().length < 2) {
      setSaveError(ar ? 'أدخل الاسم كاملاً.' : 'Enter a valid name.');
      return;
    }
    if (values.phone.trim() && values.phone.trim().length < 7) {
      setSaveError(ar ? 'رقم الهاتف أقصر من المطلوب.' : 'The phone number is too short.');
      return;
    }
    setSaving(true);
    setSaveError('');
    setSaved(false);
    try {
      await apiRequest('/api/v1/me', {
        token,
        method: 'PATCH',
        body: {
          name: values.name.trim(),
          ...(values.phone.trim() ? { phone: values.phone.trim() } : {}),
          city: values.city.trim(),
          address: values.address.trim(),
          emergencyName: values.emergencyName.trim(),
          emergencyPhone: values.emergencyPhone.trim(),
        },
      });
      await Promise.all([refreshUser(), refresh(true)]);
      setSaved(true);
    } catch (caught) {
      if (caught instanceof ApiError) setSaveError(caught.message);
      else setSaveError(ar ? 'تعذر حفظ الملف الشخصي. حاول مجددًا.' : 'Could not save your profile. Try again.');
    } finally {
      setSaving(false);
    }
  }

  function confirmSignOut() {
    Alert.alert(ar ? 'تسجيل الخروج؟' : 'Sign out?', ar ? 'ستحتاج إلى تسجيل الدخول مجددًا على هذا الجهاز.' : 'You will need to sign in again on this device.', [
      { text: ar ? 'إلغاء' : 'Cancel', style: 'cancel' },
      { text: ar ? 'تسجيل الخروج' : 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  return (
    <Screen title={ar ? 'حسابي' : 'My profile'} subtitle={ar ? 'راجع بيانات التواصل وجهة الطوارئ.' : 'Review your contact and emergency information.'} refreshing={refreshing} onRefresh={() => void refresh(true)}>
      {loading ? <Text style={styles.loading}>{ar ? 'جارٍ تحميل الحساب…' : 'Loading your account…'}</Text> : null}
      <ErrorBanner message={error} />
      {data ? (
        <>
          <Card style={styles.identity}>
            <View style={styles.avatar}><Ionicons name="person-outline" size={23} color={colors.navy} /></View>
            <View style={styles.identityText}>
              <Text style={[styles.name, ar && styles.rtl]}>{data.user.name}</Text>
              <Text style={styles.email}>{data.user.email}</Text>
              {data.patient?.bloodType ? <Text style={styles.blood}>{ar ? 'فصيلة الدم' : 'Blood type'} · {data.patient.bloodType}</Text> : null}
            </View>
          </Card>

          <SectionHeading title={ar ? 'بيانات التواصل' : 'Contact details'} />
          <Card style={styles.form}>
            <Field label={ar ? 'الاسم' : 'Name'} value={values.name} onChange={(value) => setValues((current) => ({ ...current, name: value }))} ar={ar} />
            <Field label={ar ? 'رقم الهاتف' : 'Phone'} value={values.phone} onChange={(value) => setValues((current) => ({ ...current, phone: value }))} keyboardType="phone-pad" ar={ar} />
            <Field label={ar ? 'المدينة' : 'City'} value={values.city} onChange={(value) => setValues((current) => ({ ...current, city: value }))} ar={ar} />
            <Field label={ar ? 'العنوان' : 'Address'} value={values.address} onChange={(value) => setValues((current) => ({ ...current, address: value }))} ar={ar} />
          </Card>

          <SectionHeading title={ar ? 'جهة الاتصال للطوارئ' : 'Emergency contact'} />
          <Card style={styles.form}>
            <Text style={[styles.hint, ar && styles.rtl]}>{ar ? 'تظهر هذه البيانات لمقدمي الرعاية المخولين حسب صلاحيات الوصول.' : 'Authorized care providers may see this information according to access permissions.'}</Text>
            <Field label={ar ? 'الاسم' : 'Name'} value={values.emergencyName} onChange={(value) => setValues((current) => ({ ...current, emergencyName: value }))} ar={ar} />
            <Field label={ar ? 'رقم الهاتف' : 'Phone'} value={values.emergencyPhone} onChange={(value) => setValues((current) => ({ ...current, emergencyPhone: value }))} keyboardType="phone-pad" ar={ar} />
          </Card>
          <ErrorBanner message={saveError} />
          {saved ? <Text style={styles.saved}>{ar ? 'تم حفظ بياناتك.' : 'Your information is saved.'}</Text> : null}
          <PrimaryButton label={ar ? 'حفظ التغييرات' : 'Save changes'} icon="save-outline" loading={saving} disabled={saving} onPress={() => void save()} tone="navy" />

          <SectionHeading title={ar ? 'اللغة' : 'Language'} />
          <Card style={styles.languageCard}>
            {(['ar', 'en'] as const).map((option) => (
              <Pressable key={option} onPress={() => { setLocale(option); void apiRequest('/api/v1/me', { token, method: 'PATCH', body: { locale: option } }).catch(() => null); }} style={[styles.languageButton, locale === option && styles.languageSelected]}>
                <Text style={[styles.languageText, locale === option && styles.languageSelectedText]}>{option === 'ar' ? 'العربية' : 'English'}</Text>
                {locale === option ? <Ionicons name="checkmark-circle" size={17} color={colors.coral} /> : null}
              </Pressable>
            ))}
          </Card>

          <Card style={styles.security}>
            <Ionicons name="lock-closed-outline" size={18} color={colors.success} />
            <View style={styles.securityCopy}>
              <Text style={[styles.securityTitle, ar && styles.rtl]}>{ar ? 'جلسة آمنة على الجهاز' : 'Secure device session'}</Text>
              <Text style={[styles.hint, ar && styles.rtl]}>{ar ? 'رمز الدخول محفوظ في مخزن آمن على جهازك.' : 'Your sign-in token is stored in the device secure storage.'}</Text>
            </View>
          </Card>
          <Pressable onPress={confirmSignOut} style={styles.signout}><Ionicons name="log-out-outline" size={16} color={colors.error} /><Text style={styles.signoutText}>{ar ? 'تسجيل الخروج' : 'Sign out'}</Text></Pressable>
        </>
      ) : null}
    </Screen>
  );
}

function Field({ label, value, onChange, keyboardType = 'default', ar }: { label: string; value: string; onChange: (value: string) => void; keyboardType?: 'default' | 'phone-pad'; ar: boolean }) {
  return <View style={styles.field}><Text style={[styles.label, ar && styles.rtl]}>{label}</Text><TextInput value={value} onChangeText={onChange} keyboardType={keyboardType} style={[styles.input, ar && styles.rtl]} placeholder={label} placeholderTextColor={colors.textMuted} maxLength={240} /></View>;
}

const styles = StyleSheet.create({
  loading: { color: colors.textMuted, fontSize: 11, textAlign: 'center', padding: space[4] },
  identity: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[3], backgroundColor: colors.blueMist },
  avatar: { width: 52, height: 52, borderRadius: 18, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  identityText: { flex: 1, gap: 4 },
  name: { color: colors.navy, fontSize: 14, fontWeight: '900', textAlign: 'right' },
  email: { color: colors.textMuted, fontSize: 10, textAlign: 'left' },
  blood: { color: colors.coral, fontSize: 9, fontWeight: '800', textAlign: 'right' },
  form: { gap: space[3] },
  field: { gap: 5 },
  label: { color: colors.textMuted, fontSize: 10, fontWeight: '700' },
  input: { minHeight: 44, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.canvas, borderRadius: radius.md, paddingHorizontal: space[3], color: colors.ink, fontSize: 12, textAlign: 'left' },
  hint: { color: colors.textMuted, fontSize: 9, lineHeight: 16 },
  saved: { color: colors.success, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  languageCard: { flexDirection: 'row', gap: space[2] },
  languageButton: { flex: 1, minHeight: 44, borderRadius: radius.md, backgroundColor: colors.canvas, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  languageSelected: { backgroundColor: colors.coralMist },
  languageText: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
  languageSelectedText: { color: colors.navy },
  security: { flexDirection: 'row-reverse', alignItems: 'center', gap: space[2], backgroundColor: '#F0F8F4' },
  securityCopy: { flex: 1, gap: 3 },
  securityTitle: { color: colors.success, fontSize: 11, fontWeight: '800', textAlign: 'right' },
  signout: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 46, borderWidth: 1, borderColor: colors.redMist, backgroundColor: colors.surface, borderRadius: radius.md },
  signoutText: { color: colors.error, fontSize: 11, fontWeight: '800' },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
});
