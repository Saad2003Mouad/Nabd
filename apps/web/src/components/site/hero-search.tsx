'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, Search, Sparkles, Stethoscope } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

type Mode = 'doctors' | 'organizations' | 'specialties';

export function HeroSearch({
  locale,
  cities,
  specialties,
}: {
  locale: Locale;
  cities: Array<{ name: string; nameEn: string }>;
  specialties: string[];
}) {
  const [mode, setMode] = useState<Mode>('doctors');
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  const tabs: Array<{ key: Mode; ar: string; en: string; icon: typeof Search }> = [
    { key: 'doctors', ar: 'أطباء', en: 'Doctors', icon: Stethoscope },
    { key: 'organizations', ar: 'مؤسسات', en: 'Organizations', icon: Building2 },
    { key: 'specialties', ar: 'تخصصات', en: 'Specialties', icon: Sparkles },
  ];

  const placeholders: Record<Mode, { ar: string; en: string }> = {
    doctors: { ar: 'اسم الطبيب أو التخصص…', en: 'Doctor name or specialty…' },
    organizations: { ar: 'اسم العيادة أو المستشفى…', en: 'Clinic or hospital name…' },
    specialties: { ar: 'اختر التخصص', en: 'Choose a specialty' },
  };

  return (
    <div className="rounded-[26px] border border-white/80 bg-white/95 p-2 shadow-[0_28px_70px_-28px_rgba(16,44,69,0.35)] backdrop-blur">
      <div className="flex items-center gap-1 px-1 pt-0.5" role="tablist" aria-label={locale === 'ar' ? 'نوع البحث' : 'Search type'}>
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(tab.key)}
              className={cn(
                'inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold transition-all duration-200 sm:flex-none sm:px-4',
                active ? 'bg-navy-900 text-white shadow-sm' : 'text-slate-500 hover:bg-sand-100 hover:text-navy-900',
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {locale === 'ar' ? tab.ar : tab.en}
            </button>
          );
        })}
      </div>

      <form
        key={mode}
        action={mode === 'organizations' ? '/organizations' : '/doctors'}
        className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_auto]"
      >
        {mode === 'specialties' ? (
          <label className="relative block">
            <Sparkles className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-500" />
            <select
              name="specialty"
              defaultValue=""
              aria-label={locale === 'ar' ? 'التخصص' : 'Specialty'}
              className="h-[54px] w-full appearance-none rounded-2xl border border-line bg-sand-50/70 ps-11 pe-4 text-sm font-semibold text-navy-900 outline-none transition focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
            >
              <option value="">{locale === 'ar' ? 'كل التخصصات' : 'All specialties'}</option>
              {specialties.map((specialty) => (
                <option key={specialty} value={specialty}>
                  {specialty}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="relative block">
            <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              name="q"
              type="search"
              placeholder={locale === 'ar' ? placeholders[mode].ar : placeholders[mode].en}
              aria-label={locale === 'ar' ? 'بحث' : 'Search'}
              className="h-[54px] w-full rounded-2xl border border-line bg-sand-50/70 ps-11 pe-4 text-sm text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
            />
          </label>
        )}

        <label className="relative block">
          <select
            name="city"
            aria-label={locale === 'ar' ? 'المدينة' : 'City'}
            defaultValue=""
            className="h-[54px] w-full appearance-none rounded-2xl border border-line bg-white px-4 pe-8 text-xs font-semibold text-navy-800 outline-none transition focus:border-blue-300 focus:ring-4 focus:ring-blue-500/10 sm:w-32"
          >
            <option value="">{locale === 'ar' ? 'كل المدن' : 'All cities'}</option>
            {cities.map((city) => (
              <option key={city.name} value={city.name}>
                {locale === 'ar' ? city.name : city.nameEn}
              </option>
            ))}
          </select>
        </label>

        <button
          type="submit"
          className="group btn-shine inline-flex h-[54px] items-center justify-center gap-2 rounded-2xl bg-navy-900 px-6 text-sm font-bold text-white shadow-sm transition hover:bg-navy-800 hover:shadow-md"
        >
          {locale === 'ar' ? 'ابحث الآن' : 'Search now'}
          <Arrow className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" />
        </button>
      </form>
    </div>
  );
}
