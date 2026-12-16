import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { PrimaryButton, ErrorBanner } from '@/components/ui';
import { colors, type } from '@/theme';

export default function Index() {
  const { status, authError, refreshUser } = useAuth();
  const { ar } = useLocale();

  if (status === 'loading') {
    return (
      <View style={styles.splash}>
        <View style={styles.logo}>
          <Text style={styles.logoText}>N</Text>
        </View>
        <Text style={styles.brand}>NABD · نبض</Text>
        <ActivityIndicator color={colors.blue} />
        <Text style={[type.muted, styles.note]}>جارٍ التحقق من الجلسة…</Text>
      </View>
    );
  }

  if (status === 'offline') {
    return (
      <View style={styles.splash}>
        <View style={styles.logo}><Text style={styles.logoText}>N</Text></View>
        <Text style={styles.brand}>NABD · نبض</Text>
        <ErrorBanner message={authError} />
        <PrimaryButton label={ar ? 'إعادة المحاولة' : 'Retry'} icon="refresh-outline" onPress={() => void refreshUser()} />
      </View>
    );
  }

  return <Redirect href={status === 'signedIn' ? '/(tabs)' : '/login'} />;
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.canvas },
  logo: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: colors.white, fontSize: 30, fontWeight: '900' },
  brand: { fontSize: 18, fontWeight: '800', color: colors.navy },
  note: { marginTop: 2 },
});
