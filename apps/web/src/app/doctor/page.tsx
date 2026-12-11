import Link from 'next/link';
import {
  Users, Clock, CalendarDays, FlaskConical, ScanLine, Stethoscope, ArrowLeft, ArrowRight,
  CheckCircle2, PlayCircle, PauseCircle, AlertTriangle, FileText, TrendingUp, ListOrdered,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { doctorToday, doctorStats, doctorPatientChart } from '@/lib/demo-data';
import { formatTime, addDays } from '@/lib/format';

export default async function DoctorDashboard() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;
  const current = doctorToday.find((item) => item.status === 'IN_PROGRESS');
  const waiting = doctorToday.filter((item) => item.status === 'WAITING');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold text-slate-400">{new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</p>
          <h1 className="mt-1 text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'صباح الخير، د. سارة' : 'Good morning, Dr. Sara'}</h1>
          <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? `${doctorStats.todayCount} موعدًا اليوم · ${doctorStats.waiting} في الانتظار` : `${doctorStats.todayCount} appointments today · ${doctorStats.waiting} waiting`}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/doctor/queue" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white">
            <ListOrdered className="h-4 w-4" /> {locale === 'ar' ? 'فتح الطابور' : 'Open queue'}
          </Link>
          <Link href="/doctor/availability" className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy-800">
            {locale === 'ar' ? 'تعديل الأوقات' : 'Edit hours'}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'مواعيد اليوم' : 'Today', value: doctorStats.todayCount, icon: CalendarDays, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'مكتملة' : 'Completed', value: doctorStats.completed, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'في الانتظار' : 'Waiting', value: doctorStats.waiting, icon: Clock, tone: 'bg-amber-50 text-amber-600' },
          { label: locale === 'ar' ? 'متوسط الزيارة' : 'Avg. visit', value: `${doctorStats.avgVisit} د`, icon: TrendingUp, tone: 'bg-slate-100 text-slate-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-5 w-5" /></span>
            <div>
              <p className="text-xl font-extrabold text-navy-900">{stat.value}</p>
              <p className="text-[10px] text-slate-400">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        {/* Current visit */}
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'الزيارة الحالية' : 'Current visit'}</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-[9px] font-bold text-blue-700">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-blue-500" /> {locale === 'ar' ? 'قيد الفحص' : 'In progress'}
            </span>
          </div>
          {current && (
            <div className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-lg font-extrabold text-navy-800">{current.patient.charAt(0)}</span>
                  <div>
                    <p className="text-base font-bold text-navy-900">{current.patient}</p>
                    <p className="text-[11px] text-slate-400">{current.fileNumber} · {current.reason}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-red-50 px-2 py-0.5 text-[8px] font-bold text-red-600">{locale === 'ar' ? 'حساسية: بنسلين' : 'Allergy: penicillin'}</span>
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[8px] font-bold text-amber-700">{locale === 'ar' ? 'ضغط الدم' : 'Hypertension'}</span>
                    </div>
                  </div>
                </div>
                <span className="rounded-xl bg-slate-50 px-3 py-2 text-center">
                  <p className="text-[9px] text-slate-400">{locale === 'ar' ? 'بدأت' : 'Started'}</p>
                  <p className="text-xs font-bold text-navy-900">10:00 ص</p>
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {doctorPatientChart.vitals.map((vital) => (
                  <div key={vital.label} className="rounded-xl bg-slate-50 p-2.5 text-center">
                    <p className="text-[8px] text-slate-400">{vital.label}</p>
                    <p className="mt-0.5 text-sm font-extrabold text-navy-900">{vital.value}</p>
                    <p className="text-[8px] text-slate-400">{vital.unit}</p>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/doctor/patients/amal" className="inline-flex h-9 items-center gap-2 rounded-xl bg-navy-800 px-4 text-[11px] font-bold text-white hover:bg-navy-900">
                  <FileText className="h-3.5 w-3.5" /> {locale === 'ar' ? 'فتح الملف الطبي' : 'Open chart'}
                </Link>
                <button type="button" className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 px-4 text-[11px] font-bold text-navy-800 hover:bg-slate-50">
                  <PauseCircle className="h-3.5 w-3.5" /> {locale === 'ar' ? 'إنهاء الزيارة' : 'End visit'}
                </button>
                <button type="button" className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 px-4 text-[11px] font-bold text-navy-800 hover:bg-slate-50">
                  <PlayCircle className="h-3.5 w-3.5" /> {locale === 'ar' ? 'التالي' : 'Next patient'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Queue mini */}
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'الطابور' : 'Queue'}</h2>
            <Link href="/doctor/queue" className="text-[10px] font-bold text-blue-600">{locale === 'ar' ? 'الكل' : 'All'}</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {doctorToday.slice(3, 6).map((item, index) => (
              <div key={item.id} className="flex items-center gap-2.5 px-4 py-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-50 text-[10px] font-extrabold text-slate-500">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-bold text-navy-900">{item.patient}</p>
                  <p className="truncate text-[9px] text-slate-400">{item.reason}</p>
                </div>
                <span className="text-[10px] font-bold text-slate-500">{item.time}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-slate-100 p-3">
            <div className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2">
              <span className="text-[9px] font-bold text-amber-800">{locale === 'ar' ? 'متوسط الانتظار' : 'Avg. wait'}</span>
              <span className="text-xs font-extrabold text-amber-900">14 {locale === 'ar' ? 'دقيقة' : 'min'}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'جدول اليوم' : 'Today’s schedule'}</h2>
            <Link href="/doctor/schedule" className="text-[10px] font-bold text-blue-600">{locale === 'ar' ? 'الجدول الكامل' : 'Full schedule'}</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {doctorToday.map((item) => (
              <div key={item.id} className="flex items-center gap-3 px-5 py-2.5">
                <span className="w-12 shrink-0 text-[10px] font-bold text-slate-500">{item.time}</span>
                <span className={`h-2 w-2 shrink-0 rounded-full ${item.status === 'DONE' ? 'bg-emerald-400' : item.status === 'IN_PROGRESS' ? 'bg-blue-500' : item.status === 'WAITING' ? 'bg-amber-400' : 'bg-slate-300'}`} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-bold text-navy-900">{item.patient}</p>
                  <p className="truncate text-[9px] text-slate-400">{item.reason} · {item.type}</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[8px] font-bold ${
                  item.status === 'DONE' ? 'bg-emerald-50 text-emerald-700' :
                  item.status === 'IN_PROGRESS' ? 'bg-blue-50 text-blue-700' :
                  item.status === 'WAITING' ? 'bg-amber-50 text-amber-700' : 'bg-slate-50 text-slate-400'
                }`}>
                  {item.status === 'DONE' ? (locale === 'ar' ? 'مكتمل' : 'Done') : item.status === 'IN_PROGRESS' ? (locale === 'ar' ? 'جارٍ' : 'Now') : item.status === 'WAITING' ? (locale === 'ar' ? 'بانتظار' : 'Waiting') : (locale === 'ar' ? 'قادم' : 'Upcoming')}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'مهامك' : 'Your tasks'}</h2>
            <div className="mt-3 grid gap-2">
              {[
                { label: locale === 'ar' ? 'نتائج مختبر معلقة' : 'Pending lab results', value: doctorStats.pendingLabs, href: '/doctor/encounters', icon: FlaskConical, tone: 'text-blue-600 bg-blue-50' },
                { label: locale === 'ar' ? 'تقارير أشعة' : 'Imaging reports', value: doctorStats.pendingImaging, href: '/doctor/encounters', icon: ScanLine, tone: 'text-slate-600 bg-slate-100' },
                { label: locale === 'ar' ? 'ملاحظات غير مكتملة' : 'Draft notes', value: 3, href: '/doctor/encounters', icon: FileText, tone: 'text-amber-600 bg-amber-50' },
              ].map((task) => (
                <Link key={task.label} href={task.href} className="flex items-center gap-2.5 rounded-xl border border-slate-100 p-2.5 hover:bg-slate-50">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${task.tone}`}><task.icon className="h-4 w-4" /></span>
                  <span className="flex-1 text-[10px] font-semibold text-navy-900">{task.label}</span>
                  <span className="text-sm font-extrabold text-navy-900">{task.value}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'مرضى الأسبوع' : 'This week'}</h2>
            <p className="mt-2 text-2xl font-extrabold text-navy-900">{doctorStats.weekPatients}</p>
            <p className="text-[9px] text-slate-400">{locale === 'ar' ? 'مريضًا فريدًا عبر 3 مؤسسات' : 'unique patients across 3 organizations'}</p>
            <div className="mt-3 flex h-12 items-end gap-1">
              {[40, 65, 55, 80, 70, 95, 60].map((height, index) => (
                <div key={index} className={`flex-1 rounded-t ${index === 5 ? 'bg-navy-800' : 'bg-blue-200'}`} style={{ height: `${height}%` }} />
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[7px] text-slate-400">
              {['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'].map((day) => <span key={day}>{day}</span>)}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-2xl border border-blue-200 bg-blue-50/60 p-4">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
        <p className="text-[10px] leading-5 text-blue-800">
          {locale === 'ar'
            ? 'تنبيه خصوصية: لا تفتح سجلات المرضى خارج أوقات العمل أو لأغراض غير علاجية. كل وصول يُسجَّل ويُراجع من مسؤول الامتثال.'
            : 'Privacy reminder: do not open patient records outside working hours or for non-clinical purposes. Every access is logged and reviewed by compliance.'}
        </p>
      </div>
    </div>
  );
}
