'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CalendarDays, CheckCircle2, Clock, MapPin, ShieldCheck, Video } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { DemoDoctor } from '@/lib/demo-data';
import { localizeDoctor } from '@/lib/demo-i18n';
import type { Locale } from '@/lib/i18n';
import { addDays, dayName, formatMoney, formatTime } from '@/lib/format';

const slots = ['09:00', '09:30', '10:00', '10:30', '11:00', '12:30', '16:00', '16:30', '17:00', '17:30', '18:00'];
const taken = new Set(['10:00', '12:30', '17:00']);

export function DoctorBookingPanel({ doctor, locale }: { doctor: DemoDoctor; locale: Locale }) {
  const view = localizeDoctor(doctor, locale);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(new Date(), index);
    return {
      date,
      label:
        index === 0
          ? locale === 'ar'
            ? 'اليوم'
            : 'Today'
          : index === 1
            ? locale === 'ar'
              ? 'غدًا'
              : 'Tomorrow'
            : dayName(date, locale),
      dayNumber: new Intl.DateTimeFormat('en-US', { day: 'numeric' }).format(date),
      month: new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', { month: 'short' }).format(date),
    };
  });

  const [dayIndex, setDayIndex] = useState(0);
  const [slot, setSlot] = useState('16:30');
  const [visitType, setVisitType] = useState<'IN_PERSON' | 'TELEMEDICINE'>('IN_PERSON');
  const [reason, setReason] = useState('');

  const selectedDate = days[dayIndex].date;
  const isoDate = selectedDate.toISOString().slice(0, 10);
  const bookHref = `/patient/book?doctor=${doctor.id}&date=${isoDate}&slot=${slot}&type=${visitType}`;

  return (
    <div className="rounded-[26px] border border-line bg-white p-5 shadow-float">
      <div className="flex items-start justify-between gap-3 border-b border-line/80 pb-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-600 rtl:tracking-normal">
            {locale === 'ar' ? 'احجز موعدًا' : 'Book an appointment'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'اختر الوقت الأنسب لك' : 'Pick the time that suits you'}
          </p>
        </div>
        <div className="text-end">
          <p className="text-[9px] text-slate-400">{locale === 'ar' ? 'الاستشارة' : 'Consultation'}</p>
          <p className="text-base font-extrabold text-navy-900">{formatMoney(doctor.fee, 'YER', locale)}</p>
        </div>
      </div>

      <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {days.map((day, index) => {
          const active = dayIndex === index;
          return (
            <button
              key={day.dayNumber}
              type="button"
              onClick={() => setDayIndex(index)}
              aria-pressed={active}
              className={cn(
                'flex min-w-[52px] flex-1 flex-col items-center rounded-xl border px-1.5 py-2 transition',
                active
                  ? 'border-navy-900 bg-navy-900 text-white shadow-sm'
                  : 'border-line bg-sand-50/60 text-slate-600 hover:border-blue-300',
              )}
            >
              <span className={cn('text-[8px] font-semibold', active ? 'text-blue-200' : 'text-slate-400')}>
                {day.label.slice(0, 8)}
              </span>
              <span className="tabular mt-0.5 text-sm font-bold">{day.dayNumber}</span>
              <span className={cn('text-[8px]', active ? 'text-blue-200' : 'text-slate-400')}>{day.month}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-[10px] font-bold text-slate-600">
            <Clock className="h-3.5 w-3.5 text-blue-500" />
            {locale === 'ar' ? 'الأوقات المتاحة' : 'Available times'}
          </p>
          <span className="text-[9px] text-slate-400">
            {locale === 'ar' ? 'بتوقيت صنعاء' : 'Sana’a time'}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {slots.map((item) => {
            const disabled = taken.has(item);
            const active = slot === item;
            return (
              <button
                key={item}
                type="button"
                disabled={disabled}
                onClick={() => setSlot(item)}
                aria-pressed={active}
                className={cn(
                  'h-9 rounded-lg border text-[11px] font-semibold transition',
                  disabled
                    ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300 line-through'
                    : active
                      ? 'border-navy-900 bg-navy-900 text-white'
                      : 'border-line bg-white text-navy-800 hover:border-blue-400 hover:bg-blue-50',
                )}
              >
                {formatTime(`${isoDate}T${item}:00`, locale)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => setVisitType('IN_PERSON')}
          aria-pressed={visitType === 'IN_PERSON'}
          className={cn(
            'flex items-center gap-2 rounded-xl border p-2.5 text-start transition',
            visitType === 'IN_PERSON' ? 'border-navy-900 bg-blue-50/50' : 'border-line hover:border-blue-300',
          )}
        >
          <MapPin className="h-4 w-4 shrink-0 text-blue-600" />
          <span className="min-w-0">
            <span className="block text-[10px] font-bold text-navy-900">{locale === 'ar' ? 'حضوري' : 'In person'}</span>
            <span className="block truncate text-[8px] text-slate-400">{view.branch}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setVisitType('TELEMEDICINE')}
          aria-pressed={visitType === 'TELEMEDICINE'}
          className={cn(
            'flex items-center gap-2 rounded-xl border p-2.5 text-start transition',
            visitType === 'TELEMEDICINE' ? 'border-navy-900 bg-blue-50/50' : 'border-line hover:border-blue-300',
          )}
        >
          <Video className="h-4 w-4 shrink-0 text-blue-600" />
          <span className="min-w-0">
            <span className="block text-[10px] font-bold text-navy-900">{locale === 'ar' ? 'عن بُعد' : 'Video'}</span>
            <span className="block truncate text-[8px] text-slate-400">{locale === 'ar' ? 'رابط قبل الموعد' : 'Link before visit'}</span>
          </span>
        </button>
      </div>

      <label className="mt-3 grid gap-1 text-[9px] font-semibold text-slate-500">
        {locale === 'ar' ? 'سبب الزيارة (اختياري)' : 'Reason for visit (optional)'}
        <input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={locale === 'ar' ? 'مثال: متابعة ضغط الدم' : 'e.g. blood pressure follow-up'}
          className="h-9 rounded-lg border border-line px-3 text-[11px] font-normal text-navy-900 outline-none focus:border-blue-400"
        />
      </label>

      <Link
        href={bookHref}
        className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-900 text-sm font-bold text-white transition hover:bg-blue-700"
      >
        <CalendarDays className="h-4 w-4" />
        {locale === 'ar' ? 'متابعة الحجز' : 'Continue to booking'}
      </Link>

      <p className="mt-2.5 flex items-start justify-center gap-1.5 text-center text-[9px] leading-4 text-slate-400">
        <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />
        {locale === 'ar'
          ? 'لن يُخصم أي مبلغ الآن. الدفع عند تفعيل بوابة الدفع.'
          : 'No charge now. Payment once the gateway is enabled.'}
      </p>

      <div className="mt-3 flex items-center justify-between rounded-xl bg-sand-50 px-3 py-2.5 text-[10px] text-slate-500">
        <span className="flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
          {locale === 'ar' ? 'أقرب موعد متاح' : 'Next available'}
        </span>
        <strong className="font-bold text-navy-900">{view.nextSlot}</strong>
      </div>
    </div>
  );
}
