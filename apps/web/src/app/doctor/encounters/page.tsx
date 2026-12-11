import Link from 'next/link';
import { FileText, CheckCircle2, Clock, FlaskConical, ScanLine, PenLine, ChevronRight } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { cn } from '@nabd/ui-web';
import { formatDate, addDays, atTime } from '@/lib/format';

const encounters = [
  { id: 'e1', patient: 'أمل محمد الحميري', file: 'NBD-10428', date: atTime(addDays(new Date(), 0), 10, 0), type: 'متابعة ضغط الدم', status: 'DRAFT', diagnosis: 'ارتفاع ضغط الدم', doctorNote: 'الضغط 128/82 — الاستمرار على العلاج' },
  { id: 'e2', patient: 'هدى علي العزي', file: 'NBD-10502', date: atTime(addDays(new Date(), 0), 10, 30), type: 'صداع متكرر', status: 'DRAFT', diagnosis: '—', doctorNote: 'بانتظار نتائج الفحص' },
  { id: 'e3', patient: 'محمد أحمد الصلاحي', file: 'NBD-10311', date: atTime(addDays(new Date(), 0), 9, 0), type: 'فحص شامل', status: 'SIGNED', diagnosis: 'سليم — توصيات وقائية' },
  { id: 'e4', patient: 'خالد صالح الشرعبي', file: 'NBD-10290', date: atTime(addDays(new Date(), -3), 11, 0), type: 'متابعة سكري', status: 'SIGNED', diagnosis: 'سكري نوع 2 — مستقر' },
  { id: 'e5', patient: 'عبدالله ناصر المطري', file: 'NBD-10188', date: atTime(addDays(new Date(), -7), 9, 30), type: 'مراجعة نتائج', status: 'SIGNED', diagnosis: 'ربو — تحت السيطرة' },
];

const orders = [
  { id: 'o1', patient: 'أمل الحميري', type: 'LAB', name: 'CBC + Lipid profile', priority: 'ROUTINE', status: 'IN_PROGRESS', date: 'اليوم' },
  { id: 'o2', patient: 'خالد الشرعبي', type: 'LAB', name: 'HbA1c', priority: 'URGENT', status: 'ORDERED', date: 'اليوم' },
  { id: 'o3', patient: 'هدى العزي', type: 'IMAGING', name: 'MRI Brain', priority: 'ROUTINE', status: 'ORDERED', date: 'أمس' },
  { id: 'o4', patient: 'عبدالله المطري', type: 'IMAGING', name: 'Chest X-ray', priority: 'ROUTINE', status: 'COMPLETED', date: 'قبل 3 أيام' },
];

export default async function DoctorEncountersPage() {
  const locale = await getLocale();
  const drafts = encounters.filter((item) => item.status === 'DRAFT');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'الزيارات والملاحظات' : 'Encounters & notes'}</h1>
          <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? 'ملاحظاتك السريرية، الطلبات، والنتائج — بحالة واضحة قبل التوقيع.' : 'Your clinical notes, orders, and results — clearly staged before signing.'}</p>
        </div>
        <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white"><PenLine className="h-4 w-4" /> {locale === 'ar' ? 'زيارة جديدة' : 'New encounter'}</button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: locale === 'ar' ? 'مسودات' : 'Drafts', value: drafts.length, icon: Clock, tone: 'bg-amber-50 text-amber-600' },
          { label: locale === 'ar' ? 'موقّعة' : 'Signed', value: encounters.length - drafts.length, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600' },
          { label: locale === 'ar' ? 'طلبات مختبر' : 'Lab orders', value: 2, icon: FlaskConical, tone: 'bg-blue-50 text-blue-600' },
          { label: locale === 'ar' ? 'طلبات أشعة' : 'Imaging orders', value: 2, icon: ScanLine, tone: 'bg-slate-100 text-slate-600' },
        ].map((stat) => (
          <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.tone}`}><stat.icon className="h-4.5 w-4.5" /></span>
            <div><p className="text-lg font-extrabold text-navy-900">{stat.value}</p><p className="text-[9px] text-slate-400">{stat.label}</p></div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'الزيارات الأخيرة' : 'Recent encounters'}</h2>
            <span className="text-[9px] text-slate-400">{encounters.length} {locale === 'ar' ? 'زيارة' : 'encounters'}</span>
          </div>
          <div className="divide-y divide-slate-100">
            {encounters.map((encounter) => (
              <div key={encounter.id} className="flex items-start gap-3 px-5 py-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-400"><FileText className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <p className="text-[11px] font-bold text-navy-900">{encounter.patient}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[8px] font-bold ${encounter.status === 'SIGNED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {encounter.status === 'SIGNED' ? (locale === 'ar' ? 'موقّعة' : 'Signed') : (locale === 'ar' ? 'مسودة' : 'Draft')}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-500">{encounter.type} · {encounter.diagnosis}</p>
                  <p className="mt-0.5 text-[9px] text-slate-400">{formatDate(encounter.date, locale, { day: '2-digit', month: 'short' })} · {encounter.file}</p>
                </div>
                <Link href="/doctor/patients/amal" className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-400 hover:text-navy-800">
                  <ChevronRight className={cn('h-3.5 w-3.5', locale === 'ar' && 'rotate-180')} />
                </Link>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'الطلبات والنتائج' : 'Orders & results'}</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {orders.map((order) => (
                <div key={order.id} className="flex items-center gap-2.5 px-5 py-3">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${order.type === 'LAB' ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-500'}`}>
                    {order.type === 'LAB' ? <FlaskConical className="h-4 w-4" /> : <ScanLine className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10px] font-bold text-navy-900">{order.name}</p>
                    <p className="truncate text-[8px] text-slate-400">{order.patient} · {order.date}</p>
                  </div>
                  {order.priority === 'URGENT' && <span className="rounded bg-red-50 px-1.5 py-0.5 text-[7px] font-bold text-red-600">{locale === 'ar' ? 'عاجل' : 'Urgent'}</span>}
                  <span className={`rounded-full px-1.5 py-0.5 text-[7px] font-bold ${
                    order.status === 'COMPLETED' ? 'bg-emerald-50 text-emerald-700' : order.status === 'IN_PROGRESS' ? 'bg-blue-50 text-blue-700' : 'bg-slate-50 text-slate-500'
                  }`}>
                    {order.status === 'COMPLETED' ? (locale === 'ar' ? 'جاهز' : 'Ready') : order.status === 'IN_PROGRESS' ? (locale === 'ar' ? 'جارٍ' : 'Processing') : (locale === 'ar' ? 'مطلوب' : 'Ordered')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4">
            <h2 className="text-xs font-bold text-blue-900">{locale === 'ar' ? 'قبل التوقيع' : 'Before signing'}</h2>
            <ul className="mt-2 grid gap-1.5 text-[9px] leading-4 text-blue-800">
              <li>• {locale === 'ar' ? 'راجع التشخيص والخطة العلاجية' : 'Review diagnosis and treatment plan'}</li>
              <li>• {locale === 'ar' ? 'أكد الحساسية والأدوية المتعارضة' : 'Confirm allergies and drug interactions'}</li>
              <li>• {locale === 'ar' ? 'التوقيع يقفل الملاحظة ويُنشئ سجل تدقيق' : 'Signing locks the note and creates an audit event'}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
