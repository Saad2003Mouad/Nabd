import Link from 'next/link';
import {
  ListOrdered, Timer, CheckCircle2, Clock, DoorOpen, Stethoscope, ChevronLeft, ArrowLeft,
  ArrowRight, MapPin, Radio, UserRound, QrCode, Monitor,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { cn } from '@nabd/ui-web';

const columns = [
  {
    key: 'waiting',
    ar: 'بانتظار الاستدعاء',
    en: 'Waiting',
    tone: 'border-amber-200 bg-amber-50/50',
    dot: 'bg-amber-400',
    rows: [
      { id: 'wq1', patient: 'خالد الشرعبي', doctor: 'د. سارة العبسي', time: '10:30', wait: '14 دقيقة', room: 'غرفة 2', flag: 'سكري' },
      { id: 'wq2', patient: 'عبدالله المطري', doctor: 'د. يوسف الريمي', time: '11:30', wait: '6 دقائق', room: 'غرفة 4', flag: 'ربو' },
      { id: 'wq3', patient: 'فاطمة العزي', doctor: 'د. مريم الشامي', time: '11:45', wait: '3 دقائق', room: 'غرفة 1', flag: '—' },
    ],
  },
  {
    key: 'inprogress',
    ar: 'قيد الفحص',
    en: 'In progress',
    tone: 'border-blue-200 bg-blue-50/50',
    dot: 'bg-blue-500',
    rows: [
      { id: 'iq1', patient: 'هدى العزي', doctor: 'د. سارة العبسي', time: '10:00', wait: 'جارٍ الآن', room: 'غرفة 2', flag: 'صداع نصفي' },
      { id: 'iq2', patient: 'محمد الصلاحي', doctor: 'د. يوسف الريمي', time: '10:15', wait: 'جارٍ الآن', room: 'غرفة 4', flag: '—' },
    ],
  },
  {
    key: 'done',
    ar: 'اكتمل',
    en: 'Completed',
    tone: 'border-emerald-200 bg-emerald-50/40',
    dot: 'bg-emerald-400',
    rows: [
      { id: 'dq1', patient: 'أمل الحميري', doctor: 'د. سارة العبسي', time: '09:00', wait: '18 دقيقة', room: 'غرفة 2', flag: 'ضغط الدم' },
      { id: 'dq2', patient: 'ريم القاضي', doctor: 'د. مريم الشامي', time: '09:30', wait: '22 دقيقة', room: 'غرفة 1', flag: '—' },
    ],
  },
];

const rooms = [
  { name: 'غرفة 1', doctor: 'د. مريم الشامي', state: 'مشغولة', patient: 'فاطمة العزي', tone: 'bg-amber-50 text-amber-700' },
  { name: 'غرفة 2', doctor: 'د. سارة العبسي', state: 'مشغولة', patient: 'هدى العزي', tone: 'bg-blue-50 text-blue-700' },
  { name: 'غرفة 3', doctor: '—', state: 'متاحة', patient: 'لا يوجد', tone: 'bg-emerald-50 text-emerald-700' },
  { name: 'غرفة 4', doctor: 'د. يوسف الريمي', state: 'مشغولة', patient: 'محمد الصلاحي', tone: 'bg-blue-50 text-blue-700' },
];

export default async function OrgQueuePage() {
  const locale = await getLocale();
  const Arrow = locale === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الطابور المباشر' : 'Live queue'}</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-100">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> {locale === 'ar' ? 'مباشر' : 'Live'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {locale === 'ar' ? 'شاشة الاستقبال — مركز نبض الطبي، الفرع الرئيسي. تتحدث تلقائيًا كل 15 ثانية.' : 'Reception screen — NABD Medical Center, main branch. Auto-refreshes every 15 seconds.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/org/appointments" className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-navy-800">
            <ListOrdered className="h-4 w-4" /> {locale === 'ar' ? 'جدول المواعيد' : 'Appointment list'}
          </Link>
          <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white">
            <Radio className="h-4 w-4" /> {locale === 'ar' ? 'استدعاء التالي' : 'Call next'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'في الانتظار' : 'Waiting', value: '3', icon: Clock, tone: 'bg-amber-50 text-amber-600' },
          { label: locale === 'ar' ? 'قيد الفحص' : 'In progress', value: '2', icon: Stethoscope, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'اكتمل اليوم' : 'Completed today', value: '8', icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'متوسط الانتظار' : 'Avg. wait', value: `14 ${locale === 'ar' ? 'د' : 'min'}`, icon: Timer, tone: 'bg-slate-100 text-slate-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <div><p className="text-lg font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        {columns.map((column) => (
          <section key={column.key} className={cn('rounded-2xl border p-3', column.tone)}>
            <div className="flex items-center justify-between px-1 py-1">
              <h2 className="flex items-center gap-1.5 text-xs font-bold text-navy-900">
                <span className={cn('h-2 w-2 rounded-full', column.dot)} /> {locale === 'ar' ? column.ar : column.en}
              </h2>
              <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-bold text-slate-500">{column.rows.length}</span>
            </div>
            <div className="mt-2 space-y-2">
              {column.rows.map((row) => (
                <article key={row.id} className="rounded-xl border border-white bg-white p-3 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-50 text-[10px] font-bold text-navy-800">{row.patient.charAt(0)}</span>
                      <div>
                        <p className="text-[11px] font-bold text-navy-900">{row.patient}</p>
                        <p className="text-[8px] text-slate-400">{row.doctor}</p>
                      </div>
                    </div>
                    <span className="font-mono text-[9px] font-semibold text-slate-400">{row.time}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[8px] text-slate-500">
                    <span className="flex items-center gap-1"><DoorOpen className="h-3 w-3" /> {row.room}</span>
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {row.wait}</span>
                    {row.flag !== '—' && <span className="rounded bg-amber-50 px-1.5 py-0.5 font-bold text-amber-700">{row.flag}</span>}
                  </div>
                  {column.key === 'waiting' && (
                    <button type="button" className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg bg-navy-800 py-1.5 text-[9px] font-bold text-white hover:bg-navy-900">
                      {locale === 'ar' ? 'استدعاء المريض' : 'Call patient'} <Arrow className="h-3 w-3" />
                    </button>
                  )}
                  {column.key === 'inprogress' && (
                    <button type="button" className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-50 py-1.5 text-[9px] font-bold text-emerald-700 hover:bg-emerald-100">
                      <CheckCircle2 className="h-3 w-3" /> {locale === 'ar' ? 'إنهاء الزيارة' : 'Complete visit'}
                    </button>
                  )}
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><DoorOpen className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'حالة الغرف' : 'Room status'}</h2>
            <span className="text-[9px] text-slate-400">{locale === 'ar' ? 'الفرع الرئيسي' : 'Main branch'}</span>
          </div>
          <div className="grid gap-2 p-4 sm:grid-cols-2">
            {rooms.map((room) => (
              <div key={room.name} className="rounded-xl border border-slate-100 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold text-navy-900">{room.name}</p>
                  <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', room.tone)}>{room.state}</span>
                </div>
                <p className="mt-1 text-[9px] text-slate-400">{room.doctor}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[9px] font-semibold text-slate-500"><UserRound className="h-3 w-3" /> {room.patient}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-900"><QrCode className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'تسجيل الحضور الذاتي' : 'Self check-in'}</h2>
          <p className="mt-1 text-[9px] leading-4 text-slate-400">{locale === 'ar' ? 'اعرض هذا الرمز في الاستقبال ليتمكن المرضى من تسجيل حضورهم.' : 'Display this code at reception so patients can check themselves in.'}</p>
          <div className="mt-3 flex flex-col items-center rounded-xl bg-slate-50 p-4">
            <div className="grid h-28 w-28 grid-cols-7 gap-0.5 rounded-lg bg-white p-2 shadow-sm" aria-hidden>
              {Array.from({ length: 49 }).map((_, index) => (
                <span key={index} className={cn('rounded-[1px]', [0, 1, 2, 5, 6, 7, 9, 13, 14, 16, 20, 21, 24, 26, 27, 28, 31, 33, 34, 35, 38, 40, 41, 42, 45, 46, 48].includes(index) ? 'bg-navy-900' : 'bg-transparent')} />
              ))}
            </div>
            <p className="mt-2 font-mono text-[9px] text-slate-400">NABD-Q · HADDA-01</p>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-[9px] text-blue-800">
            <Monitor className="h-3.5 w-3.5 shrink-0" /> {locale === 'ar' ? 'يمكن عرض الشاشة على تلفاز الاستقبال.' : 'Can be shown on the reception TV.'}
          </div>
          <p className="mt-2 flex items-center gap-1 text-[8px] text-slate-400"><MapPin className="h-3 w-3" /> {locale === 'ar' ? 'شارع حدة — الفرع الرئيسي' : 'Hadda St — Main branch'}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[9px] text-slate-400">
        <Timer className="h-3.5 w-3.5 text-blue-500" />
        {locale === 'ar' ? 'الطابور يُحدَّث تلقائيًا. إذا تأخر مريض أكثر من 15 دقيقة، يُقترح إعادة جدولة تلقائية.' : 'The queue refreshes automatically. If a patient is more than 15 minutes late, automatic rebooking is suggested.'}
        <Link href="/org/reports" className="ms-auto flex items-center gap-1 font-bold text-blue-600">{locale === 'ar' ? 'تقرير الانتظار' : 'Wait-time report'}<ChevronLeft className={cn('h-3 w-3', locale === 'en' && 'rotate-180')} /></Link>
      </div>
    </div>
  );
}
