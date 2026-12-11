import Link from 'next/link';
import { Search, UserPlus, Filter, ChevronRight, AlertTriangle, CalendarDays } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { cn } from '@nabd/ui-web';

const patients = [
  { id: 'amal', name: 'أمل محمد الحميري', file: 'NBD-10428', age: 32, gender: 'أنثى', phone: '+967 77 123 4567', lastVisit: 'قبل 18 يومًا', next: 'اليوم 4:30 م', conditions: ['ضغط الدم'], allergies: ['بنسلين'], status: 'ACTIVE' },
  { id: 'mohammed', name: 'محمد أحمد الصلاحي', file: 'NBD-10311', age: 45, gender: 'ذكر', phone: '+967 77 234 5678', lastVisit: 'اليوم', next: '—', conditions: [], allergies: [], status: 'ACTIVE' },
  { id: 'huda', name: 'هدى علي العزي', file: 'NBD-10502', age: 29, gender: 'أنثى', phone: '+967 73 345 6789', lastVisit: 'اليوم', next: '—', conditions: ['صداع نصفي'], allergies: ['أسبرين'], status: 'ACTIVE' },
  { id: 'khaled', name: 'خالد صالح الشرعبي', file: 'NBD-10290', age: 58, gender: 'ذكر', phone: '+967 71 456 7890', lastVisit: 'قبل 3 أيام', next: 'اليوم 10:30 ص', conditions: ['سكري نوع 2', 'ضغط الدم'], allergies: [], status: 'ACTIVE' },
  { id: 'reem', name: 'ريم عبدالله القاضي', file: 'NBD-10611', age: 34, gender: 'أنثى', phone: '+967 77 567 8901', lastVisit: 'قبل شهر', next: 'اليوم 11:00 ص', conditions: [], allergies: [], status: 'ACTIVE' },
  { id: 'abdullah', name: 'عبدالله ناصر المطري', file: 'NBD-10188', age: 41, gender: 'ذكر', phone: '+967 73 678 9012', lastVisit: 'قبل أسبوع', next: 'اليوم 11:30 ص', conditions: ['ربو'], allergies: ['غبار'], status: 'ACTIVE' },
  { id: 'najat', name: 'نجاة محمد المقطري', file: 'NBD-10722', age: 37, gender: 'أنثى', phone: '+967 71 789 0123', lastVisit: 'قبل شهرين', next: 'غدًا 9:00 ص', conditions: ['فقر دم'], allergies: [], status: 'INACTIVE' },
  { id: 'tariq', name: 'طارق سالم الشرعبي', file: 'NBD-10801', age: 52, gender: 'ذكر', phone: '+967 77 890 1234', lastVisit: 'قبل 5 أيام', next: '—', conditions: ['كوليسترول'], allergies: [], status: 'ACTIVE' },
];

export default async function DoctorPatientsPage() {
  const locale = await getLocale();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'المرضى' : 'Patients'}</h1>
          <p className="mt-1 text-xs text-slate-500">{locale === 'ar' ? 'مرضى مركز نبض الطبي فقط — 1,248 ملفًا نشطًا.' : 'NABD Medical Center patients only — 1,248 active files.'}</p>
        </div>
        <button type="button" className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-800 px-4 text-xs font-bold text-white">
          <UserPlus className="h-4 w-4" /> {locale === 'ar' ? 'مريض جديد' : 'New patient'}
        </button>
      </div>

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input placeholder={locale === 'ar' ? 'ابحث بالاسم، رقم الملف، أو الهاتف…' : 'Search by name, file number, or phone…'} className="h-10 w-full rounded-xl bg-slate-50 ps-9 pe-3 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-blue-500/10" />
        </div>
        <select className="h-10 rounded-xl border border-slate-200 px-3 text-[11px] text-navy-800">
          <option>{locale === 'ar' ? 'كل الحالات' : 'All statuses'}</option>
          <option>{locale === 'ar' ? 'نشط' : 'Active'}</option>
          <option>{locale === 'ar' ? 'غير نشط' : 'Inactive'}</option>
        </select>
        <button type="button" className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-[11px] font-bold text-navy-800">
          <Filter className="h-3.5 w-3.5" /> {locale === 'ar' ? 'تصفية' : 'Filter'}
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-start text-[11px]">
            <thead className="bg-slate-50 text-[9px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">{locale === 'ar' ? 'المريض' : 'Patient'}</th>
                <th className="px-4 py-3 text-start font-semibold">{locale === 'ar' ? 'رقم الملف' : 'File #'}</th>
                <th className="px-4 py-3 text-start font-semibold">{locale === 'ar' ? 'العمر' : 'Age'}</th>
                <th className="px-4 py-3 text-start font-semibold">{locale === 'ar' ? 'آخر زيارة' : 'Last visit'}</th>
                <th className="px-4 py-3 text-start font-semibold">{locale === 'ar' ? 'الموعد القادم' : 'Next'}</th>
                <th className="px-4 py-3 text-start font-semibold">{locale === 'ar' ? 'تنبيهات' : 'Flags'}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {patients.map((patient) => (
                <tr key={patient.id} className="transition hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-[11px] font-bold text-navy-800">{patient.name.charAt(0)}</span>
                      <div>
                        <p className="font-bold text-navy-900">{patient.name}</p>
                        <p className="text-[9px] text-slate-400">{patient.gender} · {patient.phone}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[10px] text-slate-500">{patient.file}</td>
                  <td className="px-4 py-3 text-slate-500">{patient.age}</td>
                  <td className="px-4 py-3 text-slate-500">{patient.lastVisit}</td>
                  <td className="px-4 py-3">
                    <span className={cn('inline-flex items-center gap-1 text-[10px] font-semibold', patient.next !== '—' ? 'text-blue-600' : 'text-slate-300')}>
                      <CalendarDays className="h-3 w-3" /> {patient.next}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {patient.allergies.map((allergy) => (
                        <span key={allergy} className="inline-flex items-center gap-0.5 rounded bg-red-50 px-1.5 py-0.5 text-[8px] font-bold text-red-600"><AlertTriangle className="h-2.5 w-2.5" /> {allergy}</span>
                      ))}
                      {patient.conditions.slice(0, 1).map((condition) => (
                        <span key={condition} className="rounded bg-amber-50 px-1.5 py-0.5 text-[8px] font-bold text-amber-700">{condition}</span>
                      ))}
                      {!patient.allergies.length && !patient.conditions.length && <span className="text-[9px] text-slate-300">—</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/doctor/patients/${patient.id}`} className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[9px] font-bold text-navy-800 hover:bg-slate-50">
                      {locale === 'ar' ? 'فتح' : 'Open'} <ChevronRight className={cn('h-3 w-3', locale === 'ar' && 'rotate-180')} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-[10px] text-slate-400">
          <span>{locale === 'ar' ? 'عرض 1–8 من 1,248' : 'Showing 1–8 of 1,248'}</span>
          <div className="flex gap-1">
            <button type="button" className="rounded-lg border border-slate-200 px-2 py-1 font-semibold text-slate-400">{locale === 'ar' ? 'السابق' : 'Previous'}</button>
            <button type="button" className="rounded-lg bg-navy-800 px-2.5 py-1 font-bold text-white">1</button>
            <button type="button" className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-500">2</button>
            <button type="button" className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-500">3</button>
            <button type="button" className="rounded-lg border border-slate-200 px-2 py-1 font-semibold text-slate-500">{locale === 'ar' ? 'التالي' : 'Next'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
