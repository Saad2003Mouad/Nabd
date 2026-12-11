/**
 * NABD design tokens.
 *
 * Shared semantic tokens for NABD web and mobile. Deep navy and medical blue
 * establish trust; warm coral adds a recognizable human accent. Error red is
 * reserved for validation and destructive states.
 */

export const colors = {
  navy: '#163B5C',
  blue: '#2878A8',
  blueSoft: '#69A9CE',
  blueMist: '#EAF3F9',
  coral: '#FF8B7B',
  coralMist: '#FFE4DE',
  red: '#D65B64',
  redMist: '#FBECEE',
  background: '#F5F4EF',
  surface: '#FFFFFF',
  text: '#162C34',
  textMuted: '#5E726B',
  border: '#E4E8E3',
  success: '#2F8A70',
  warning: '#C58A35',
  error: '#C94B55',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const colorScale = {
  navy: {
    50: '#F0F5F9',
    100: '#DCE8F1',
    200: '#B9D1E2',
    300: '#8FB4CE',
    400: '#5E90B3',
    500: '#2878A8',
    600: '#1F638C',
    700: '#1A4F70',
    800: '#163B5C',
    900: '#102C45',
  },
  blue: {
    50: '#EAF3F9',
    100: '#D3E8F3',
    200: '#A8D1E7',
    300: '#69A9CE',
    400: '#3F91BD',
    500: '#2878A8',
    600: '#1F638C',
    700: '#1A4F70',
    800: '#163B5C',
    900: '#102C45',
  },
  red: {
    50: '#FBECEE',
    100: '#F7D9DD',
    200: '#EFB3BA',
    300: '#E38D97',
    400: '#D65B64',
    500: '#C94B55',
    600: '#B23C46',
    700: '#93303A',
  },
  slate: {
    50: '#F6F9FC',
    100: '#EDF2F7',
    200: '#E2EAF0',
    300: '#CBD7E1',
    400: '#A9BAC8',
    500: '#8297A8',
    600: '#657889',
    700: '#4B5F70',
    800: '#334757',
    900: '#172B3A',
  },
  coral: {
    100: '#FFE4DE',
    200: '#FFC9BF',
    300: '#FFB3A7',
    400: '#FF8B7B',
    500: '#FF6B6B',
    600: '#E85555',
  },
  sand: {
    50: '#FAF8F3',
    100: '#F3EFE5',
    200: '#E9E2D2',
    300: '#D9CFB8',
    400: '#BFB093',
    500: '#9E8D6D',
    600: '#7D6D51',
    700: '#60533E',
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
