/**
 * NABD design tokens.
 *
 * Shared semantic tokens for NABD web and mobile. Deep navy and medical blue
 * establish trust; warm coral adds a recognizable human accent. Error red is
 * reserved for validation and destructive states.
 */

export const colors = {
  navy: '#0A2A43',
  blue: '#0782C4',
  blueSoft: '#52A0CD',
  blueMist: '#E9F5FD',
  coral: '#FF5B70',
  coralMist: '#FFE1E5',
  red: '#D91F35',
  redMist: '#FFF1F3',
  background: '#F4F9FD',
  surface: '#FFFFFF',
  text: '#0A2135',
  textMuted: '#405668',
  border: '#DBE7F1',
  success: '#0E9F7A',
  warning: '#B98014',
  error: '#D91F35',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const colorScale = {
  navy: {
    50: '#F1F8FD',
    100: '#DDEEFA',
    200: '#BCDCF1',
    300: '#8AC2E4',
    400: '#52A0CD',
    500: '#2A7FB5',
    600: '#1B6799',
    700: '#15537C',
    800: '#103F60',
    900: '#0A2A43',
  },
  blue: {
    50: '#EEF9FF',
    100: '#D7F1FF',
    200: '#B0E5FF',
    300: '#77D2FF',
    400: '#35B7F4',
    500: '#0F9BE0',
    600: '#0782C4',
    700: '#076DA4',
    800: '#0A5A85',
    900: '#0B4A6D',
  },
  red: {
    50: '#FFF1F3',
    100: '#FFE0E4',
    200: '#FFC1CA',
    300: '#FF95A4',
    400: '#FF5B70',
    500: '#F02B43',
    600: '#D91F35',
    700: '#B5162A',
  },
  slate: {
    50: '#F6F9FC',
    100: '#EEF3F8',
    200: '#E1E9F1',
    300: '#CBD7E3',
    400: '#9BAFC0',
    500: '#6F8699',
    600: '#556C7F',
    700: '#405668',
    800: '#2A4052',
    900: '#162B3C',
  },
  coral: {
    100: '#FFE1E5',
    200: '#FFC2C9',
    300: '#FF98A4',
    400: '#FF5B70',
    500: '#F02B43',
    600: '#D91F35',
  },
  sand: {
    50: '#F8FBFE',
    100: '#EEF6FB',
    200: '#E0EDF6',
    300: '#CCDFEC',
    400: '#AAC7DA',
    500: '#82A8C0',
    600: '#617F95',
    700: '#4A6478',
  },
} as const;

export const fonts = {
  arabic: 'IBM Plex Sans Arabic',
  latin: 'Inter',
  display: 'IBM Plex Sans Arabic',
  mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
} as const;

export const radii = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
  20: 80,
} as const;

export const shadows = {
  xs: '0 1px 2px rgba(23, 43, 58, 0.04)',
  sm: '0 1px 2px rgba(22, 44, 52, 0.04), 0 12px 32px -18px rgba(22, 44, 52, 0.18)',
  md: '0 24px 70px -24px rgba(16, 44, 69, 0.28)',
  lg: '0 30px 80px -30px rgba(16, 44, 69, 0.35)',
} as const;

export const breakpoints = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1440,
} as const;

export const statusTone = {
  neutral: { bg: colors.blueMist, fg: colors.navy },
  info: { bg: '#EAF3F9', fg: '#1F638C' },
  success: { bg: '#EAF6F1', fg: '#2F8A70' },
  warning: { bg: '#FBF4E8', fg: '#9A6924' },
  danger: { bg: '#FBECEE', fg: '#B23C46' },
  muted: { bg: '#F1F5F8', fg: '#657889' },
} as const;

export type Locale = 'ar' | 'en';
export type Direction = 'rtl' | 'ltr';

export const localeMeta: Record<Locale, { label: string; dir: Direction; htmlLang: string }> = {
  ar: { label: 'العربية', dir: 'rtl', htmlLang: 'ar' },
  en: { label: 'English', dir: 'ltr', htmlLang: 'en' },
};

export const formatPhone = (phone: string, locale: Locale = 'ar') => {
  const digits = phone.replace(/[^\d+]/g, '');
  if (locale === 'ar') return digits.replace(/^\+?967/, '+967 ');
  return digits;
};
