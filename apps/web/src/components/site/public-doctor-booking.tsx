'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { BookingPractice, BookingSlotsResponse } from '@/lib/booking-types';
import type { Locale } from '@/lib/i18n';

const DAY_LABELS: Array<{ ar: string; en: string }> = [
  { ar: 'الأحد', en: 'Sun' },
  { ar: 'الاثنين', en: 'Mon' },
  { ar: 'الثلاثاء', en: 'Tue' },
  { ar: 'الأربعاء', en: 'Wed' },
  { ar: 'الخميس', en: 'Thu' },
  { ar: 'الجمعة', en: 'Fri' },
  { ar: 'السبت', en: 'Sat' },
];

function dateKeyInZone(timeZone: string, date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${lookup.year}-${lookup.month}-${lookup.day}`;
}

function addDaysToKey(key: string, offset: number) {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + offset));
  return {
    key: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`,
    dayOfWeek: date.getUTCDay(),
    dayNumber: date.getUTCDate(),
    monthShort: new Intl.DateTimeFormat('ar-YE', { month: 'short', timeZone: 'UTC', numberingSystem: 'latn' }).format(date),
    monthShortEn: new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(date),
  };
}

function formatSlot(iso: string, timeZone: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
    numberingSystem: 'latn',
  }).format(new Date(iso));
}

function firstWorkingDateKey(practice: BookingPractice) {
  const base = dateKeyInZone(practice.timeZone);
  for (let offset = 0; offset < 14; offset += 1) {
    const day = addDaysToKey(base, offset);
    if (practice.availableDays.includes(day.dayOfWeek)) return day.key;
  }
  return base;
}

