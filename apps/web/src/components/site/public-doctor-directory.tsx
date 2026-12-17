'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { BadgeCheck, Building2, CalendarClock, Grid2X2, Languages, List, MapPin, Search, SlidersHorizontal, Stethoscope, X } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { BookingDoctor } from '@/lib/booking-types';
import type { Locale } from '@/lib/i18n';
import { formatMoney } from '@/lib/format';
import { specialtyMatches } from '@/lib/specialty-match';

const DAY_LABELS: Array<{ ar: string; en: string }> = [
  { ar: 'الأحد', en: 'Sun' },
  { ar: 'الاثنين', en: 'Mon' },
  { ar: 'الثلاثاء', en: 'Tue' },
  { ar: 'الأربعاء', en: 'Wed' },
  { ar: 'الخميس', en: 'Thu' },
  { ar: 'الجمعة', en: 'Fri' },
  { ar: 'السبت', en: 'Sat' },
];

export function dayList(days: number[], locale: Locale) {
  return days.map((day) => DAY_LABELS[day]?.[locale] ?? '').filter(Boolean).join(' · ');
}

function todayInTimezone(timeZone: string) {
  try {
    const today = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone }).format(new Date());
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(today);
  } catch {
    return new Date().getDay();
  }
}

export function PublicDoctorDirectory({
  doctors,
  locale,
  initial,
  directoryAvailable = true,
}: {
  doctors: BookingDoctor[];
  locale: Locale;
  initial?: { q?: string; specialty?: string; city?: string; sort?: string };
  directoryAvailable?: boolean;
}) {
  const ar = locale === 'ar';
  const [query, setQuery] = useState(initial?.q ?? '');
  const [specialty, setSpecialty] = useState(initial?.specialty ?? '');
  const [city, setCity] = useState(initial?.city ?? '');
  const [sort, setSort] = useState(initial?.sort ?? 'recommended');
  const [availableToday, setAvailableToday] = useState(false);
  const [view, setView] = useState<'list' | 'grid'>('list');

  const specialties = useMemo(
    () => Array.from(new Set(doctors.flatMap((doctor) => doctor.specialties))).sort(),
    [doctors],
  );
  const cities = useMemo(
    () =>
      Array.from(
        new Set(
          doctors.flatMap((doctor) =>
            doctor.practices.map((practice) => practice.branchCity || practice.organizationCity).filter(Boolean),
          ),
        ),
      ).sort() as string[],
    [doctors],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = doctors.filter((doctor) => {
      if (specialty && !specialtyMatches(specialty, doctor.specialties)) return false;
      if (
        city &&
        !doctor.practices.some(
          (practice) => (practice.branchCity || practice.organizationCity) === city,
        )
      ) {
        return false;
      }
      if (availableToday && !doctor.practices.some((practice) => practice.availableDays.includes(todayInTimezone(practice.timeZone)))) return false;
      if (!q) return true;
      const haystack = [
        doctor.name,
        doctor.bio ?? '',
        ...doctor.specialties,
        ...doctor.practices.flatMap((practice) => [
          practice.organizationName,
          practice.branchName,
          practice.branchCity ?? '',
          practice.organizationCity ?? '',
          ...practice.services.map((service) => service.name),
        ]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
    if (sort === 'experience') {
      return [...rows].sort((a, b) => b.yearsOfExperience - a.yearsOfExperience);
    }
    if (sort === 'name') {
      return [...rows].sort((a, b) => a.name.localeCompare(b.name, ar ? 'ar' : 'en'));
    }
    return rows;
  }, [doctors, query, specialty, city, availableToday, sort, ar]);

  const hasFilters = Boolean(query || specialty || city || availableToday || sort !== 'recommended');
  const reset = () => {
    setQuery('');
    setSpecialty('');
    setCity('');
    setAvailableToday(false);
    setSort('recommended');
  };

  return (
    <div>
      <div className="rounded-[26px] border border-line bg-white p-3 shadow-card sm:p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(220px,1fr)_170px_170px_auto_auto]">
          <label className="relative block sm:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={ar ? 'ابحث باسم الطبيب أو التخصص…' : 'Search doctor or specialty…'} aria-label={ar ? 'بحث' : 'Search'} className="h-11 w-full rounded-full border border-line bg-sand-50/50 ps-10 pe-4 text-xs outline-none transition placeholder:text-slate-400 focus:border-sky-300 focus:bg-white focus:ring-4 focus:ring-sky-500/10" />
          </label>
          <label className="relative block">
            <MapPin className="pointer-events-none absolute start-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <select value={city} onChange={(event) => setCity(event.target.value)} aria-label={ar ? 'المدينة' : 'City'} className="h-11 w-full appearance-none rounded-full border border-line bg-white ps-9 pe-3 text-[11px] font-semibold text-navy-800 outline-none focus:border-sky-300">
              <option value="">{ar ? 'كل المدن' : 'All cities'}</option>
              {cities.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="relative block">
            <SlidersHorizontal className="pointer-events-none absolute start-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label={ar ? 'الترتيب' : 'Sort'} className="h-11 w-full appearance-none rounded-full border border-line bg-white ps-9 pe-3 text-[11px] font-semibold text-navy-800 outline-none focus:border-sky-300">
              <option value="recommended">{ar ? 'الأنسب' : 'Recommended'}</option>
              <option value="experience">{ar ? 'الأكثر خبرة' : 'Most experienced'}</option>
              <option value="name">{ar ? 'الاسم' : 'Name'}</option>
            </select>
          </label>
          <button type="button" onClick={() => setAvailableToday((value) => !value)} aria-pressed={availableToday} title={ar ? 'يعرض الأطباء الذين لديهم يوم عمل مجدول اليوم؛ تأكد من الأوقات قبل الحجز.' : 'Shows doctors with a scheduled workday today; confirm a specific time before booking.'} className={cn('inline-flex h-11 items-center justify-center gap-2 rounded-full border px-3 text-[10px] font-bold transition', availableToday ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-line bg-white text-slate-500 hover:bg-slate-50')}>
            <span className={cn('h-1.5 w-1.5 rounded-full', availableToday ? 'bg-emerald-500' : 'bg-slate-300')} />{ar ? 'جدول اليوم' : 'Scheduled today'}
          </button>
          <div className="flex items-center justify-center rounded-full border border-line bg-sand-50/60 p-0.5 sm:justify-start">
            <button type="button" aria-label={ar ? 'عرض قائمة' : 'List view'} aria-pressed={view === 'list'} onClick={() => setView('list')} className={cn('grid h-9 w-10 place-items-center rounded-full transition', view === 'list' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-400 hover:text-navy-900')}><List className="h-4 w-4" /></button>
            <button type="button" aria-label={ar ? 'عرض شبكي' : 'Grid view'} aria-pressed={view === 'grid'} onClick={() => setView('grid')} className={cn('grid h-9 w-10 place-items-center rounded-full transition', view === 'grid' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-400 hover:text-navy-900')}><Grid2X2 className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="mt-3 flex gap-1.5 overflow-x-auto border-t border-line/70 pt-3 pb-0.5 no-scrollbar">
          <button type="button" onClick={() => setSpecialty('')} className={cn('shrink-0 rounded-full px-3.5 py-1.5 text-[10px] font-bold transition', !specialty ? 'bg-navy-900 text-white' : 'bg-sand-50 text-slate-600 hover:bg-sand-100')}>{ar ? 'كل التخصصات' : 'All specialties'}</button>
          {specialties.map((item) => <button key={item} type="button" onClick={() => setSpecialty(item)} className={cn('shrink-0 rounded-full px-3.5 py-1.5 text-[10px] font-bold transition', specialty === item ? 'bg-navy-900 text-white' : 'bg-sand-50 text-slate-600 hover:bg-sand-100')}>{item}</button>)}
        </div>
      </div>

      <div className="mb-4 mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          {!directoryAvailable ? (ar ? 'تعذر الاتصال بدليل الأطباء مؤقتًا' : 'Doctor directory is temporarily unavailable') : <><span className="tabular font-bold text-navy-900">{filtered.length}</span> {ar ? 'طبيبًا مطابقًا' : 'matching doctors'}{query ? <> · «{query}»</> : null}</>}
        </p>
        <div className="flex items-center gap-3">
          {hasFilters ? <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 transition hover:text-red-500"><X className="h-3.5 w-3.5" />{ar ? 'إعادة الضبط' : 'Reset filters'}</button> : null}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-100"><BadgeCheck className="h-3.5 w-3.5" />{ar ? 'أطباء موثقون' : 'Verified doctors'}</span>
        </div>
      </div>
        {directoryAvailable && filtered.length ? (
          <div className={view === 'list' ? 'grid gap-3' : 'grid gap-4 sm:grid-cols-2 xl:grid-cols-4'}>
            {filtered.map((doctor) => <PublicDoctorCard key={doctor.id} doctor={doctor} locale={locale} view={view} />)}
          </div>
        ) : (
          <div className="rounded-[24px] border border-dashed border-slate-200 bg-white/80 px-6 py-14 text-center">
            <Stethoscope className="mx-auto h-8 w-8 text-slate-300" />
            <h2 className="mt-3 text-sm font-bold text-navy-900">
              {!directoryAvailable
                ? ar ? 'دليل الأطباء غير متاح الآن' : 'Doctor directory is unavailable'
                : ar ? 'لا يوجد أطباء مطابقون للبحث حاليًا' : 'No matching bookable doctors right now'}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-[11px] leading-6 text-slate-500">
              {!directoryAvailable
                ? ar ? 'تعذر جلب البيانات من قاعدة البيانات. أعد المحاولة بعد قليل.' : 'The database could not be reached. Please try again shortly.'
                : ar
                  ? 'تظهر الملفات بعد اعتماد الترخيص وارتباط الطبيب بفرع نشط وخدمات مصرح بها وجدول معتمد. جرّب مسح التصفية أو تحقق لاحقًا.'
                  : 'Profiles appear once a licence is verified and the doctor has an active branch, authorized services, and an approved schedule. Clear your filters or try again later.'}
            </p>
            {directoryAvailable && hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSpecialty('');
                  setCity('');
                }}
                className="mt-4 inline-flex h-9 items-center rounded-full bg-navy-900 px-4 text-[10px] font-bold text-white"
              >
                {ar ? 'مسح التصفية' : 'Clear filters'}
              </button>
            ) : null}
          </div>
        )}
    </div>
  );
}

export function PublicDoctorCard({
  doctor,
  locale,
  organizationSlug,
  view = 'grid',
}: {
  doctor: BookingDoctor;
  locale: Locale;
  organizationSlug?: string;
  view?: 'list' | 'grid';
}) {
  const ar = locale === 'ar';
  const name = doctor.name.replace(/^د\.\s*/, ar ? 'د. ' : 'Dr. ');
  const initial = doctor.name.replace(/^د\.\s*/, '').trim().charAt(0) || 'N';
  const locations = organizationSlug
    ? doctor.practices.filter((practice) => practice.organizationSlug === organizationSlug)
    : doctor.practices.slice(0, 2);
  const doctorHref = organizationSlug
    ? `/doctors/${doctor.id}?organization=${encodeURIComponent(organizationSlug)}`
    : `/doctors/${doctor.id}`;

  const firstPractice = locations[0];
  const fee = firstPractice?.services.find((service) => service.price > 0);
  const photo = doctor.photo;
  const portrait = (
    <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-sky-100 via-blue-50 to-rose-50 sm:h-36 sm:w-32">
      {photo ? (
        <Image src={photo} alt={ar ? `صورة ${name}` : `Portrait of ${name}`} fill sizes="(max-width: 640px) 100vw, 128px" className="object-cover transition duration-500 group-hover:scale-[1.04]" />
      ) : (
        <div className="absolute inset-0 grid place-items-center text-3xl font-black text-navy-800/65">{initial}</div>
      )}
      <span className="absolute end-2 top-2 inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/95 px-2 py-1 text-[9px] font-bold text-navy-900 shadow-sm">
        <BadgeCheck className="h-3.5 w-3.5 text-sky-600" />{ar ? 'موثق' : 'Verified'}
      </span>
    </div>
  );
  const identity = (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Link href={doctorHref} className="truncate text-[16px] font-extrabold text-navy-950 transition hover:text-blue-700">{name}</Link>
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500">
          <BadgeCheck className="h-3.5 w-3.5 text-sky-600" />{ar ? 'طبيب موثق على نبض' : 'NABD-verified doctor'}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {doctor.specialties.slice(0, 3).map((item) => (
          <span key={item} className="rounded-full border border-slate-100 bg-slate-50 px-2.5 py-1 text-[9px] font-semibold text-slate-600">{item}</span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5 text-sky-600" />{doctor.yearsOfExperience} {ar ? 'سنة خبرة' : 'years experience'}</span>
        {doctor.languages.length ? <span className="inline-flex items-center gap-1.5"><Languages className="h-3.5 w-3.5 text-sky-600" />{doctor.languages.join(' · ')}</span> : null}
      </div>
    </>
  );
  const practiceCard = (practice: BookingDoctor['practices'][number]) => (
    <div key={practice.key} className="rounded-2xl border border-slate-100 bg-slate-50/70 px-3.5 py-3">
      <p className="flex items-center gap-2 text-[11px] font-bold text-navy-900"><Building2 className="h-3.5 w-3.5 shrink-0 text-sky-600" /><span className="truncate">{practice.organizationName}</span></p>
      <p className="mt-1.5 flex items-center gap-2 text-[10px] text-slate-500"><MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" /><span className="truncate">{practice.branchName}{practice.branchCity ? ` · ${practice.branchCity}` : ''}</span></p>
      {practice.availableDays.length ? <p className="mt-1.5 text-[9px] text-slate-400">{dayList(practice.availableDays, locale)}</p> : null}
    </div>
  );

  if (view === 'list') {
    return (
      <article className="group rounded-[28px] border border-line bg-white p-4 shadow-card transition duration-300 hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-lift sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
          {portrait}
          <div className="min-w-0 flex-1">
            {identity}
            <div className="mt-4 grid gap-2 sm:max-w-xl">{locations.slice(0, 2).map(practiceCard)}</div>
            {doctor.practices.length > locations.length ? <p className="mt-2 text-[9px] text-slate-400">+{doctor.practices.length - locations.length} {ar ? 'مواقع عمل أخرى' : 'more practice locations'}</p> : null}
          </div>
          <div className="flex shrink-0 flex-row items-center justify-between gap-3 border-t border-slate-100 pt-3 sm:w-44 sm:flex-col sm:items-stretch sm:justify-center sm:border-s-0 sm:border-t-0 sm:border-e sm:pe-1 sm:pt-0">
            <div className="text-start sm:text-center">
              <p className="text-[9px] font-semibold text-slate-400">{ar ? 'رسوم الزيارة' : 'Visit fee'}</p>
              <p className="mt-1 text-base font-extrabold text-navy-950">{fee ? formatMoney(fee.price, fee.currency, locale) : ar ? 'تُحدد عند الحجز' : 'Shown at booking'}</p>
            </div>
            <Link href={doctorHref} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-navy-900 px-5 text-[11px] font-bold text-white transition hover:bg-blue-700">
              <CalendarClock className="h-4 w-4" />{ar ? 'اختر الموقع والوقت' : 'Choose location & time'}
            </Link>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[28px] border border-line bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:border-sky-200 hover:shadow-lift">
      <div className="relative h-64 overflow-hidden bg-gradient-to-br from-sky-100 via-blue-50 to-rose-50">
        {photo ? <Image src={photo} alt={ar ? `صورة ${name}` : `Portrait of ${name}`} fill sizes="(max-width: 768px) 100vw, 25vw" className="object-cover transition duration-500 group-hover:scale-[1.04]" /> : <div className="absolute inset-0 grid place-items-center text-6xl font-black text-navy-800/35">{initial}</div>}
        <span className="absolute end-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/95 px-2.5 py-1.5 text-[9px] font-bold text-navy-900 shadow-sm"><BadgeCheck className="h-3.5 w-3.5 text-sky-600" />{ar ? 'موثق' : 'Verified'}</span>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#061d30] via-[#061d30]/75 to-transparent px-4 pb-4 pt-16 text-white">
          <p className="text-[9px] font-bold text-sky-200">{doctor.specialties[0] ?? (ar ? 'طبيب' : 'Doctor')}</p>
          <Link href={doctorHref} className="mt-1 block truncate text-xl font-extrabold">{name}</Link>
          {firstPractice ? <p className="mt-1 flex items-center gap-1.5 text-[10px] text-white/80"><MapPin className="h-3.5 w-3.5 shrink-0" />{firstPractice.organizationName} · {firstPractice.branchCity ?? firstPractice.organizationCity ?? firstPractice.branchName}</p> : null}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500"><span>{doctor.yearsOfExperience} {ar ? 'سنة خبرة' : 'years experience'}</span><span>{doctor.languages.join(' · ')}</span></div>
        {firstPractice ? <div className="mt-3">{practiceCard(firstPractice)}</div> : null}
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div><p className="text-[9px] text-slate-400">{ar ? 'رسوم الزيارة' : 'Visit fee'}</p><p className="mt-0.5 text-sm font-extrabold text-navy-950">{fee ? formatMoney(fee.price, fee.currency, locale) : ar ? 'تُحدد عند الحجز' : 'Shown at booking'}</p></div>
          <Link href={doctorHref} className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-navy-900 px-4 text-[10px] font-bold text-white transition hover:bg-blue-700"><CalendarClock className="h-3.5 w-3.5" />{ar ? 'احجز' : 'Book'}</Link>
        </div>
      </div>
    </article>
  );
}
