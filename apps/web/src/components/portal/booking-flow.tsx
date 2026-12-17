'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Info,
  Loader2,
  MapPin,
  ShieldCheck,
  Stethoscope,
  Video,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';
import type {
  BookingDoctor,
  BookingPractice,
  BookingService,
  BookingSlotsResponse,
} from '@/lib/booking-types';

type Props = {
  locale: Locale;
  doctors: BookingDoctor[];
  patientName: string;
  initialDoctor?: string;
  initialOrganization?: string;
  initialBranch?: string;
  initialService?: string;
  initialDate?: string;
  initialSlot?: string;
};

type CreatedAppointment = {
  reference: string;
  startAt: string;
  organization: { name: string; slug: string };
  branch: { name: string };
  doctorProfile: { user: { name: string } };
  service: { name: string };
};

const TYPE_LABELS: Record<string, { ar: string; en: string }> = {
  HOSPITAL: { ar: 'مستشفى', en: 'Hospital' },
  CLINIC: { ar: 'عيادة', en: 'Clinic' },
  MEDICAL_CENTER: { ar: 'مركز طبي', en: 'Medical centre' },
  LABORATORY: { ar: 'مختبر', en: 'Laboratory' },
  IMAGING_CENTER: { ar: 'مركز أشعة', en: 'Imaging centre' },
};

function dateKeyInZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '01';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function addDaysToKey(key: string, days: number) {
  const [year, month, day] = key.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return next.toISOString().slice(0, 10);
}

function formatDay(key: string, locale: Locale, timeZone: string) {
  const noon = new Date(`${key}T12:00:00Z`);
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    numberingSystem: 'latn',
  }).format(noon);
}

function formatClock(value: string, locale: Locale, timeZone: string) {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    numberingSystem: 'latn',
  }).format(new Date(value));
}

function formatFullDay(value: string, locale: Locale, timeZone: string) {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    numberingSystem: 'latn',
  }).format(new Date(value));
}

function money(value: number, currency: string, locale: Locale) {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    style: 'currency',
    currency,
    numberingSystem: 'latn',
    maximumFractionDigits: 0,
  }).format(value);
}

