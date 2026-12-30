import { colors as tokenColors, radii, spacing } from '@nabd/design-tokens';

export const colors = {
  ...tokenColors,
  canvas: tokenColors.background,
  card: tokenColors.surface,
  ink: tokenColors.text,
  navy: tokenColors.navy,
  coral: tokenColors.coral,
  coralMist: tokenColors.coralMist,
  red: tokenColors.red,
  redMist: tokenColors.redMist,
  blue: tokenColors.blue,
  blueMist: tokenColors.blueMist,
  soft: '#F6F9FC',
  line: tokenColors.border,
} as const;

export const radius = radii;
export const space = spacing;

export const shadow = {
  card: {
    shadowColor: '#162C34',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  floating: {
    shadowColor: '#162C34',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
} as const;

export const type = {
  display: { fontSize: 28, lineHeight: 38, fontWeight: '800' as const, color: colors.ink },
  title: { fontSize: 20, lineHeight: 30, fontWeight: '800' as const, color: colors.ink },
  section: { fontSize: 16, lineHeight: 24, fontWeight: '700' as const, color: colors.ink },
  body: { fontSize: 14, lineHeight: 23, fontWeight: '400' as const, color: colors.ink },
  muted: { fontSize: 12, lineHeight: 20, fontWeight: '400' as const, color: colors.textMuted },
  label: { fontSize: 11, lineHeight: 16, fontWeight: '600' as const, color: colors.textMuted },
};
