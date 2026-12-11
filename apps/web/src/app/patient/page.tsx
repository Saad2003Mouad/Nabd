import Link from 'next/link';
import {
  CalendarDays, FileHeart, ShieldCheck, MessagesSquare, ArrowLeft, ArrowRight, Clock,
  MapPin, Video, Pill, FlaskConical, AlertTriangle, Bell, ChevronLeft, ChevronRight, Stethoscope,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import {
  patientProfile, patientAppointments, patientRecords, patientConsents, patientNotifications,
  patientQuickActions, demoDoctors,
} from '@/lib/demo-data';
import { formatDate, formatTime, formatDateTime } from '@/lib/format';
import {
  localizeDoctor,
  localizePatientAppointment,
  localizePatientConsent,
  localizePatientNotification,
  localizePatientProfile,
  localizePatientRecord,
  localizeQuickAction,
} from '@/lib/demo-i18n';
import { DoctorPhoto } from '@/components/site/doctor-photo';

const quickIcons = { calendar: CalendarDays, search: Stethoscope, file: FileHeart, shield: ShieldCheck } as const;
const recordIcons = { encounter: Stethoscope, lab: FlaskConical, prescription: Pill, imaging: FileHeart } as const;

export default async function PatientDashboard() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;
  const next = patientAppointments.filter((item) => item.status !== 'COMPLETED')[0];
  const nextDoctor = next ? demoDoctors.find((doctor) => doctor.name === next.doctor) : undefined;
  const nextView = next ? localizePatientAppointment(next, locale) : undefined;
  const nextDoctorView = nextDoctor ? localizeDoctor(nextDoctor, locale) : undefined;
  const profile = localizePatientProfile(locale);
  const name = (locale === 'ar' ? patientProfile.name : patientProfile.nameEn).split(' ')[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold text-slate-400">{formatDate(new Date(), locale, { weekday: 'long' })}</p>
          <h1 className="mt-1 text-2xl font-extrabold text-navy-900">
            {locale === 'ar' ? `أهلًا، ${name} 👋` : `Welcome, ${name} 👋`}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'هذا ملخص صحتك اليوم — كل شيء في مكان واحد.' : 'Here is your health summary for today — all in one place.'}
          </p>
        </div>
        <Link href="/patient/book" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white transition hover:bg-navy-900">
          <CalendarDays className="h-4 w-4" /> {locale === 'ar' ? 'حجز موعد جديد' : 'New appointment'}
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        {/* Next appointment */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-800 to-navy-900 p-5 text-white shadow-lg shadow-navy-900/10">
          <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-blue-500/20 blur-3xl" aria-hidden />
          <div className="relative flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[9px] font-bold text-blue-100">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              {locale === 'ar' ? 'موعدك القادم' : 'Your next appointment'}
            </span>
            <span className="text-[10px] text-blue-200">{next?.date ? formatDate(next.date, locale) : ''}</span>
          </div>

          <div className="relative mt-4 flex flex-wrap items-center gap-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-xl font-extrabold ring-1 ring-white/15">
              {nextDoctor ? (
                <DoctorPhoto doctor={nextDoctor} locale={locale} className="h-14 w-14 rounded-2xl" sizes="56px" />
              ) : (
                next?.doctor.replace('د. ', '').charAt(0)
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-lg font-bold">{nextDoctorView?.name ?? nextView?.doctor}</p>
              <p className="text-[11px] text-blue-200">{nextDoctorView?.specialty ?? nextView?.specialty} · {nextDoctorView?.organization ?? nextView?.organization}</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2 text-center">
              <p className="text-sm font-extrabold">{next?.date ? formatTime(next.date, locale) : '—'}</p>
              <p className="text-[9px] text-blue-200">{next?.type === 'IN_PERSON' ? (locale === 'ar' ? 'حضوري' : 'In person') : (locale === 'ar' ? 'عن بُعد' : 'Video')}</p>
            </div>
          </div>

          <div className="relative mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] text-blue-100/80">
            <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {nextDoctorView?.branch ?? nextView?.branch}</span>
            <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> {locale === 'ar' ? '30 دقيقة' : '30 minutes'}</span>
            <span className="flex items-center gap-1.5"><Video className="h-3.5 w-3.5" /> {locale === 'ar' ? 'جاهز للرابط' : 'Link ready'}</span>
          </div>

          <div className="relative mt-5 flex flex-wrap gap-2">
            <Link href="/patient/appointments" className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3.5 text-[11px] font-bold text-navy-900 transition hover:bg-blue-50">
              {locale === 'ar' ? 'تفاصيل الموعد' : 'Appointment details'} <Arrow className="h-3.5 w-3.5" />
            </Link>
            <button type="button" className="inline-flex h-9 items-center rounded-xl border border-white/20 px-3.5 text-[11px] font-bold text-white transition hover:bg-white/10">
              {locale === 'ar' ? 'إعادة جدولة' : 'Reschedule'}
            </button>
          </div>
        </div>

        {/* Health summary */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'ملخصك الصحي' : 'Health summary'}</h2>
            <Link href="/patient/records" className="text-[10px] font-bold text-blue-600 hover:underline">{locale === 'ar' ? 'السجل' : 'Record'}</Link>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[
              { label: locale === 'ar' ? 'فصيلة الدم' : 'Blood type', value: patientProfile.bloodType, tone: 'text-navy-900' },
              { label: locale === 'ar' ? 'العمر' : 'Age', value: `${patientProfile.age}`, tone: 'text-navy-900' },
              { label: locale === 'ar' ? 'الحساسية' : 'Allergies', value: profile.allergies[0], tone: 'text-red-600' },
              { label: locale === 'ar' ? 'حالة مزمنة' : 'Condition', value: profile.conditions[0], tone: 'text-amber-600' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-slate-50 p-3">
                <p className="text-[9px] text-slate-400">{item.label}</p>
                <p className={`mt-0.5 truncate text-[11px] font-bold ${item.tone}`}>{item.value}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-100 bg-red-50/70 p-3">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
            <p className="text-[10px] leading-5 text-red-700">
              {locale === 'ar' ? 'حساسية البنسلين مسجلة — أخبر طبيبك قبل أي وصفة.' : 'Penicillin allergy on file — tell your doctor before any prescription.'}
            </p>
          </div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {patientQuickActions.map((action) => {
          const Icon = quickIcons[action.icon as keyof typeof quickIcons] ?? CalendarDays;
          const label = localizeQuickAction(action, locale).label;
          return (
            <Link key={action.href} href={action.href} className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition group-hover:bg-navy-800 group-hover:text-white">
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span className="text-[11px] font-bold text-navy-900">{label}</span>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Upcoming */}
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'المواعيد القادمة' : 'Upcoming appointments'}</h2>
            <Link href="/patient/appointments" className="text-[10px] font-bold text-blue-600 hover:underline">{locale === 'ar' ? 'عرض الكل' : 'View all'}</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {patientAppointments.filter((item) => item.status !== 'COMPLETED').map((appointment) => {
              const view = localizePatientAppointment(appointment, locale);
              return (
              <div key={appointment.id} className="flex items-center gap-3 px-5 py-3.5">
                <div className="flex h-12 w-12 flex-col items-center justify-center rounded-xl bg-blue-50 text-navy-800">
                  <span className="text-[8px] font-semibold">{appointment.date.toLocaleDateString(locale === 'ar' ? 'ar-YE' : 'en-US', { month: 'short' })}</span>
                  <span className="text-sm font-extrabold">{appointment.date.getDate()}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-navy-900">{view.doctor}</p>
                  <p className="truncate text-[10px] text-slate-400">{view.reason} · {formatTime(appointment.date, locale)}</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${appointment.status === 'CONFIRMED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                  {appointment.status === 'CONFIRMED' ? (locale === 'ar' ? 'مؤكد' : 'Confirmed') : (locale === 'ar' ? 'بانتظار' : 'Pending')}
                </span>
                <Link href="/patient/appointments" className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:text-navy-800 ${locale === 'ar' ? '' : 'rotate-180'}`}>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Link>
              </div>
              );
            })}
            <div className="px-5 py-3">
              <Link href="/patient/book" className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 py-2.5 text-[10px] font-bold text-slate-500 transition hover:border-blue-300 hover:text-navy-800">
                <CalendarDays className="h-3.5 w-3.5" /> {locale === 'ar' ? 'حجز موعد جديد' : 'Book a new appointment'}
              </Link>
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><Bell className="h-3.5 w-3.5 text-blue-500" /> {locale === 'ar' ? 'التنبيهات' : 'Notifications'}</h2>
            <span className="rounded-full bg-red-50 px-2 py-0.5 text-[9px] font-bold text-red-600">2 {locale === 'ar' ? 'جديد' : 'new'}</span>
          </div>
          <div className="divide-y divide-slate-100">
            {patientNotifications.map((notification) => {
              const view = localizePatientNotification(notification, locale);
              return (
              <div key={notification.id} className="flex items-start gap-2.5 px-5 py-3">
                <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${notification.unread ? 'bg-blue-500' : 'bg-slate-200'}`} />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-navy-900">{view.title}</p>
                  <p className="mt-0.5 text-[10px] leading-5 text-slate-500">{view.body}</p>
                  <p className="mt-1 text-[9px] text-slate-400">{view.time}</p>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Recent records */}
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'أحدث السجلات' : 'Recent records'}</h2>
            <Link href="/patient/records" className="text-[10px] font-bold text-blue-600 hover:underline">{locale === 'ar' ? 'ملفي الصحي' : 'Health record'}</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {patientRecords.slice(0, 3).map((record) => {
              const view = localizePatientRecord(record, locale);
              const Icon = recordIcons[record.type as keyof typeof recordIcons] ?? FileHeart;
              return (
                <div key={record.id} className="flex items-start gap-3 px-5 py-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-500"><Icon className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[11px] font-bold text-navy-900">{view.diagnosis}</p>
                      <span className="shrink-0 text-[9px] text-slate-400">{formatDate(record.date, locale, { day: '2-digit', month: 'short' })}</span>
                    </div>
                    <p className="mt-0.5 truncate text-[10px] text-slate-500">{view.organization} · {view.doctor}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Consent summary */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> {locale === 'ar' ? 'الخصوصية' : 'Privacy'}</h2>
            <Link href="/patient/consent" className="text-[10px] font-bold text-blue-600 hover:underline">{locale === 'ar' ? 'إدارة' : 'Manage'}</Link>
          </div>
          <div className="mt-3 space-y-2">
            {patientConsents.filter((consent) => consent.status === 'ACTIVE').map((consent) => {
              const view = localizePatientConsent(consent, locale);
              return (
                <div key={consent.id} className="rounded-xl bg-slate-50 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold text-navy-900">{view.organization}</p>
                    <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[8px] font-bold text-emerald-700">{locale === 'ar' ? 'نشطة' : 'Active'}</span>
                  </div>
                  <p className="mt-1 text-[9px] text-slate-500">{view.scope} · {locale === 'ar' ? 'تنتهي' : 'Expires'} {formatDate(consent.expiresAt, locale, { day: '2-digit', month: 'short' })}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50/60 px-3 py-2">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
            <p className="text-[9px] leading-4 text-blue-800">{locale === 'ar' ? 'كل وصول لسجلك مسجّل في سجل تدقيق.' : 'Every access to your record is audited.'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
