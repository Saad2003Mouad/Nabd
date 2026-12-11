'use client';

import { useRouter } from 'next/navigation';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

export function LocaleSwitcher({ locale, className }: { locale: Locale; className?: string }) {
  const router = useRouter();

  function switchTo(next: Locale) {
    if (next === locale) return;
    document.cookie = `nabd_locale=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <div className={cn('inline-flex items-center rounded-full border border-slate-200 bg-white p-0.5 text-[11px] font-bold', className)}>
      <button
        type="button"
        onClick={() => switchTo('ar')}
        className={cn('rounded-full px-2.5 py-1 transition', locale === 'ar' ? 'bg-navy-800 text-white' : 'text-slate-500 hover:text-navy-800')}
      >
        ع
      </button>
      <button
        type="button"
        onClick={() => switchTo('en')}
        className={cn('rounded-full px-2.5 py-1 transition', locale === 'en' ? 'bg-navy-800 text-white' : 'text-slate-500 hover:text-navy-800')}
      >
        EN
      </button>
    </div>
  );
}
