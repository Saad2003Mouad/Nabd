import { Redirect, Tabs } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';
import { colors } from '@/theme';

const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
  index: 'home-outline',
  appointments: 'calendar-outline',
  records: 'folder-open-outline',
  messages: 'chatbubble-ellipses-outline',
  profile: 'person-outline',
};

export default function PatientTabs() {
  const { status } = useAuth();
  const { ar } = useLocale();

  if (status === 'loading') {
    return <View style={styles.loading}><ActivityIndicator color={colors.coral} /></View>;
  }
  if (status !== 'signedIn') return <Redirect href={status === 'offline' ? '/' : '/login'} />;

  const titles: Record<string, string> = ar
    ? { index: 'الرئيسية', appointments: 'مواعيدي', records: 'سجلي', messages: 'الرسائل', profile: 'حسابي' }
    : { index: 'Home', appointments: 'Visits', records: 'Records', messages: 'Messages', profile: 'Profile' };

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.coral,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700', marginBottom: 2 },
        tabBarStyle: { height: 62, paddingTop: 6, borderTopColor: colors.line, backgroundColor: colors.surface, elevation: 12 },
        tabBarIcon: ({ color, size }) => <Ionicons name={icons[route.name] ?? 'ellipse-outline'} size={size} color={typeof color === 'string' ? color : colors.navy} />,
      })}
    >
      <Tabs.Screen name="index" options={{ title: titles.index }} />
      <Tabs.Screen name="appointments" options={{ title: titles.appointments }} />
      <Tabs.Screen name="records" options={{ title: titles.records }} />
      <Tabs.Screen name="messages" options={{ title: titles.messages }} />
      <Tabs.Screen name="profile" options={{ title: titles.profile }} />
      <Tabs.Screen name="medications" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({ loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.canvas } });
