import Link from 'next/link';
import { Star, BadgeCheck, MapPin, CalendarClock, Video } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { DemoDoctor } from '@/lib/demo-data';
import { formatMoney } from '@/lib/format';
import type { Locale } from '@/lib/i18n';

export function DoctorCard({
  doctor,
  locale,
  className,
}: {
  doctor: DemoDoctor;
  locale: Locale;
  className?: string;
}) {
  const name = locale === 'ar' ? doctor.name : doctor.nameEn;
  const specialty = locale === 'ar' ? doctor.specialty : doctor.specialtyEn;

  return (
    <article className={cn('card-hover group relative flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm', className)}>
      {doctor.sponsored && (
        <span className="absolute left-4 top-4 rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">
          {locale === 'ar' ? 'إعلان' : 'Ad'}
        </span>
      )}
      <div className="flex items-start gap-4">
        <div className={cn('flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-xl font-extrabold text-navy-800 ring-1 ring-blue-200/50', doctor.accent)}>
          {name.replace('د. ', '').trim().charAt(0)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate text-base font-bold text-navy-900">
              <Link href={`/doctors/${doctor.id}`} className="after:absolute after:inset-0">
                {name}
              </Link>
            </h3>
            {doctor.verified && <BadgeCheck className="h-4 w-4 shrink-0 text-blue-500" />}
          </div>
          <p className="mt-0.5 text-xs font-semibold text-blue-600">{specialty}</p>
          <p className="mt-1 truncate text-[11px] text-slate-500">{doctor.organization} · {doctor.city}</p>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-4 text-[11px]">
        <span className="flex items-center gap-1 font-semibold text-amber-600">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
          {doctor.rating.toFixed(1)}
          <span className="font-normal text-slate-400">({doctor.reviews})</span>
        </span>
        <span className="text-slate-400">{doctor.experience} {locale === 'ar' ? 'سنة خبرة' : 'yrs exp.'}</span>
      </div>

      <div className="mt-4 grid gap-2 rounded-xl bg-slate-50/80 p-3 text-[11px] text-slate-600">
        <span className="flex items-center gap-2">
          <CalendarClock className="h-3.5 w-3.5 text-blue-500" />
          {locale === 'ar' ? 'أقرب موعد:' : 'Next slot:'} <strong className="font-semibold text-navy-800">{doctor.nextSlot}</strong>
        </span>
        <span className="flex items-center gap-2">
          <MapPin className="h-3.5 w-3.5 text-blue-500" />
          {doctor.branch}
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-[10px] text-slate-400">{locale === 'ar' ? 'الاستشارة' : 'Consultation'}</p>
          <p className="text-sm font-extrabold text-navy-900">{formatMoney(doctor.fee, 'YER', locale)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/doctors/${doctor.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy-800 px-3.5 text-xs font-semibold text-white transition hover:bg-navy-900"
          >
            {locale === 'ar' ? 'احجز' : 'Book'}
          </Link>
        </div>
      </div>
    </article>
  );
}

export function DoctorListCard({ doctor, locale }: { doctor: DemoDoctor; locale: Locale }) {
  const name = locale === 'ar' ? doctor.name : doctor.nameEn;
  const specialty = locale === 'ar' ? doctor.specialty : doctor.specialtyEn;
  return (
    <article className="card-hover flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
      <div className={cn('flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-2xl font-extrabold text-navy-800', doctor.accent)}>
        {name.replace('د. ', '').trim().charAt(0)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/doctors/${doctor.id}`} className="text-base font-bold text-navy-900 hover:text-blue-600">
            {name}
          </Link>
          {doctor.verified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 ring-1 ring-blue-100">
              <BadgeCheck className="h-3 w-3" /> {locale === 'ar' ? 'معتمد' : 'Verified'}
            </span>
          )}
          {doctor.sponsored && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
              {locale === 'ar' ? 'ممول' : 'Sponsored'}
            </span>
          )}
        </div>
        <p className="mt-1 text-xs font-semibold text-blue-600">{specialty} · {doctor.title}</p>
        <p className="mt-1 text-xs text-slate-500">{doctor.organization} — {doctor.branch}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
          <span className="flex items-center gap-1 font-semibold text-amber-600">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {doctor.rating.toFixed(1)}
            <span className="font-normal text-slate-400">({doctor.reviews})</span>
          </span>
          <span className="flex items-center gap-1"><Video className="h-3.5 w-3.5" /> {locale === 'ar' ? 'حضوري وعن بُعد' : 'In-person & video'}</span>
          <span>{doctor.languages.join(' · ')}</span>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 sm:w-40 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
        <div className="text-right sm:text-end">
          <p className="text-[10px] text-slate-400">{locale === 'ar' ? 'أقرب موعد' : 'Next slot'}</p>
          <p className="text-xs font-bold text-navy-800">{doctor.nextSlot}</p>
          <p className="mt-1 text-sm font-extrabold text-navy-900">{formatMoney(doctor.fee, 'YER', locale)}</p>
        </div>
        <Link
          href={`/doctors/${doctor.id}`}
          className="inline-flex h-9 items-center rounded-xl bg-navy-800 px-4 text-xs font-semibold text-white transition hover:bg-navy-900"
        >
          {locale === 'ar' ? 'عرض وحجز' : 'View & book'}
        </Link>
      </div>
    </article>
  );
}
