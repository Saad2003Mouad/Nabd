import { colors as tokenColors, radii, spacing } from '@nabd/design-tokens';

export const colors = {
  ...tokenColors,
  canvas: '#F4F7FB',
  card: tokenColors.surface,
  ink: '#152D3B',
  navy: '#123247',
  coral: '#D94752',
  coralMist: '#FDE9EB',
  red: '#C93C48',
  redMist: '#FCEDEF',
  blue: '#1878A6',
  blueMist: '#E9F3F8',
  soft: '#F8FAFC',
  line: '#E4EAF0',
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
