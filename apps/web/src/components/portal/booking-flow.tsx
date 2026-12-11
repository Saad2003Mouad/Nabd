'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays, Check, ChevronLeft, ChevronRight, Clock, MapPin, Stethoscope, Video,
  ShieldCheck, CheckCircle2, Loader2, User, CreditCard, Info,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';
import { demoDoctors, demoOrganizations } from '@/lib/demo-data';
import { localizeDoctor } from '@/lib/demo-i18n';
import { addDays, dayName, formatDate, formatMoney, formatTime } from '@/lib/format';
import { DoctorPhoto } from '@/components/site/doctor-photo';

const steps = [
  { ar: 'الطبيب', en: 'Doctor' },
  { ar: 'الموعد', en: 'Slot' },
  { ar: 'التأكيد', en: 'Confirm' },
];

export function BookingFlow({
  locale,
  initialDoctor,
  initialOrganization,
}: {
  locale: Locale;
  initialDoctor?: string;
  initialOrganization?: string;
}) {
  const doctorFromOrg = initialOrganization
    ? demoDoctors.find((doctor) => doctor.organizationSlug === initialOrganization)
    : undefined;
  const [step, setStep] = useState(initialDoctor || initialOrganization ? 1 : 0);
  const [doctorId, setDoctorId] = useState(initialDoctor || doctorFromOrg?.id || demoDoctors[0].id);
  const [dayIndex, setDayIndex] = useState(0);
  const [slot, setSlot] = useState('16:30');
  const [type, setType] = useState<'IN_PERSON' | 'TELEMEDICINE'>('IN_PERSON');
  const [reason, setReason] = useState('');
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');

  const doctor = demoDoctors.find((item) => item.id === doctorId) ?? demoDoctors[0];
  const view = localizeDoctor(doctor, locale);
  const organization = demoOrganizations.find((item) => item.slug === doctor.organizationSlug);

  const days = useMemo(
    () =>
      Array.from({ length: 10 }, (_, index) => {
        const date = addDays(new Date(), index);
        return {
          date,
          label: index === 0 ? (locale === 'ar' ? 'اليوم' : 'Today') : index === 1 ? (locale === 'ar' ? 'غدًا' : 'Tomorrow') : dayName(date, locale),
          day: new Intl.DateTimeFormat('en-US', { day: '2-digit' }).format(date),
          month: new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', { month: 'short' }).format(date),
        };
      }),
    [locale],
  );

  const slots = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '16:00', '16:30', '17:00', '17:30', '18:00', '18:30'];
  const taken = new Set(['10:00', '11:30', '17:00']);

  const selectedDate = days[dayIndex].date;

  async function confirm() {
    if (!consent) {
      setError(locale === 'ar' ? 'يجب الموافقة على سياسة الخصوصية.' : 'You must accept the privacy policy.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await new Promise((resolve) => setTimeout(resolve, 700));
      setConfirmed(true);
    } catch {
      setError(locale === 'ar' ? 'تعذر تأكيد الحجز.' : 'Could not confirm booking.');
    } finally {
      setLoading(false);
    }
  }

  if (confirmed) {
    return (
      <div className="mx-auto max-w-xl">
        <div className="rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50">
            <CheckCircle2 className="h-8 w-8 text-emerald-600" />
          </span>
          <h2 className="mt-5 text-xl font-extrabold text-navy-900">{locale === 'ar' ? 'تم تأكيد موعدك' : 'Appointment confirmed'}</h2>
          <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? 'سيصلك تأكيد وتذكير قبل الموعد.' : 'You will receive a confirmation and a reminder before the visit.'}</p>

          <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-start">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="text-[10px] text-slate-400">{locale === 'ar' ? 'رقم الحجز' : 'Booking reference'}</span>
              <span className="font-mono text-xs font-bold text-navy-900">NBD-APT-{Math.floor(100000 + Math.random() * 899999)}</span>
            </div>
            <div className="mt-3 grid gap-2 text-[11px]">
              <Row label={locale === 'ar' ? 'الطبيب' : 'Doctor'} value={view.name} />
              <Row label={locale === 'ar' ? 'المؤسسة' : 'Organization'} value={view.organization} />
              <Row label={locale === 'ar' ? 'التاريخ' : 'Date'} value={formatDate(selectedDate, locale)} />
              <Row label={locale === 'ar' ? 'الوقت' : 'Time'} value={formatTime(`${selectedDate.toISOString().slice(0, 10)}T${slot}:00`, locale)} />
              <Row label={locale === 'ar' ? 'النوع' : 'Type'} value={type === 'IN_PERSON' ? (locale === 'ar' ? 'حضوري' : 'In person') : (locale === 'ar' ? 'عن بُعد' : 'Video')} />
              <Row label={locale === 'ar' ? 'الرسوم' : 'Fee'} value={formatMoney(doctor.fee, 'YER', locale)} />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href="/patient/appointments" className="inline-flex h-10 items-center rounded-xl bg-navy-800 px-4 text-xs font-bold text-white">{locale === 'ar' ? 'مواعيدي' : 'My appointments'}</Link>
            <Link href="/patient" className="inline-flex h-10 items-center rounded-xl border border-slate-200 px-4 text-xs font-bold text-navy-800">{locale === 'ar' ? 'الرئيسية' : 'Home'}</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex items-center justify-between">
        {steps.map((item, index) => (
          <div key={item.en} className="flex flex-1 items-center last:flex-none">
            <div className="flex items-center gap-2">
              <span className={cn('flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold transition', index < step ? 'bg-emerald-500 text-white' : index === step ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-400')}>
                {index < step ? <Check className="h-4 w-4" /> : index + 1}
              </span>
              <span className={cn('text-[11px] font-bold', index === step ? 'text-navy-900' : 'text-slate-400')}>{locale === 'ar' ? item.ar : item.en}</span>
            </div>
            {index < steps.length - 1 && <span className={cn('mx-3 h-px flex-1', index < step ? 'bg-emerald-300' : 'bg-slate-200')} />}
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5">
          {step === 0 && (
            <div>
              <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'اختر الطبيب' : 'Choose a doctor'}</h2>
              <p className="mt-0.5 text-[10px] text-slate-400">{locale === 'ar' ? 'أطباء معتمدون من مؤسسات موثوقة.' : 'Verified doctors from trusted organizations.'}</p>
              <div className="mt-4 grid gap-2">
                {demoDoctors.slice(0, 6).map((item) => {
                  const itemView = localizeDoctor(item, locale);
                  return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDoctorId(item.id)}
                    className={cn(
                      'flex items-center gap-3 rounded-xl border p-3 text-start transition',
                      doctorId === item.id ? 'border-navy-800 bg-blue-50/50 ring-1 ring-navy-800' : 'border-slate-200 hover:border-blue-300',
                    )}
                  >
                    <DoctorPhoto
                      doctor={item}
                      locale={locale}
                      className="h-11 w-11 shrink-0 rounded-xl"
                      sizes="44px"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-navy-900">{itemView.name}</p>
                      <p className="text-[10px] text-blue-600">{itemView.specialty}</p>
                      <p className="mt-0.5 truncate text-[9px] text-slate-400">{itemView.organization} · {itemView.city}</p>
                    </div>
                    <div className="text-end">
                      <p className="text-[10px] font-extrabold text-navy-900">{formatMoney(item.fee, 'YER', locale)}</p>
                      <p className="text-[8px] text-emerald-600">{itemView.nextSlot}</p>
                    </div>
                    {doctorId === item.id && <CheckCircle2 className="h-4 w-4 shrink-0 text-navy-800" />}
                  </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 1 && (
            <div>
              <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'اختر التاريخ والوقت' : 'Choose date and time'}</h2>
              <p className="mt-0.5 text-[10px] text-slate-400">{view.name} · {view.organization}</p>

              <div className="mt-4 flex gap-1.5 overflow-x-auto pb-2 no-scrollbar">
                {days.map((day, index) => (
                  <button
                    key={day.day}
                    type="button"
                    onClick={() => setDayIndex(index)}
                    className={cn(
                      'flex min-w-[58px] flex-col items-center rounded-xl border px-2 py-2 transition',
                      dayIndex === index ? 'border-navy-800 bg-navy-800 text-white' : 'border-slate-200 hover:border-blue-300',
                    )}
                  >
                    <span className={cn('text-[8px]', dayIndex === index ? 'text-blue-200' : 'text-slate-400')}>{day.label.slice(0, 8)}</span>
                    <span className="mt-0.5 text-base font-extrabold">{day.day}</span>
                    <span className={cn('text-[8px]', dayIndex === index ? 'text-blue-200' : 'text-slate-400')}>{day.month}</span>
                  </button>
                ))}
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-bold text-slate-600">{locale === 'ar' ? 'الأوقات المتاحة' : 'Available times'}</p>
                  <span className="text-[9px] text-slate-400">{locale === 'ar' ? 'بتوقيت صنعاء' : 'Sana’a time'}</span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                  {slots.map((item) => {
                    const disabled = taken.has(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        disabled={disabled}
                        onClick={() => setSlot(item)}
                        className={cn(
                          'h-9 rounded-lg border text-[11px] font-semibold transition',
                          disabled
                            ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300 line-through'
                            : slot === item
                              ? 'border-navy-800 bg-navy-800 text-white'
                              : 'border-slate-200 text-navy-800 hover:border-blue-400 hover:bg-blue-50',
                        )}
                      >
                        {formatTime(`${selectedDate.toISOString().slice(0, 10)}T${item}:00`, locale)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <button type="button" onClick={() => setType('IN_PERSON')} className={cn('flex items-center gap-2.5 rounded-xl border p-3 text-start', type === 'IN_PERSON' ? 'border-navy-800 bg-blue-50/40' : 'border-slate-200')}>
                  <MapPin className="h-4 w-4 text-blue-600" />
                  <div><p className="text-[11px] font-bold text-navy-900">{locale === 'ar' ? 'زيارة حضورية' : 'In-person visit'}</p><p className="text-[9px] text-slate-400">{view.branch}</p></div>
                </button>
                <button type="button" onClick={() => setType('TELEMEDICINE')} className={cn('flex items-center gap-2.5 rounded-xl border p-3 text-start', type === 'TELEMEDICINE' ? 'border-navy-800 bg-blue-50/40' : 'border-slate-200')}>
                  <Video className="h-4 w-4 text-blue-600" />
                  <div><p className="text-[11px] font-bold text-navy-900">{locale === 'ar' ? 'استشارة عن بُعد' : 'Video consultation'}</p><p className="text-[9px] text-slate-400">{locale === 'ar' ? 'رابط يصل قبل الموعد' : 'Link arrives before the visit'}</p></div>
                </button>
              </div>

              <label className="mt-3 grid gap-1.5 text-[10px] font-semibold text-slate-600">
                {locale === 'ar' ? 'سبب الزيارة (اختياري)' : 'Reason for visit (optional)'}
                <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={2} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-normal outline-none focus:border-blue-400" />
              </label>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'راجع وأكد' : 'Review and confirm'}</h2>
              <div className="mt-4 rounded-xl bg-slate-50 p-4">
                <div className="flex items-center gap-3">
                  <DoctorPhoto doctor={doctor} locale={locale} className="h-12 w-12 rounded-xl" sizes="48px" />
                  <div>
                    <p className="text-xs font-bold text-navy-900">{view.name}</p>
                    <p className="text-[10px] text-blue-600">{view.specialty} · {view.organization}</p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
                  <div className="rounded-lg bg-white p-2.5"><p className="text-slate-400">{locale === 'ar' ? 'التاريخ' : 'Date'}</p><p className="mt-0.5 font-bold text-navy-900">{formatDate(selectedDate, locale, { weekday: 'short', day: '2-digit', month: 'short' })}</p></div>
                  <div className="rounded-lg bg-white p-2.5"><p className="text-slate-400">{locale === 'ar' ? 'الوقت' : 'Time'}</p><p className="mt-0.5 font-bold text-navy-900">{formatTime(`${selectedDate.toISOString().slice(0, 10)}T${slot}:00`, locale)}</p></div>
                  <div className="rounded-lg bg-white p-2.5"><p className="text-slate-400">{locale === 'ar' ? 'النوع' : 'Type'}</p><p className="mt-0.5 font-bold text-navy-900">{type === 'IN_PERSON' ? (locale === 'ar' ? 'حضوري' : 'In person') : (locale === 'ar' ? 'عن بُعد' : 'Video')}</p></div>
                  <div className="rounded-lg bg-white p-2.5"><p className="text-slate-400">{locale === 'ar' ? 'الرسوم' : 'Fee'}</p><p className="mt-0.5 font-bold text-navy-900">{formatMoney(doctor.fee, 'YER', locale)}</p></div>
                </div>
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-xl bg-blue-50/60 p-3">
                <User className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <p className="text-[10px] leading-5 text-blue-800">
                  {locale === 'ar' ? 'سيُحجز الموعد باسم أمل محمد الحميري (NBD-10428). يمكنك تعديل بيانات المريض من الملف الشخصي.' : 'This booking is for Amal Mohammed Alhimiari (NBD-10428). You can edit patient details in your profile.'}
                </p>
              </div>

              <div className="mt-3 flex items-start gap-2 rounded-xl border border-slate-200 p-3">
                <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <p className="text-[10px] leading-5 text-slate-500">
                  {locale === 'ar' ? 'الدفع عند الوصول أو عبر بوابة الدفع عند تفعيلها. لا يتم خصم أي مبلغ الآن.' : 'Pay at arrival or via the payment gateway once enabled. Nothing is charged now.'}
                </p>
              </div>

              <label className="mt-3 flex items-start gap-2 text-[10px] leading-5 text-slate-600">
                <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300" />
                {locale === 'ar' ? 'أوافق على سياسة الخصوصية ومشاركة بيانات هذا الحجز مع المؤسسة والطبيب المختار.' : 'I agree to the privacy policy and sharing this booking data with the selected organization and doctor.'}
              </label>
              {error && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-[10px] font-semibold text-red-600">{error}</p>}
            </div>
          )}

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setStep((value) => Math.max(0, value - 1))}
              disabled={step === 0}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-4 text-xs font-bold text-navy-800 transition hover:bg-slate-50 disabled:opacity-40"
            >
              {locale === 'ar' ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              {locale === 'ar' ? 'السابق' : 'Back'}
            </button>
            {step < 2 ? (
              <button
                type="button"
                onClick={() => setStep((value) => Math.min(2, value + 1))}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-navy-800 px-5 text-xs font-bold text-white transition hover:bg-navy-900"
              >
                {locale === 'ar' ? 'التالي' : 'Continue'}
                {locale === 'ar' ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            ) : (
              <button
                type="button"
                onClick={confirm}
                disabled={loading}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-5 text-xs font-bold text-white transition hover:bg-navy-900 disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {locale === 'ar' ? 'تأكيد الحجز' : 'Confirm booking'}
              </button>
            )}
          </div>
        </div>

        <aside className="min-w-0 space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'ملخص الحجز' : 'Booking summary'}</h3>
            <div className="mt-3 grid gap-2.5 text-[10px]">
              <div className="flex items-center gap-2.5">
                <Stethoscope className="h-3.5 w-3.5 text-blue-500" />
                <div><p className="text-slate-400">{locale === 'ar' ? 'الطبيب' : 'Doctor'}</p><p className="font-bold text-navy-900">{view.name}</p></div>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPin className="h-3.5 w-3.5 text-blue-500" />
                <div><p className="text-slate-400">{locale === 'ar' ? 'المؤسسة' : 'Organization'}</p><p className="font-bold text-navy-900">{view.organization}</p></div>
              </div>
              <div className="flex items-center gap-2.5">
                <CalendarDays className="h-3.5 w-3.5 text-blue-500" />
                <div><p className="text-slate-400">{locale === 'ar' ? 'التاريخ' : 'Date'}</p><p className="font-bold text-navy-900">{formatDate(selectedDate, locale, { day: '2-digit', month: 'short' })}</p></div>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="h-3.5 w-3.5 text-blue-500" />
                <div><p className="text-slate-400">{locale === 'ar' ? 'الوقت' : 'Time'}</p><p className="font-bold text-navy-900">{formatTime(`${selectedDate.toISOString().slice(0, 10)}T${slot}:00`, locale)}</p></div>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-[10px] text-slate-400">{locale === 'ar' ? 'الإجمالي' : 'Total'}</span>
              <span className="text-sm font-extrabold text-navy-900">{formatMoney(doctor.fee, 'YER', locale)}</span>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <div>
              <p className="text-[10px] font-bold text-emerald-900">{locale === 'ar' ? 'حجز محمي' : 'Protected booking'}</p>
              <p className="mt-0.5 text-[9px] leading-4 text-emerald-800">{locale === 'ar' ? 'بياناتك لا تُشارك إلا مع المؤسسة المختارة.' : 'Your data is shared only with the selected organization.'}</p>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-slate-200 bg-white p-3.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <p className="text-[9px] leading-4 text-slate-500">{locale === 'ar' ? 'إلغاء مجاني حتى 24 ساعة قبل الموعد وفق سياسة المؤسسة.' : 'Free cancellation up to 24 hours before the visit, per organization policy.'}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-400">{label}</span>
      <span className="font-bold text-navy-900">{value}</span>
    </div>
  );
}
