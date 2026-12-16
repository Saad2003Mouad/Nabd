import { Redirect, Tabs } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { colors } from '@/theme';

const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
  index: 'home-outline',
  appointments: 'calendar-outline',
  records: 'folder-open-outline',
  assistant: 'sparkles-outline',
  profile: 'person-outline',
};

export default function PatientTabs() {
  const { status } = useAuth();
  const { ar } = useLocale();
  const insets = useSafeAreaInsets();

  if (status === 'loading') {
    return <View style={styles.loading}><ActivityIndicator color={colors.coral} /></View>;
  }
  if (status !== 'signedIn') return <Redirect href={status === 'offline' ? '/' : '/login'} />;

  const titles: Record<string, string> = ar
    ? { index: 'الرئيسية', appointments: 'مواعيدي', records: 'سجلي', assistant: 'المساعد', profile: 'حسابي' }
    : { index: 'Home', appointments: 'Visits', records: 'Records', assistant: 'Assistant', profile: 'Profile' };

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.red,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 9, fontWeight: '800', marginTop: 2 },
        tabBarItemStyle: { paddingTop: 3 },
        tabBarStyle: {
          height: 58 + insets.bottom,
          paddingTop: 4,
          paddingBottom: Math.max(insets.bottom, 7),
          borderTopColor: colors.line,
          borderTopWidth: StyleSheet.hairlineWidth,
          backgroundColor: colors.surface,
          elevation: 18,
        },
        tabBarHideOnKeyboard: true,
        tabBarIcon: ({ color, size, focused }) => route.name === 'assistant'
          ? <View style={[styles.assistantIcon, focused && styles.assistantIconFocused]}><Ionicons name="sparkles" size={20} color={colors.white} /></View>
          : <Ionicons name={icons[route.name] ?? 'ellipse-outline'} size={size} color={typeof color === 'string' ? color : colors.navy} />,
      })}
    >
      <Tabs.Screen name="index" options={{ title: titles.index }} />
      <Tabs.Screen name="appointments" options={{ title: titles.appointments }} />
      <Tabs.Screen name="records" options={{ title: titles.records }} />
      <Tabs.Screen name="assistant" options={{ title: titles.assistant }} />
      <Tabs.Screen name="profile" options={{ title: titles.profile }} />
      <Tabs.Screen name="messages" options={{ href: null }} />
      <Tabs.Screen name="medications" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas },
  assistantIcon: { width: 40, height: 40, marginTop: -18, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.red, borderWidth: 3, borderColor: colors.surface, elevation: 8 },
  assistantIconFocused: { backgroundColor: colors.navy, transform: [{ scale: 1.05 }] },
});