export function PublicDoctorBooking({
  doctorId,
  practices,
  locale,
  initialOrganizationSlug,
}: {
  doctorId: string;
  practices: BookingPractice[];
  locale: Locale;
  initialOrganizationSlug?: string;
}) {
  const ar = locale === 'ar';
  const initialPractice =
    (initialOrganizationSlug
      ? practices.find((item) => item.organizationSlug === initialOrganizationSlug)
      : undefined) ?? practices[0];
  const [practiceKey, setPracticeKey] = useState(initialPractice?.key ?? '');
  const practice = practices.find((item) => item.key === practiceKey) ?? practices[0];
  const [serviceId, setServiceId] = useState(initialPractice?.services[0]?.id ?? '');
  const [dateKey, setDateKey] = useState(() =>
    initialPractice ? firstWorkingDateKey(initialPractice) : dateKeyInZone('Asia/Aden'),
  );
  const [slotsData, setSlotsData] = useState<BookingSlotsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [slot, setSlot] = useState<string | null>(null);

  const days = useMemo(() => {
    if (!practice) return [];
    const base = dateKeyInZone(practice.timeZone);
    return Array.from({ length: 7 }, (_, index) => addDaysToKey(base, index));
  }, [practice]);

  useEffect(() => {
    if (!practice) return;
    setServiceId(practice.services[0]?.id ?? '');
    setDateKey(firstWorkingDateKey(practice));
    setSlot(null);
    setSlotsData(null);
    setError('');
  }, [practiceKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!practice || !serviceId || !dateKey) return;
    if (!practice.services.some((item) => item.id === serviceId)) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setSlotsData(null);
    const params = new URLSearchParams({
      organizationId: practice.organizationId,
      branchId: practice.branchId,
      doctorProfileId: doctorId,
      serviceId,
      date: dateKey,
    });
    fetch(`/api/v1/public/appointments/slots?${params}`, { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحميل الأوقات المتاحة.' : 'Could not load available times.'));
        setSlotsData(body.data);
      })
      .catch((caught) => {
        if ((caught as Error).name === 'AbortError') return;
        setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحميل الأوقات المتاحة.' : 'Could not load available times.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [practice, serviceId, dateKey, doctorId, ar]);

  if (!practice) return null;

  const chosenDate = days.find((day) => day.key === dateKey);
  const bookingHref =
    slot && serviceId
      ? `/patient/book?doctor=${encodeURIComponent(doctorId)}&organization=${encodeURIComponent(practice.organizationSlug)}&branch=${encodeURIComponent(practice.branchId)}&service=${encodeURIComponent(serviceId)}&date=${encodeURIComponent(dateKey)}&slot=${encodeURIComponent(slot)}`
      : '#';

  return (
    <div className="overflow-hidden rounded-[26px] border border-line bg-white shadow-float">
      <div className="border-b border-line bg-gradient-to-br from-navy-900 to-navy-800 p-5 text-white">
        <p className="flex items-center gap-2 text-xs font-bold">
          <CalendarDays className="h-4 w-4 text-blue-200" />
          {ar ? 'احجز موعدًا' : 'Book an appointment'}
        </p>
        <p className="mt-1 text-[10px] leading-5 text-blue-100/70">
          {ar
            ? 'اختر موقع العمل، ثم الخدمة، ثم الوقت. التوفر يُحسب من الجدول الكامل للطبيب عبر جميع مواقعه.'
            : 'Choose a practice location, then service, then time. Availability uses the doctor’s full calendar across all locations.'}
        </p>
      </div>

      <div className="space-y-4 p-4">
        <div>
          <p className="text-[10px] font-bold text-navy-900">
            <span className="me-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-navy-900 text-[9px] text-white">1</span>
            {ar ? 'موقع العمل' : 'Practice location'}
          </p>
          <div className="mt-2 grid gap-2">
            {practices.map((item) => {
              const active = item.key === practice.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setPracticeKey(item.key)}
                  className={cn(
                    'w-full rounded-2xl border p-3 text-start transition',
                    active ? 'border-blue-400 bg-blue-50/60 ring-2 ring-blue-500/10' : 'border-slate-200 bg-white hover:border-blue-200',
                  )}
                >
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-navy-900">
                    <Building2 className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                    {item.organizationName}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-[10px] text-slate-500">
                    <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                    {item.branchName}{item.branchCity ? ` · ${item.branchCity}` : ''}
                  </p>
                  {item.branchAddress ? <p className="mt-0.5 ps-4.5 text-[9px] text-slate-400">{item.branchAddress}</p> : null}
                  <p className="mt-1.5 text-[9px] text-slate-500">
                    {ar ? 'أيام العمل: ' : 'Days: '}
                    {item.availableDays.map((day) => DAY_LABELS[day]?.[locale] ?? '').filter(Boolean).join(' · ')}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[10px] font-bold text-navy-900">
            <span className="me-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-navy-900 text-[9px] text-white">2</span>
            {ar ? 'الخدمة في هذا الموقع' : 'Service at this location'}
          </p>
          <div className="mt-2 grid gap-1.5">
            {practice.services.map((service) => {
              const active = service.id === serviceId;
              return (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => {
                    setServiceId(service.id);
                    setSlot(null);
                  }}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-start transition',
                    active ? 'border-blue-400 bg-blue-50/60' : 'border-slate-200 hover:border-blue-200',
                  )}
                >
                  <span className={cn('grid h-4 w-4 shrink-0 place-items-center rounded-full border', active ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300')}>
                    {active ? <CheckCircle2 className="h-3 w-3" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[10px] font-bold text-navy-900">
                      {service.type === 'TELEMEDICINE' ? <Video className="h-3 w-3 text-blue-500" /> : null}
                      {service.name}
                    </span>
                    <span className="mt-0.5 block text-[9px] text-slate-400">
                      {service.durationMinutes} {ar ? 'دقيقة' : 'min'} · {new Intl.NumberFormat(ar ? 'ar-YE' : 'en-US', { style: 'currency', currency: service.currency, numberingSystem: 'latn', maximumFractionDigits: 0 }).format(service.price)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[10px] font-bold text-navy-900">
            <span className="me-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-navy-900 text-[9px] text-white">3</span>
            {ar ? 'اليوم والوقت' : 'Day & time'}
          </p>
          <div className="mt-2 grid grid-cols-7 gap-1">
            {days.map((day) => {
              const working = practice.availableDays.includes(day.dayOfWeek);
              const active = day.key === dateKey;
              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => {
                    if (!working) return;
                    setDateKey(day.key);
                    setSlot(null);
                  }}
                  disabled={!working}
                  className={cn(
                    'rounded-xl border px-1 py-2 text-center transition',
                    active
                      ? 'border-navy-900 bg-navy-900 text-white'
                      : working
                        ? 'border-slate-200 bg-white text-navy-900 hover:border-blue-300'
                        : 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300',
                  )}
                >
                  <span className="block text-[8px] font-semibold">{DAY_LABELS[day.dayOfWeek]?.[locale]}</span>
                  <span className="mt-0.5 block text-[12px] font-extrabold tabular-nums">{day.dayNumber}</span>
                  <span className="block text-[7px]">{ar ? day.monthShort : day.monthShortEn}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[9px] text-slate-400">
            {ar ? `التوقيت: ${practice.timeZone}` : `Time zone: ${practice.timeZone}`}
          </p>

          <div className="mt-3 min-h-[76px]">
            {loading ? (
              <p className="flex items-center justify-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-5 text-[10px] text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {ar ? 'جاري التحقق من الأوقات المتاحة…' : 'Checking available times…'}
              </p>
            ) : error ? (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-3 text-[10px] leading-5 text-rose-700">{error}</p>
            ) : slotsData && slotsData.slots.length > 0 ? (
              <div className="grid grid-cols-3 gap-1.5">
                {slotsData.slots.map((item) => {
                  const active = slot === item.startAt;
                  return (
                    <button
                      key={item.startAt}
                      type="button"
                      onClick={() => setSlot(item.startAt)}
                      className={cn(
                        'inline-flex h-9 items-center justify-center gap-1 rounded-xl border text-[11px] font-bold tabular-nums transition',
                        active
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 bg-white text-navy-900 hover:border-blue-300',
                      )}
                    >
                      <Clock className="h-3 w-3 opacity-60" />
                      {formatSlot(item.startAt, practice.timeZone, locale)}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-[10px] leading-5 text-slate-500">
                {chosenDate
                  ? ar
                    ? 'لا توجد أوقات متاحة في هذا اليوم. جرّب يومًا آخر.'
                    : 'No available times on this day. Try another day.'
                  : ''}
              </p>
            )}
          </div>
        </div>

        {slot ? (
          <Link
            href={bookingHref}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-900 text-xs font-bold text-white transition hover:bg-blue-700"
          >
            <CalendarDays className="h-4 w-4" />
            {ar
              ? `متابعة الحجز · ${formatSlot(slot, practice.timeZone, locale)}`
              : `Continue booking · ${formatSlot(slot, practice.timeZone, locale)}`}
          </Link>
        ) : (
          <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-center text-[9px] leading-5 text-slate-500">
            {ar ? 'اختر وقتًا لعرض زر متابعة الحجز.' : 'Pick a time to continue booking.'}
          </p>
        )}
        {slot ? (
          <p className="text-center text-[9px] leading-5 text-slate-400">
            {ar
              ? 'يتطلب الحجز حساب مريض. لن يُطلب منك أي دفع إلكتروني هنا، والموعد يُؤكد على الخادم بعد التحقق من الجدول الكامل.'
              : 'Booking requires a patient account. No online payment is requested here, and the slot is confirmed server-side against the doctor’s full calendar.'}
          </p>
        ) : null}
        <p className="flex items-start gap-1.5 rounded-xl border border-emerald-100 bg-emerald-50/60 px-3 py-2.5 text-[9px] leading-5 text-emerald-900">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {ar
            ? 'لا يمكن حجز موعد دون تحديد المؤسسة والفرع والطبيب والخدمة، ويُرفض أي تعارض زمني على مستوى جميع مواقع الطبيب.'
            : 'An appointment cannot be booked without organization, branch, doctor, and service, and any conflict across all of the doctor’s locations is rejected.'}
        </p>
      </div>
    </div>
  );
}
