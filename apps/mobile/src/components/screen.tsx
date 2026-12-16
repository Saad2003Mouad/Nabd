import type { ReactNode } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, space, type } from '@/theme';
import { useLocale } from '@/lib/locale';
import { ScreenHeader } from './ui';

export function Screen({
  title,
  subtitle,
  children,
  refreshing = false,
  onRefresh,
  action,
  scroll = true,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  action?: ReactNode;
  scroll?: boolean;
}) {
  const { ar } = useLocale();
  const content = (
    <View style={styles.content}>
      <ScreenHeader title={title} subtitle={subtitle} action={action} ar={ar} />
      {children}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.coral} colors={[colors.coral]} /> : undefined}
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

export function SectionHeading({ title, action }: { title: string; action?: ReactNode }) {
  const { ar } = useLocale();
  return (
    <View style={[styles.sectionHeading, !ar && styles.ltrRow]}>
      <Text style={[type.section, ar ? styles.rtl : styles.ltr]}>{title}</Text>
      {action}
    </View>
  );
}

export function MutedText({ children }: { children: ReactNode }) {
  const { ar } = useLocale();
  return <Text style={[type.muted, ar ? styles.rtl : styles.ltr]}>{children}</Text>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas },
  scrollContent: { flexGrow: 1, paddingBottom: space[6] },
  content: { flex: 1, gap: space[4], paddingHorizontal: space[4], paddingTop: space[4] },
  sectionHeading: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: space[2] },
  ltrRow: { flexDirection: 'row' },
  rtl: { textAlign: 'right', writingDirection: 'rtl' },
  ltr: { textAlign: 'left', writingDirection: 'ltr' },
});
