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
  profile: 'person-outline',
};

export default function PatientTabs() {
  const { status } = useAuth();
  const { ar } = useLocale();
  const insets = useSafeAreaInsets();

  if (status === 'loading') {
    return <View style={styles.loading}><ActivityIndicator color={colors.blue} /></View>;
  }
  if (status !== 'signedIn') return <Redirect href={status === 'offline' ? '/' : '/login'} />;

  const titles: Record<string, string> = ar
    ? { index: 'الرئيسية', appointments: 'مواعيدي', records: 'سجلي', profile: 'حسابي' }
    : { index: 'Home', appointments: 'Visits', records: 'Records', profile: 'Profile' };

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '800', marginTop: 2 },
        tabBarItemStyle: { paddingTop: 4 },
        tabBarStyle: {
          height: 62 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
          borderTopColor: colors.line,
          borderTopWidth: StyleSheet.hairlineWidth,
          backgroundColor: colors.surface,
          elevation: 12,
          shadowColor: '#0A2A43',
          shadowOpacity: 0.06,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: -4 },
        },
        tabBarHideOnKeyboard: true,
        tabBarIcon: ({ color, size, focused }) => (
          <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
            <Ionicons name={icons[route.name] ?? 'ellipse-outline'} size={focused ? size + 1 : size} color={typeof color === 'string' ? color : colors.blue} />
          </View>
        ),
      })}
    >
      <Tabs.Screen name="index" options={{ title: titles.index }} />
      <Tabs.Screen name="appointments" options={{ title: titles.appointments }} />
      <Tabs.Screen name="records" options={{ title: titles.records }} />
      <Tabs.Screen name="profile" options={{ title: titles.profile }} />
      <Tabs.Screen name="assistant" options={{ href: null }} />
      <Tabs.Screen name="messages" options={{ href: null }} />
      <Tabs.Screen name="medications" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas },
  iconWrap: { minWidth: 44, minHeight: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  iconWrapActive: { backgroundColor: colors.blueMist },
});
