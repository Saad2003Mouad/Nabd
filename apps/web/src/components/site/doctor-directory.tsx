'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import { LayoutGrid, List, MapPin, Search, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { DemoDoctor } from '@/lib/demo-data';
import { localizeDoctor } from '@/lib/demo-i18n';
import type { Locale } from '@/lib/i18n';
import { DoctorCard, DoctorListCard } from './doctor-card';

export function DoctorDirectory({
  doctors,
  cities,
  specialties,
  locale,
  initial,
}: {
  doctors: DemoDoctor[];
  cities: Array<{ name: string; nameEn: string }>;
  specialties: Array<{ name: string; nameEn: string }>;
  locale: Locale;
  initial?: { q?: string; specialty?: string; city?: string; sort?: string };
}) {
  const initialCity = initial?.city
    ? cities.find((item) => item.name === initial.city || item.nameEn === initial.city)?.name ?? initial.city
    : '';

  const [query, setQuery] = useState(initial?.q ?? '');
  const [specialty, setSpecialty] = useState(initial?.specialty ?? '');
  const [city, setCity] = useState(initialCity);
  const [sort, setSort] = useState(initial?.sort ?? 'recommended');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [view, setView] = useState<'list' | 'grid'>('list');

  const deferredQuery = useDeferredValue(query);

  const filtered = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLowerCase();
    const matches = doctors.filter((doctor) => {
      const view = localizeDoctor(doctor, locale);
      const matchesQuery =
        !normalizedQuery ||
        [doctor.name, doctor.nameEn, view.title, view.specialty, view.organization, view.city, view.branch]
          .join(' ')
          .toLowerCase()
          .includes(normalizedQuery);
      const matchesSpecialty =
        !specialty || doctor.specialty === specialty || doctor.specialtyEn === specialty;
      const matchesCity = !city || doctor.city === city || view.city === city;
      const matchesAvailability =
        !availableOnly || doctor.nextSlot.includes('اليوم') || view.nextSlot.startsWith('Today');
      return matchesQuery && matchesSpecialty && matchesCity && matchesAvailability;
    });

    if (sort === 'rating') return [...matches].sort((a, b) => b.rating - a.rating);
    if (sort === 'price') return [...matches].sort((a, b) => a.fee - b.fee);
    if (sort === 'experience') return [...matches].sort((a, b) => b.experience - a.experience);
    return matches;
  }, [doctors, locale, deferredQuery, specialty, city, availableOnly, sort]);

  const hasFilters = Boolean(query || specialty || city || availableOnly || sort !== 'recommended');

  function reset() {
    setQuery('');
    setSpecialty('');
    setCity('');
    setAvailableOnly(false);
    setSort('recommended');
  }

  return (
    <div>
      <div className="rounded-[24px] border border-line bg-white p-3 shadow-card sm:p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_150px_150px_auto]">
          <label className="relative block sm:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={locale === 'ar' ? 'ابحث باسم الطبيب أو التخصص…' : 'Search by doctor or specialty…'}
              aria-label={locale === 'ar' ? 'بحث' : 'Search'}
              className="h-11 w-full rounded-xl border border-line bg-sand-50/60 ps-10 pe-9 text-sm text-navy-900 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={locale === 'ar' ? 'مسح البحث' : 'Clear search'}
                className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-navy-900"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </label>

          <label className="relative block">
            <MapPin className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <select
              value={city}
              onChange={(event) => setCity(event.target.value)}
              aria-label={locale === 'ar' ? 'المدينة' : 'City'}
              className="h-11 w-full appearance-none rounded-xl border border-line bg-white ps-9 pe-3 text-xs font-semibold text-navy-800 outline-none focus:border-blue-300 focus:ring-4 focus:ring-blue-500/10"
            >
              <option value="">{locale === 'ar' ? 'كل المدن' : 'All cities'}</option>
              {cities.map((item) => (
                <option key={item.name} value={item.name}>
                  {locale === 'ar' ? item.name : item.nameEn}
                </option>
              ))}
            </select>
          </label>

          <label className="relative block">
            <SlidersHorizontal className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              aria-label={locale === 'ar' ? 'الترتيب' : 'Sort'}
              className="h-11 w-full appearance-none rounded-xl border border-line bg-white ps-9 pe-3 text-xs font-semibold text-navy-800 outline-none focus:border-blue-300 focus:ring-4 focus:ring-blue-500/10"
            >
              <option value="recommended">{locale === 'ar' ? 'الأفضل' : 'Recommended'}</option>
              <option value="rating">{locale === 'ar' ? 'الأعلى تقييمًا' : 'Top rated'}</option>
              <option value="experience">{locale === 'ar' ? 'الأكثر خبرة' : 'Most experienced'}</option>
              <option value="price">{locale === 'ar' ? 'الأقل سعرًا' : 'Lowest fee'}</option>
            </select>
          </label>

          <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1">
            <button
              type="button"
              onClick={() => setAvailableOnly((value) => !value)}
              aria-pressed={availableOnly}
              className={cn(
                'inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-[11px] font-bold transition lg:flex-none',
                availableOnly
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-line bg-white text-slate-500 hover:border-emerald-200 hover:text-emerald-700',
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', availableOnly ? 'bg-emerald-500' : 'bg-slate-300')} />
              {locale === 'ar' ? 'متاح اليوم' : 'Available today'}
            </button>

            <div className="flex items-center rounded-xl border border-line bg-sand-50/60 p-0.5">
              <button
                type="button"
                onClick={() => setView('list')}
                aria-pressed={view === 'list'}
                aria-label={locale === 'ar' ? 'عرض القائمة' : 'List view'}
                className={cn('flex h-9 w-9 items-center justify-center rounded-lg transition', view === 'list' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-400 hover:text-navy-900')}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setView('grid')}
                aria-pressed={view === 'grid'}
                aria-label={locale === 'ar' ? 'عرض البطاقات' : 'Grid view'}
                className={cn('flex h-9 w-9 items-center justify-center rounded-lg transition', view === 'grid' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-400 hover:text-navy-900')}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="mt-3 flex gap-1.5 overflow-x-auto border-t border-line/70 pt-3 pb-0.5 no-scrollbar">
          <button
            type="button"
            onClick={() => setSpecialty('')}
            className={cn(
              'shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-bold transition',
              !specialty ? 'bg-navy-900 text-white' : 'bg-sand-50 text-slate-600 hover:bg-sand-100',
            )}
          >
            {locale === 'ar' ? 'كل التخصصات' : 'All specialties'}
          </button>
          {specialties.map((item) => {
            const value = locale === 'ar' ? item.name : item.nameEn;
            const active = specialty === item.name || specialty === item.nameEn;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setSpecialty(item.name)}
                className={cn(
                  'shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-bold transition',
                  active ? 'bg-navy-900 text-white' : 'bg-sand-50 text-slate-600 hover:bg-sand-100',
                )}
              >
                {value}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          {locale === 'ar' ? (
            <>
              <span className="tabular font-bold text-navy-900">{filtered.length}</span> طبيبًا مطابقًا
              {query && <> · «{query}»</>}
            </>
          ) : (
            <>
              <span className="tabular font-bold text-navy-900">{filtered.length}</span> doctors
              {query && <> · “{query}”</>}
            </>
          )}
        </p>
        <div className="flex items-center gap-3">
          {hasFilters && (
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 transition hover:text-red-500"
            >
              <X className="h-3.5 w-3.5" />
              {locale === 'ar' ? 'إعادة الضبط' : 'Reset'}
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-100">
            <ShieldCheck className="h-3.5 w-3.5" /> {locale === 'ar' ? 'أطباء معتمدون' : 'Verified doctors'}
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[24px] border border-dashed border-slate-300 bg-white px-6 py-20 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-sand-100">
            <Search className="h-6 w-6 text-slate-400" />
          </span>
          <h2 className="mt-4 text-base font-bold text-navy-900">
            {locale === 'ar' ? 'لا يوجد طبيب مطابق' : 'No matching doctors'}
          </h2>
          <p className="mt-1 max-w-sm text-xs leading-6 text-slate-500">
            {locale === 'ar' ? 'جرّب كلمات أوسع أو أزل بعض عوامل التصفية.' : 'Try broader keywords or remove some filters.'}
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-5 inline-flex h-10 items-center rounded-xl bg-navy-900 px-4 text-xs font-bold text-white"
          >
            {locale === 'ar' ? 'إعادة ضبط البحث' : 'Reset filters'}
          </button>
        </div>
      ) : view === 'grid' ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((doctor) => (
            <DoctorCard key={doctor.id} doctor={doctor} locale={locale} />
          ))}
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map((doctor) => (
            <DoctorListCard key={doctor.id} doctor={doctor} locale={locale} />
          ))}
        </div>
      )}
    </div>
  );
}
