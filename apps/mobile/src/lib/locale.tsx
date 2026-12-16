import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { readLocalePreference, writeLocalePreference } from './storage';

type Locale = 'ar' | 'en';

type LocaleContextValue = {
  locale: Locale;
  ar: boolean;
  setLocale: (locale: Locale) => void;
  t: (ar: string, en: string) => string;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>('ar');

  useEffect(() => {
    let active = true;
    (async () => {
      const stored = await readLocalePreference();
      if (active && stored) setLocaleState(stored);
    })();
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      ar: locale === 'ar',
      setLocale(next) {
        setLocaleState(next);
        void writeLocalePreference(next);
      },
      t(ar, en) {
        return locale === 'ar' ? ar : en;
      },
    }),
    [locale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const value = useContext(LocaleContext);
  if (!value) throw new Error('useLocale must be used inside LocaleProvider');
  return value;
}
