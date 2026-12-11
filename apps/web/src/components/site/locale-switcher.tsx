'use client';

import { useRouter } from 'next/navigation';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export function LocaleSwitcher({
  locale,
  className,
  inverted = false,
}: {
  locale: Locale;
  className?: string;
  inverted?: boolean;
}) {
  const router = useRouter();

  function switchTo(next: Locale) {
    if (next === locale) return;
    document.cookie = `nabd_locale=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-full border p-0.5 text-[10px] font-bold',
        inverted ? 'border-white/15 bg-white/10' : 'border-line bg-white',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => switchTo('ar')}
        className={cn(
          'rounded-full px-2.5 py-1 transition',
          locale === 'ar'
            ? inverted
              ? 'bg-white text-navy-900'
              : 'bg-navy-900 text-white'
            : inverted
              ? 'text-blue-100/70 hover:text-white'
              : 'text-slate-500 hover:text-navy-900',
        )}
      >
        ع
      </button>
      <button
        type="button"
        onClick={() => switchTo('en')}
        className={cn(
          'rounded-full px-2.5 py-1 transition',
          locale === 'en'
            ? inverted
              ? 'bg-white text-navy-900'
              : 'bg-navy-900 text-white'
            : inverted
              ? 'text-blue-100/70 hover:text-white'
              : 'text-slate-500 hover:text-navy-900',
        )}
      >
        EN
      </button>
    </div>
  );
}
