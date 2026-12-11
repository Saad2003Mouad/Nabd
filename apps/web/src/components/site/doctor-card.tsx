import Link from 'next/link';
import { Star, BadgeCheck, MapPin, CalendarClock, Video, ArrowUpRight } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { DemoDoctor } from '@/lib/demo-data';
import { localizeDoctor } from '@/lib/demo-i18n';
import { formatMoney } from '@/lib/format';
import type { Locale } from '@/lib/i18n';
import { DoctorPhoto } from './doctor-photo';

export function DoctorCard({
  doctor,
  locale,
  className,
}: {
  doctor: DemoDoctor;
  locale: Locale;
  className?: string;
}) {
  const view = localizeDoctor(doctor, locale);

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-[26px] border border-line bg-white shadow-card transition-all duration-500 hover:-translate-y-1.5 hover:border-blue-200 hover:shadow-lift',
        className,
      )}
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-sand-100">
        <DoctorPhoto
          doctor={doctor}
          locale={locale}
          className="absolute inset-0 h-full w-full"
          sizes="(max-width: 640px) 100vw, (max-width: 1280px) 33vw, 380px"
          imageClassName="transition-transform duration-700 ease-out group-hover:scale-[1.045]"
        />
        <span className="photo-veil absolute inset-0" aria-hidden />

        <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
          {doctor.verified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-navy-900 shadow-sm backdrop-blur">
              <BadgeCheck className="h-3.5 w-3.5 text-blue-500" />
              {locale === 'ar' ? 'معتمد' : 'Verified'}
            </span>
          ) : (
            <span />
          )}
          {doctor.sponsored && (
            <span className="rounded-full bg-navy-900/60 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-white backdrop-blur">
              {locale === 'ar' ? 'إعلان' : 'Ad'}
            </span>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <p className="text-[10px] font-bold tracking-[0.14em] text-blue-100 rtl:tracking-normal">{view.specialty}</p>
          <h3 className="mt-1.5 text-xl font-semibold leading-7 drop-shadow-[0_1px_12px_rgba(4,18,28,0.45)]">
            <Link href={`/doctors/${doctor.id}`} className="after:absolute after:inset-0">
              {view.name}
            </Link>
          </h3>
          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-white/80">
            <MapPin className="h-3.5 w-3.5" />
            {view.organization} · {view.city}
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="flex items-center justify-between gap-3 text-[11px]">
          <span className="flex items-center gap-1 font-semibold text-amber-600">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span className="tabular font-bold">{doctor.rating.toFixed(1)}</span>
            <span className="font-normal text-slate-400">({doctor.reviews})</span>
          </span>
          <span className="text-slate-400">
            {doctor.experience} {locale === 'ar' ? 'سنة خبرة' : 'yrs exp.'}
          </span>
        </div>

        <div className="flex items-end justify-between gap-3 border-t border-line/80 pt-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-600">
              <CalendarClock className="h-3.5 w-3.5" />
              {view.nextSlot}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-400">
              {locale === 'ar' ? 'الاستشارة' : 'Consultation'}
            </p>
            <p className="text-sm font-extrabold text-navy-900">{formatMoney(doctor.fee, 'YER', locale)}</p>
          </div>
          <span className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 text-xs font-bold text-white transition-colors group-hover:bg-blue-700">
            {locale === 'ar' ? 'احجز' : 'Book'}
            <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
          </span>
        </div>
      </div>
    </article>
  );
}

export function DoctorListCard({ doctor, locale }: { doctor: DemoDoctor; locale: Locale }) {
  const view = localizeDoctor(doctor, locale);

  return (
    <article className="group flex flex-col gap-4 rounded-[22px] border border-line bg-white p-4 shadow-card transition-all duration-300 hover:border-blue-200 hover:shadow-float sm:flex-row sm:items-center">
      <DoctorPhoto
        doctor={doctor}
        locale={locale}
        className="h-24 w-24 shrink-0 rounded-2xl sm:h-28 sm:w-28"
        sizes="112px"
        imageClassName="transition-transform duration-500 group-hover:scale-105"
      />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/doctors/${doctor.id}`} className="text-[15px] font-bold text-navy-900 transition hover:text-blue-600">
            {view.name}
          </Link>
          {doctor.verified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold text-blue-700 ring-1 ring-blue-100">
              <BadgeCheck className="h-3 w-3" /> {locale === 'ar' ? 'معتمد' : 'Verified'}
            </span>
          )}
          {doctor.sponsored && (
            <span className="rounded-full bg-sand-100 px-2 py-0.5 text-[9px] font-bold text-sand-700">
              {locale === 'ar' ? 'ممول' : 'Sponsored'}
            </span>
          )}
        </div>
        <p className="mt-1 text-xs font-semibold text-blue-600">{view.title}</p>
        <p className="mt-1 text-[11px] text-slate-500">{view.organization} — {view.branch}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
          <span className="flex items-center gap-1 font-semibold text-amber-600">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> {doctor.rating.toFixed(1)}
            <span className="font-normal text-slate-400">({doctor.reviews})</span>
          </span>
          <span className="flex items-center gap-1"><Video className="h-3.5 w-3.5" /> {locale === 'ar' ? 'حضوري وعن بُعد' : 'In-person & video'}</span>
          <span>{view.languages.join(' · ')}</span>
        </div>
      </div>

      <div className="flex items-end justify-between gap-3 border-t border-line/80 pt-3 sm:w-44 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
        <div className="text-start sm:text-end">
          <p className="flex items-center gap-1 text-[10px] text-emerald-600 sm:justify-end">
            <CalendarClock className="h-3.5 w-3.5" />
            <span className="font-semibold">{view.nextSlot}</span>
          </p>
          <p className="mt-1 text-base font-extrabold text-navy-900">{formatMoney(doctor.fee, 'YER', locale)}</p>
        </div>
        <Link
          href={`/doctors/${doctor.id}`}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-xs font-bold text-white transition hover:bg-blue-700"
        >
          {locale === 'ar' ? 'عرض وحجز' : 'View & book'}
          <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
        </Link>
      </div>
    </article>
  );
}
