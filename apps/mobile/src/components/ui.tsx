import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow, space, type } from '@/theme';

export function ScreenHeader({
  title,
  subtitle,
  action,
  ar = true,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  ar?: boolean;
}) {
  return (
    <View style={[styles.header, ar && styles.rtlRow]}>
      <View style={styles.headerText}>
        <Text style={[type.display, ar && styles.rtlText]}>{title}</Text>
        {subtitle ? <Text style={[type.muted, styles.subtitle, ar && styles.rtlText]}>{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function PrimaryButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  icon,
  tone = 'blue',
  compact = false,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  tone?: 'blue' | 'navy' | 'danger' | 'red' | 'soft';
  compact?: boolean;
}) {
  const palette = {
    blue: { background: colors.blue, color: colors.white },
    navy: { background: colors.navy, color: colors.white },
    danger: { background: colors.redMist, color: colors.red },
    red: { background: colors.red, color: colors.white },
    soft: { background: colors.blueMist, color: colors.navy },
  }[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading }}
      hitSlop={4}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        { backgroundColor: palette.background, opacity: disabled || loading ? 0.5 : pressed ? 0.82 : 1 },
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.color} />
      ) : icon ? (
        <Ionicons name={icon} size={16} color={palette.color} />
      ) : null}
      <Text style={[styles.buttonLabel, compact && styles.buttonLabelCompact, { color: palette.color }]}>{label}</Text>
    </Pressable>
  );
}

export function ErrorBanner({
  message,
  onRetry,
  ar = true,
}: {
  message: string;
  onRetry?: () => void;
  ar?: boolean;
}) {
  if (!message) return null;
  return (
    <View style={[styles.error, ar && styles.rtlRow]}>
      <Ionicons name="alert-circle-outline" size={16} color={colors.error} />
      <Text style={[styles.errorText, !ar && styles.ltrText]}>{message}</Text>
      {onRetry ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ar ? 'إعادة المحاولة' : 'Retry'}
          onPress={onRetry}
          style={({ pressed }) => [styles.retryBtn, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={styles.retryText}>{ar ? 'إعادة' : 'Retry'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyState({ title, body, icon = 'file-tray-outline' }: { title: string; body?: string; icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={28} color={colors.textMuted} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {body ? <Text style={styles.emptyBody}>{body}</Text> : null}
    </View>
  );
}

export function LoadingView({ label }: { label: string }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator size="small" color={colors.blue} />
      <Text style={type.muted}>{label}</Text>
    </View>
  );
}

export function Badge({ label, tone = 'soft' }: { label: string; tone?: 'soft' | 'success' | 'warning' | 'danger' }) {
  const palette = {
    soft: { background: colors.blueMist, color: colors.blue },
    success: { background: '#E8F4EF', color: colors.success },
    warning: { background: '#FBF2E2', color: colors.warning },
    danger: { background: colors.redMist, color: colors.error },
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.background }]}>
      <Text style={[styles.badgeText, { color: palette.color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space[2],
  },
  rtlRow: { flexDirection: 'row-reverse' },
  headerText: { flex: 1, gap: 2 },
  subtitle: { marginTop: 2 },
  rtlText: { textAlign: 'right', writingDirection: 'rtl' },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: space[3],
    ...shadow.card,
  },
  button: {
    minHeight: 48,
    borderRadius: radius.md,
    paddingHorizontal: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[1],
  },
  buttonCompact: { minHeight: 44, paddingHorizontal: space[2] },
  buttonLabel: { fontSize: 14, fontWeight: '700' },
  buttonLabelCompact: { fontSize: 12 },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.redMist,
    borderRadius: radius.md,
    padding: space[3],
  },
  errorText: { flex: 1, color: colors.error, fontSize: 12, lineHeight: 19, textAlign: 'right' },
  ltrText: { textAlign: 'left', writingDirection: 'ltr' },
  retryBtn: {
    minHeight: 36,
    minWidth: 56,
    borderRadius: radius.sm,
    backgroundColor: colors.white,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: { fontSize: 12, fontWeight: '700', color: colors.error },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 28,
    paddingHorizontal: space[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.line,
    backgroundColor: colors.soft,
  },
  emptyTitle: { fontSize: 13, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  emptyBody: { fontSize: 11, lineHeight: 18, color: colors.textMuted, textAlign: 'center' },
  loading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 24 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 10, fontWeight: '700' },
});
