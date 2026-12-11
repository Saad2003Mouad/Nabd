import Link from 'next/link';
import { CalendarDays, Clock, MapPin, Video, CheckCircle2, XCircle, AlertCircle, Plus } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { patientAppointments } from '@/lib/demo-data';
import { localizePatientAppointment } from '@/lib/demo-i18n';
import { formatDate, formatTime } from '@/lib/format';

export default async function PatientAppointmentsPage() {
  const locale = await getLocale();
  const upcoming = patientAppointments.filter((item) => item.status !== 'COMPLETED');
  const past = patientAppointments.filter((item) => item.status === 'COMPLETED');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'مواعيدي' : 'My appointments'}</h1>
          <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? 'كل مواعيدك القادمة والسابقة، مع إمكانية إعادة الجدولة أو الإلغاء.' : 'All your upcoming and past appointments, with rescheduling and cancellation.'}</p>
        </div>
        <Link href="/patient/book" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white">
          <Plus className="h-4 w-4" /> {locale === 'ar' ? 'موعد جديد' : 'New appointment'}
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: locale === 'ar' ? 'قادمة' : 'Upcoming', value: upcoming.length, icon: CalendarDays, tone: 'text-blue-600 bg-blue-50' },
          { label: locale === 'ar' ? 'مكتملة' : 'Completed', value: past.length, icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50' },
          { label: locale === 'ar' ? 'ملغاة' : 'Cancelled', value: 1, icon: XCircle, tone: 'text-red-500 bg-red-50' },
        ].map((item) => (
          <div key={item.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.tone}`}><item.icon className="h-5 w-5" /></span>
            <div>
              <p className="text-lg font-extrabold text-navy-900">{item.value}</p>
              <p className="text-[10px] text-slate-400">{item.label}</p>
            </div>
          </div>
        ))}
      </div>

      <section>
        <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'المواعيد القادمة' : 'Upcoming'}</h2>
        <div className="mt-3 grid gap-3">
          {upcoming.map((appointment) => {
            const view = localizePatientAppointment(appointment, locale);
            return (
            <article key={appointment.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start gap-4">
                <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-navy-800 text-white">
                  <span className="text-[9px] font-semibold text-blue-200">{formatDate(appointment.date, locale, { month: 'short' })}</span>
                  <span className="text-xl font-extrabold">{appointment.date.getDate()}</span>
                  <span className="text-[8px] text-blue-200">{formatDate(appointment.date, locale, { weekday: 'short' })}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-navy-900">{view.doctor}</h3>
                    <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${appointment.status === 'CONFIRMED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {appointment.status === 'CONFIRMED' ? (locale === 'ar' ? 'مؤكد' : 'Confirmed') : (locale === 'ar' ? 'بانتظار التأكيد' : 'Pending confirmation')}
                    </span>
                    <span className="rounded-full bg-slate-50 px-2 py-0.5 text-[9px] font-semibold text-slate-500">
                      {appointment.type === 'IN_PERSON' ? (locale === 'ar' ? 'حضوري' : 'In person') : (locale === 'ar' ? 'عن بُعد' : 'Video')}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] font-semibold text-blue-600">{view.specialty} · {view.organization}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
                    <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-blue-500" /> {formatTime(appointment.date, locale)}</span>
                    <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-blue-500" /> {view.branch}</span>
                    <span className="flex items-center gap-1"><AlertCircle className="h-3.5 w-3.5 text-blue-500" /> {view.reason}</span>
                  </div>
                </div>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                  <button type="button" className="inline-flex h-9 flex-1 items-center justify-center rounded-xl border border-slate-200 px-3 text-[11px] font-bold text-navy-800 hover:bg-slate-50 sm:flex-none">
                    {locale === 'ar' ? 'إعادة جدولة' : 'Reschedule'}
                  </button>
                  <button type="button" className="inline-flex h-9 flex-1 items-center justify-center rounded-xl border border-red-100 bg-red-50 px-3 text-[11px] font-bold text-red-600 hover:bg-red-100 sm:flex-none">
                    {locale === 'ar' ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              </div>
              <div className="mt-3 flex items-start gap-2 rounded-xl bg-blue-50/60 px-3 py-2 text-[10px] text-blue-800">
                <Video className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {locale === 'ar' ? 'سيصلك رابط الزيارة قبل الموعد بـ 30 دقيقة عبر التطبيق والرسائل.' : 'Your visit link arrives 30 minutes before the appointment via app and messages.'}
              </div>
            </article>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'المواعيد السابقة' : 'Past appointments'}</h2>
        <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-start text-[11px]">
            <thead className="bg-slate-50 text-[9px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'التاريخ' : 'Date'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الطبيب' : 'Doctor'}</th>
                <th className="hidden px-4 py-2.5 text-start font-semibold sm:table-cell">{locale === 'ar' ? 'المؤسسة' : 'Organization'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="px-4 py-2.5 text-start font-semibold">{locale === 'ar' ? 'السجل' : 'Record'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {past.map((appointment) => {
                const view = localizePatientAppointment(appointment, locale);
                return (
                <tr key={appointment.id}>
                  <td className="px-4 py-3 text-slate-500">{formatDate(appointment.date, locale, { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                  <td className="px-4 py-3 font-semibold text-navy-900">{view.doctor}</td>
                  <td className="hidden px-4 py-3 text-slate-500 sm:table-cell">{view.organization}</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-500">{locale === 'ar' ? 'مكتمل' : 'Completed'}</span></td>
                  <td className="px-4 py-3"><Link href="/patient/records" className="font-bold text-blue-600 hover:underline">{locale === 'ar' ? 'عرض' : 'View'}</Link></td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
