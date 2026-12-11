import Link from 'next/link';
import { CalendarDays, ChevronLeft, ChevronRight, MapPin, Video, Clock, AlertTriangle, Plus, Layers } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { addDays, dayName, formatDate } from '@/lib/format';

const appointments = [
  { day: 0, start: 9, duration: 1, patient: 'أمل الحميري', reason: 'متابعة ضغط', org: 'نبض', tone: 'bg-blue-100 text-blue-800 border-blue-200' },
  { day: 0, start: 9.5, duration: 0.5, patient: 'محمد الصلاحي', reason: 'فحص شامل', org: 'نبض', tone: 'bg-blue-100 text-blue-800 border-blue-200' },
  { day: 0, start: 10, duration: 1, patient: 'هدى العزي', reason: 'صداع', org: 'نبض', tone: 'bg-navy-800 text-white border-navy-800' },
  { day: 0, start: 11, duration: 0.5, patient: 'ريم القاضي', reason: 'عن بُعد', org: 'نبض', tone: 'bg-amber-100 text-amber-800 border-amber-200' },
  { day: 1, start: 8.5, duration: 1, patient: 'خالد الشرعبي', reason: 'سكري', org: 'راحة', tone: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { day: 1, start: 10, duration: 0.5, patient: 'نجاة المقطري', reason: 'متابعة', org: 'راحة', tone: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { day: 2, start: 9, duration: 0.5, patient: 'عبدالله المطري', reason: 'تحاليل', org: 'نبض', tone: 'bg-blue-100 text-blue-800 border-blue-200' },
  { day: 2, start: 11, duration: 1, patient: 'سماح الحكيمي', reason: 'استشارة', org: 'السلام', tone: 'bg-red-100 text-red-800 border-red-200' },
  { day: 3, start: 8.5, duration: 0.5, patient: 'يوسف الشامي', reason: 'طفل', org: 'نبض', tone: 'bg-blue-100 text-blue-800 border-blue-200' },
  { day: 3, start: 10.5, duration: 1, patient: 'أمل الحميري', reason: 'متابعة', org: 'راحة', tone: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { day: 4, start: 9, duration: 1, patient: 'فاطمة العزي', reason: 'فحص', org: 'نبض', tone: 'bg-blue-100 text-blue-800 border-blue-200' },
  { day: 4, start: 12, duration: 0.5, patient: 'طارق الشرعبي', reason: 'عن بُعد', org: 'نبض', tone: 'bg-amber-100 text-amber-800 border-amber-200' },
];

const hours = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];

export default async function DoctorSchedulePage() {
  const locale = await getLocale();
  const weekStart = new Date();
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الجدول العالمي' : 'Global schedule'}</h1>
          <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? 'كل مواعيدك عبر المؤسسات في تقويم واحد — مع منع التعارض.' : 'All your appointments across organizations in one conflict-free calendar.'}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500"><ChevronRight className={locale === 'en' ? 'rotate-180 h-4 w-4' : 'h-4 w-4'} /></button>
          <span className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold text-navy-900">
            {formatDate(days[0], locale, { day: '2-digit', month: 'short' })} — {formatDate(days[6], locale, { day: '2-digit', month: 'short', year: 'numeric' })}
          </span>
          <button type="button" className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500"><ChevronLeft className={locale === 'en' ? 'rotate-180 h-4 w-4' : 'h-4 w-4'} /></button>
          <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy-800 px-3 text-[10px] font-bold text-white"><Plus className="h-3.5 w-3.5" /> {locale === 'ar' ? 'موعد يدوي' : 'Manual booking'}</button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'مواعيد الأسبوع' : 'This week', value: '38', tone: 'text-navy-900' },
          { label: locale === 'ar' ? 'ساعات سريرية' : 'Clinical hours', value: '26', tone: 'text-navy-900' },
          { label: locale === 'ar' ? 'مؤسسات' : 'Organizations', value: '3', tone: 'text-blue-600' },
          { label: locale === 'ar' ? 'تعارضات' : 'Conflicts', value: '0', tone: 'text-emerald-600' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className={`text-xl font-extrabold ${stat.tone}`}>{stat.value}</p>
            <p className="text-[9px] text-slate-400">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-slate-100 bg-slate-50/60">
              <div className="px-2 py-2.5 text-[9px] font-bold text-slate-400">{locale === 'ar' ? 'الوقت' : 'Time'}</div>
              {days.map((day, index) => (
                <div key={index} className={`px-2 py-2 text-center ${index === 0 ? 'bg-blue-50' : ''}`}>
                  <p className="text-[9px] text-slate-400">{dayName(day, locale).slice(0, 8)}</p>
                  <p className={`mt-0.5 text-xs font-extrabold ${index === 0 ? 'text-blue-700' : 'text-navy-900'}`}>{day.getDate()}</p>
                </div>
              ))}
            </div>

            <div className="relative grid grid-cols-[56px_repeat(7,1fr)]">
              <div>
                {hours.map((hour) => (
                  <div key={hour} className="h-12 border-b border-slate-50 px-2 pt-1 text-[8px] text-slate-400">{hour}:00</div>
                ))}
              </div>
              {days.map((_, dayIndex) => (
                <div key={dayIndex} className={`relative border-s border-slate-50 ${dayIndex === 0 ? 'bg-blue-50/30' : ''}`}>
                  {hours.map((hour) => (
                    <div key={hour} className="h-12 border-b border-slate-50" />
                  ))}
                  {appointments.filter((appointment) => appointment.day === dayIndex).map((appointment, index) => (
                    <div
                      key={`${appointment.day}-${index}`}
                      className={`absolute inset-x-1 rounded-lg border px-1.5 py-1 text-[8px] font-semibold ${appointment.tone}`}
                      style={{ top: `${((appointment.start - 8) / 1) * 48}px`, height: `${appointment.duration * 48 - 3}px` }}
                    >
                      <p className="truncate font-bold">{appointment.patient}</p>
                      {appointment.duration >= 1 && <p className="truncate opacity-80">{appointment.reason} · {appointment.org}</p>}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="flex items-center gap-2 text-xs font-bold text-navy-900"><Layers className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'المؤسسات' : 'Organizations'}</h2>
            <div className="mt-2.5 grid gap-1.5">
              {[
                { name: 'مركز نبض الطبي', color: 'bg-blue-400', count: 12, active: true },
                { name: 'مستشفى راحة', color: 'bg-emerald-400', count: 8, active: true },
                { name: 'عيادة السلام', color: 'bg-red-400', count: 4, active: true },
              ].map((org) => (
                <label key={org.name} className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[10px]">
                  <input type="checkbox" defaultChecked={org.active} className="h-3 w-3 rounded" />
                  <span className={`h-2 w-2 rounded-full ${org.color}`} />
                  <span className="flex-1 font-semibold text-navy-900">{org.name}</span>
                  <span className="text-slate-400">{org.count}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'القادم' : 'Up next'}</h2>
            <div className="mt-2.5 space-y-2">
              {appointments.slice(0, 3).map((appointment, index) => (
                <div key={index} className="rounded-xl border border-slate-100 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-navy-900">{appointment.patient}</span>
                    <span className="text-[9px] text-slate-400">{appointment.start}:00</span>
                  </div>
                  <p className="mt-0.5 text-[9px] text-slate-400">{appointment.reason} · {appointment.org}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="text-[9px] leading-4 text-amber-900">{locale === 'ar' ? 'لا يمكنك عرض تفاصيل مرضى مؤسسة أخرى من هذا الجدول — فقط أوقاتك وحالتها.' : 'You cannot view another organization’s patient details from this calendar — only your times and status.'}</p>
          </div>
        </aside>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-[10px] text-slate-500">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-blue-300" /> {locale === 'ar' ? 'نبض الطبي' : 'NABD Medical'}</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-emerald-300" /> {locale === 'ar' ? 'مستشفى راحة' : 'Raha Hospital'}</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-red-300" /> {locale === 'ar' ? 'عيادة السلام' : 'Salam Clinic'}</span>
        <span className="flex items-center gap-1.5"><Video className="h-3.5 w-3.5" /> {locale === 'ar' ? 'عن بُعد' : 'Video'}</span>
        <span className="ms-auto flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {locale === 'ar' ? 'كل الفروع' : 'All branches'}</span>
      </div>
    </div>
  );
}