export function BookingFlow({
  locale,
  doctors,
  patientName,
  initialDoctor,
  initialOrganization,
  initialBranch,
  initialService,
  initialDate,
  initialSlot,
}: Props) {
  const ar = locale === 'ar';
  const firstDoctor = doctors.find((doctor) => doctor.id === initialDoctor) ?? doctors[0];
  const initialPractice =
    (initialBranch
      ? firstDoctor?.practices.find((practice) => practice.branchId === initialBranch)
      : undefined) ??
    firstDoctor?.practices.find((practice) => practice.organizationSlug === initialOrganization) ??
    firstDoctor?.practices[0];
  const initialServiceId =
    (initialService && initialPractice?.services.find((item) => item.id === initialService)?.id) ||
    initialPractice?.services[0]?.id ||
    '';
  const startsWithSelection = Boolean(initialPractice && initialServiceId);

  const [step, setStep] = useState(startsWithSelection ? (initialSlot ? 3 : 2) : 0);
  const [doctorId, setDoctorId] = useState(firstDoctor?.id ?? '');
  const [practiceKey, setPracticeKey] = useState(initialPractice?.key ?? '');
  const [serviceId, setServiceId] = useState(initialServiceId);
  const [dateKey, setDateKey] = useState(initialDate ?? '');
  const [slot, setSlot] = useState<string | null>(initialSlot ?? null);
  const [slots, setSlots] = useState<BookingSlotsResponse | null>(null);
  const [slotsRefresh, setSlotsRefresh] = useState(0);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<CreatedAppointment | null>(null);
  const [waitlistBusy, setWaitlistBusy] = useState(false);
  const [waitlistMessage, setWaitlistMessage] = useState('');

  const doctor = doctors.find((item) => item.id === doctorId) ?? doctors[0];
  const practice = doctor?.practices.find((item) => item.key === practiceKey) ?? doctor?.practices[0];
  const service = practice?.services.find((item) => item.id === serviceId) ?? practice?.services[0];

  async function joinWaitlist() {
    if (!practice || !doctor || !dateKey) return;
    setWaitlistBusy(true); setWaitlistMessage(''); setError('');
    try {
      const response = await fetch('/api/v1/appointments/waitlist', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ organizationId: practice.organizationId, branchId: practice.branchId, doctorProfileId: doctor.id, date: dateKey, appointmentType: 'IN_PERSON' }) });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر الانضمام لقائمة الانتظار.' : 'Could not join the waitlist.'));
      setWaitlistMessage(ar ? 'أُضيف طلب الانتظار. سنرسل لك إشعارًا عند توفر موعد مطابق.' : 'You joined the waitlist. We will notify you when a matching slot opens.');
    } catch (caught) { setWaitlistMessage(caught instanceof Error ? caught.message : (ar ? 'تعذر الانضمام لقائمة الانتظار.' : 'Could not join the waitlist.')); }
    finally { setWaitlistBusy(false); }
  }

  const timeZone = practice?.timeZone ?? 'Asia/Aden';
  const todayKey = dateKeyInZone(new Date(), timeZone);
  const days = useMemo(
    () => Array.from({ length: 14 }, (_, index) => addDaysToKey(todayKey, index)),
    [todayKey],
  );

  useEffect(() => {
    if (!dateKey && practice) setDateKey(dateKeyInZone(new Date(), practice.timeZone));
  }, [dateKey, practice]);

  useEffect(() => {
    if (step !== 2 || !practice || !service || !dateKey) return;
    const controller = new AbortController();
    setLoadingSlots(true);
    setSlots(null);
    setSlot(null);
    setError('');
    const params = new URLSearchParams({
      organizationId: practice.organizationId,
      branchId: practice.branchId,
      doctorProfileId: doctor.id,
      serviceId: service.id,
      date: dateKey,
    });
    fetch(`/api/v1/public/appointments/slots?${params}`, { signal: controller.signal, cache: 'no-store' })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تحميل الأوقات.' : 'Could not load times.'));
        setSlots(body.data);
        if (slot && !body.data.slots.some((item: { startAt: string }) => item.startAt === slot)) {
          setSlot(null);
        }
      })
      .catch((caught) => {
        if (caught instanceof DOMException && caught.name === 'AbortError') return;
        setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحميل الأوقات.' : 'Could not load times.');
      })
      .finally(() => setLoadingSlots(false));
    return () => controller.abort();
  }, [step, practice, service, dateKey, doctor, ar, slotsRefresh]); // eslint-disable-line react-hooks/exhaustive-deps

  const practiceEffectReady = useRef(false);
  useEffect(() => {
    if (!practiceEffectReady.current) {
      practiceEffectReady.current = true;
      return;
    }
    if (!practice) return;
    setServiceId(practice.services[0]?.id ?? '');
    setDateKey(dateKeyInZone(new Date(), practice.timeZone));
    setSlot(null);
    setSlots(null);
  }, [practiceKey]); // eslint-disable-line react-hooks/exhaustive-deps

  function chooseDoctor(next: BookingDoctor) {
    setDoctorId(next.id);
    setPracticeKey(next.practices[0]?.key ?? '');
    setStep(1);
  }

  function choosePractice(next: BookingPractice) {
    setPracticeKey(next.key);
    setServiceId(next.services[0]?.id ?? '');
    setDateKey(dateKeyInZone(new Date(), next.timeZone));
    setSlot(null);
    setStep(2);
  }

  async function submit() {
    if (!practice || !service || !slot) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/v1/appointments', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          organizationId: practice.organizationId,
          branchId: practice.branchId,
          doctorProfileId: doctor.id,
          serviceId: service.id,
          startAt: slot,
          type: service.type === 'TELEMEDICINE' ? 'TELEMEDICINE' : 'IN_PERSON',
          reason: reason.trim() || undefined,
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        const code = body?.error?.code;
        if (code === 'SLOT_CONFLICT' || code === 'SLOT_UNAVAILABLE') {
          setSlot(null);
          setSlots(null);
          setSlotsRefresh((value) => value + 1);
          setStep(2);
        }
        throw new Error(body?.error?.message || (ar ? 'تعذر تأكيد الحجز.' : 'Could not confirm the booking.'));
      }
      setCreated(body.data);
      setStep(4);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تأكيد الحجز.' : 'Could not confirm the booking.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!doctors.length) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900">
        {ar
          ? 'لا يوجد أطباء متاحون للحجز حاليًا. يتم عرض الأطباء بعد اعتماد المؤسسة وتوثيق الطبيب.'
          : 'No bookable doctors yet. Doctors appear after their organization is approved and their profile is verified.'}
      </div>
    );
  }

  if (created) {
    const createdPractice = practice;
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-emerald-200 bg-white p-6 text-center shadow-float sm:p-10">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-7 w-7" />
        </span>
        <h2 className="mt-4 text-xl font-extrabold text-navy-900">
          {ar ? 'تم تأكيد الموعد' : 'Appointment confirmed'}
        </h2>
        <p className="mt-1 text-xs leading-6 text-slate-500">
          {ar
            ? `أهلًا ${patientName}، تم حجز الموعد وإضافته إلى ملفك.`
            : `Hi ${patientName}, your appointment is booked and added to your file.`}
        </p>
        <div className="mt-5 grid gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-start text-[11px]">
          <div className="flex justify-between gap-3"><span className="text-slate-400">{ar ? 'الرقم المرجعي' : 'Reference'}</span><span className="font-bold text-navy-900">{created.reference}</span></div>
          <div className="flex justify-between gap-3"><span className="text-slate-400">{ar ? 'التاريخ' : 'Date'}</span><span className="font-semibold text-navy-800">{formatFullDay(created.startAt, locale, createdPractice?.timeZone ?? timeZone)}</span></div>
          <div className="flex justify-between gap-3"><span className="text-slate-400">{ar ? 'الوقت' : 'Time'}</span><span className="font-semibold text-navy-800">{formatClock(created.startAt, locale, createdPractice?.timeZone ?? timeZone)}</span></div>
          <div className="flex justify-between gap-3"><span className="text-slate-400">{ar ? 'الموقع' : 'Location'}</span><span className="font-semibold text-navy-800">{created.organization.name} · {created.branch.name}</span></div>
          <div className="flex justify-between gap-3"><span className="text-slate-400">{ar ? 'الطبيب' : 'Doctor'}</span><span className="font-semibold text-navy-800">{created.doctorProfile.user.name}</span></div>
          <div className="flex justify-between gap-3"><span className="text-slate-400">{ar ? 'الخدمة' : 'Service'}</span><span className="font-semibold text-navy-800">{created.service.name}</span></div>
        </div>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-slate-400">
          <CreditCard className="h-3.5 w-3.5" />
          {ar ? 'الدفع الإلكتروني غير مفعّل. الدفع يتم في الموقع ويُسجل يدويًا.' : 'Online payment is disabled. Payment happens on site and is recorded manually.'}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link href="/patient/appointments" className="inline-flex h-10 items-center gap-2 rounded-full bg-navy-900 px-5 text-xs font-bold text-white">
            <CalendarDays className="h-4 w-4" /> {ar ? 'مواعيدي' : 'My appointments'}
          </Link>
          <button type="button" onClick={() => { setCreated(null); setStep(0); setSlot(null); setReason(''); }} className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 px-5 text-xs font-bold text-navy-800">
            {ar ? 'حجز آخر' : 'Book another'}
          </button>
        </div>
      </div>
    );
  }

  const steps = [
    { ar: 'الطبيب', en: 'Doctor' },
    { ar: 'الموقع', en: 'Location' },
    { ar: 'الوقت', en: 'Time' },
    { ar: 'التأكيد', en: 'Confirm' },
  ];
  const Arrow = ar ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <ol className="grid grid-cols-4 gap-2">
          {steps.map((item, index) => {
            const active = step === index;
            const done = step > index;
            return (
              <li key={item.en}>
                <button
                  type="button"
                  disabled={index > step}
                  onClick={() => index < step && setStep(index)}
                  className={cn(
                    'flex w-full items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[10px] font-bold transition',
                    active ? 'bg-navy-900 text-white' : done ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-400',
                  )}
                >
                  <span className={cn('grid h-4 w-4 place-items-center rounded-full text-[8px]', active ? 'bg-white/15' : done ? 'bg-emerald-100' : 'bg-slate-200')}>
                    {done ? <Check className="h-2.5 w-2.5" /> : index + 1}
                  </span>
                  {ar ? item.ar : item.en}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">{error}</p> : null}

      {step === 0 ? (
        <section className="grid gap-3 md:grid-cols-2">
          {doctors.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => chooseDoctor(item)}
              className="group flex gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-start transition hover:border-blue-300 hover:shadow-md"
            >
              <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-blue-100 to-sand-100">
                {item.photo ? (
                  <Image src={item.photo} alt={item.name} fill sizes="80px" className="object-cover object-top" />
                ) : (
                  <span className="grid h-full w-full place-items-center text-blue-500"><Stethoscope className="h-7 w-7" /></span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-extrabold text-navy-900">{item.name}</span>
                <span className="mt-0.5 block text-[10px] font-semibold text-blue-600">{item.specialties.join(' · ')}</span>
                <span className="mt-1 block text-[10px] leading-5 text-slate-500">
                  {item.practices.map((practiceItem) => practiceItem.organizationName).filter((value, index, list) => list.indexOf(value) === index).join(' · ')}
                </span>
                <span className="mt-1 flex items-center gap-1 text-[9px] text-slate-400"><MapPin className="h-3 w-3" />{item.practices.length} {ar ? 'موقع عمل' : 'practice locations'}</span>
              </span>
              <Arrow className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-blue-500" />
            </button>
          ))}
          <p className="md:col-span-2 text-[9px] leading-5 text-slate-400">
            {ar
              ? 'الصور المعروضة توضيحية (صور مرخّصة لأشخاص غير مرتبطين بالعيادة). راجع صفحة الحقوق في الموقع.'
              : 'Portraits are illustrative licensed stock photos of models, not the actual clinician. See the site licensing notes.'}
          </p>
        </section>
      ) : null}

      {step === 1 ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-extrabold text-navy-900">{ar ? 'أين يعمل الطبيب؟' : 'Where does the doctor practise?'}</p>
              <p className="mt-0.5 text-[10px] text-slate-500">
                {ar ? 'كل موقع له جدول وخدمات وسعر مستقل. اختر الموقع الذي يناسبك.' : 'Each location has its own schedule, services, and price. Choose one.'}
              </p>
            </div>
            <button type="button" onClick={() => setStep(0)} className="text-[10px] font-bold text-blue-600">{ar ? 'تغيير الطبيب' : 'Change doctor'}</button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {doctor.practices.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => choosePractice(item)}
                className="group rounded-2xl border border-slate-200 bg-white p-4 text-start transition hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600"><Building2 className="h-5 w-5" /></span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-500">{TYPE_LABELS[item.organizationType]?.[locale] ?? item.organizationType}</span>
                </div>
                <p className="mt-3 text-sm font-extrabold text-navy-900">{item.organizationName}</p>
                <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-slate-600"><MapPin className="h-3.5 w-3.5 text-slate-400" />{item.branchName} · {item.branchCity || item.organizationCity || ''}</p>
                {item.branchAddress ? <p className="mt-1 text-[10px] leading-5 text-slate-400">{item.branchAddress}</p> : null}
                {item.availableDays.length ? (
                  <p className="mt-1.5 text-[9px] text-slate-400">
                    {ar ? 'أيام العمل: ' : 'Days: '}
                    {item.availableDays
                      .map((day) => ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'][day] ?? '')
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                ) : null}
                <p className="mt-2 text-[10px] text-slate-500">{item.services.length} {ar ? 'خدمات متاحة' : 'available services'}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-[10px] font-bold text-blue-600">{ar ? 'اختيار هذا الموقع' : 'Choose this location'} <Arrow className="h-3.5 w-3.5" /></span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {step === 2 && practice && service ? (
        <section className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-bold text-navy-900">{ar ? 'الخدمة' : 'Service'}</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {practice.services.map((item) => {
                  const active = item.id === service.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => { setServiceId(item.id); setSlot(null); }}
                      className={cn('rounded-xl border p-3 text-start transition', active ? 'border-blue-400 bg-blue-50/60 ring-2 ring-blue-100' : 'border-slate-200 hover:border-blue-200')}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-navy-900">{item.name}</span>
                        {item.type === 'TELEMEDICINE' ? <Video className="h-3.5 w-3.5 text-blue-500" /> : <Stethoscope className="h-3.5 w-3.5 text-slate-400" />}
                      </span>
                      <span className="mt-1 flex items-center gap-2 text-[9px] text-slate-500">
                        <Clock className="h-3 w-3" /> {item.durationMinutes} {ar ? 'دقيقة' : 'min'}
                        <span className="font-bold text-navy-700">{money(item.price, item.currency, locale)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-bold text-navy-900">{ar ? 'اليوم' : 'Day'}</p>
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                {days.map((key) => {
                  const active = key === dateKey;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setDateKey(key)}
                      className={cn('shrink-0 rounded-xl border px-3 py-2 text-center text-[10px] font-bold transition', active ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-200 text-slate-600 hover:border-blue-300')}
                    >
                      {formatDay(key, locale, timeZone)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-bold text-navy-900">{ar ? 'الأوقات المتاحة' : 'Available times'}</p>
              <p className="mt-0.5 text-[10px] text-slate-400">{ar ? `بتوقيت ${practice.branchCity || practice.organizationCity || 'المؤسسة'}` : `Times shown in the location's time zone`}</p>
              {loadingSlots ? (
                <div className="flex items-center justify-center gap-2 py-8 text-[11px] text-slate-400"><Loader2 className="h-4 w-4 animate-spin" />{ar ? 'جارٍ تحميل الأوقات…' : 'Loading times…'}</div>
              ) : slots && slots.slots.length ? (
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                  {slots.slots.map((item) => {
                    const active = item.startAt === slot;
                    return (
                      <button
                        key={item.startAt}
                        type="button"
                        onClick={() => setSlot(item.startAt)}
                        className={cn('rounded-lg border py-2 text-[10px] font-bold transition', active ? 'border-emerald-500 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-100' : 'border-slate-200 text-slate-600 hover:border-blue-300')}
                      >
                        {formatClock(item.startAt, locale, slots.timeZone)}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-[10px] text-slate-500">
                  {ar ? 'لا توجد أوقات متاحة في هذا اليوم. جرّب يومًا آخر أو موقعًا آخر.' : 'No open times on this day. Try another day or location.'}
                  {practice && doctor && dateKey ? <button type="button" disabled={waitlistBusy} onClick={joinWaitlist} className="mx-auto mt-3 flex min-h-10 items-center justify-center rounded-full border border-navy-900 px-4 text-[10px] font-bold text-navy-900 disabled:opacity-50">{waitlistBusy ? (ar ? 'جارٍ الإضافة…' : 'Joining…') : (ar ? 'انضم لقائمة الانتظار لهذا الموقع' : 'Join this location’s waitlist')}</button> : null}
                  {waitlistMessage ? <p role="status" className="mx-auto mt-2 max-w-md text-[9px] font-semibold text-emerald-700">{waitlistMessage}</p> : null}
                </div>
              )}
            </div>
          </div>

          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-4 lg:sticky lg:top-24">
            <p className="text-xs font-bold text-navy-900">{ar ? 'ملخص الاختيار' : 'Your selection'}</p>
            <div className="mt-3 space-y-2 text-[10px]">
              <p className="flex justify-between gap-2"><span className="text-slate-400">{ar ? 'الطبيب' : 'Doctor'}</span><span className="font-bold text-navy-900">{doctor.name}</span></p>
              <p className="flex justify-between gap-2"><span className="text-slate-400">{ar ? 'الموقع' : 'Location'}</span><span className="text-end font-bold text-navy-900">{practice.organizationName}<br /><span className="font-semibold text-slate-500">{practice.branchName}</span></span></p>
              <p className="flex justify-between gap-2"><span className="text-slate-400">{ar ? 'الخدمة' : 'Service'}</span><span className="text-end font-bold text-navy-900">{service.name}</span></p>
              <p className="flex justify-between gap-2"><span className="text-slate-400">{ar ? 'السعر' : 'Price'}</span><span className="font-bold text-navy-900">{money(service.price, service.currency, locale)}</span></p>
              <p className="flex justify-between gap-2"><span className="text-slate-400">{ar ? 'الوقت' : 'Time'}</span><span className="text-end font-bold text-navy-900">{slot ? `${formatDay(dateKey, locale, timeZone)} · ${formatClock(slot, locale, timeZone)}` : (ar ? 'لم يُحدد' : 'Not selected')}</span></p>
            </div>
            <button
              type="button"
              disabled={!slot}
              onClick={() => setStep(3)}
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-navy-900 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              {ar ? 'متابعة للتأكيد' : 'Continue to confirm'} <Arrow className="h-4 w-4" />
            </button>
            <p className="mt-2 flex items-center gap-1 text-[9px] text-slate-400"><ShieldCheck className="h-3 w-3 text-emerald-500" />{ar ? 'الحجز مرتبط بملفك الطبي.' : 'The booking is linked to your patient file.'}</p>
          </aside>
        </section>
      ) : null}

      {step === 3 && practice && service && slot ? (
        <section className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-bold text-navy-900">{ar ? 'تفاصيل الموعد' : 'Appointment details'}</p>
              <div className="mt-3 grid gap-2 text-[11px] sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-3"><p className="text-[9px] text-slate-400">{ar ? 'التاريخ' : 'Date'}</p><p className="mt-1 font-bold text-navy-900">{formatFullDay(slot, locale, timeZone)}</p></div>
                <div className="rounded-xl bg-slate-50 p-3"><p className="text-[9px] text-slate-400">{ar ? 'الوقت' : 'Time'}</p><p className="mt-1 font-bold text-navy-900">{formatClock(slot, locale, timeZone)}</p></div>
                <div className="rounded-xl bg-slate-50 p-3"><p className="text-[9px] text-slate-400">{ar ? 'الطبيب' : 'Doctor'}</p><p className="mt-1 font-bold text-navy-900">{doctor.name}</p></div>
                <div className="rounded-xl bg-slate-50 p-3"><p className="text-[9px] text-slate-400">{ar ? 'الموقع' : 'Location'}</p><p className="mt-1 font-bold text-navy-900">{practice.organizationName} · {practice.branchName}</p></div>
              </div>
              <label className="mt-4 block text-[10px] font-bold text-navy-900">
                {ar ? 'سبب الزيارة (اختياري)' : 'Reason for visit (optional)'}
                <textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  maxLength={1000}
                  rows={4}
                  placeholder={ar ? 'مثال: متابعة ضغط الدم…' : 'Example: blood pressure follow-up…'}
                  className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] font-normal outline-none focus:border-blue-400 focus:bg-white"
                />
              </label>
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2.5 text-[10px] leading-5 text-blue-900">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <p>{ar ? 'سيتم إنشاء ملف لك في هذا الموقع تلقائيًا إذا كانت هذه أول زيارة. الدفع الإلكتروني غير مفعّل، ويمكنك الدفع في الموقع.' : 'A patient file is created automatically at this location if this is your first visit. Online payment is disabled; pay on site.'}</p>
            </div>
          </div>
          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-4 lg:sticky lg:top-24">
            <p className="text-xs font-bold text-navy-900">{ar ? 'تأكيد الحجز' : 'Confirm booking'}</p>
            <div className="mt-3 space-y-2 text-[10px]">
              <p className="flex justify-between gap-2"><span className="text-slate-400">{ar ? 'المريض' : 'Patient'}</span><span className="font-bold text-navy-900">{patientName}</span></p>
              <p className="flex justify-between gap-2"><span className="text-slate-400">{ar ? 'الخدمة' : 'Service'}</span><span className="text-end font-bold text-navy-900">{service.name}</span></p>
              <p className="flex justify-between gap-2"><span className="text-slate-400">{ar ? 'المدة' : 'Duration'}</span><span className="font-bold text-navy-900">{service.durationMinutes} {ar ? 'دقيقة' : 'min'}</span></p>
              <p className="flex justify-between gap-2"><span className="text-slate-400">{ar ? 'الإجمالي' : 'Total'}</span><span className="font-extrabold text-navy-900">{money(service.price, service.currency, locale)}</span></p>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={submit}
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-emerald-600 text-xs font-bold text-white disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {ar ? 'تأكيد الموعد' : 'Confirm appointment'}
            </button>
            <button type="button" onClick={() => setStep(2)} className="mt-2 inline-flex h-9 w-full items-center justify-center rounded-full border border-slate-200 text-[10px] font-bold text-slate-500">
              {ar ? 'رجوع للوقت' : 'Back to time'}
            </button>
          </aside>
        </section>
      ) : null}
    </div>
  );
}
