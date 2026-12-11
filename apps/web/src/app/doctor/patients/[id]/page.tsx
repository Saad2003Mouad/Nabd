import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle, Phone, CalendarDays, FileText, Pill, FlaskConical, ScanLine,
  HeartPulse, Activity, Thermometer, Droplets, Plus, ShieldCheck, Clock, ChevronLeft,
} from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { doctorPatientChart, patientRecords, patientProfile } from '@/lib/demo-data';
import { formatDate, formatTime, addDays, atTime } from '@/lib/format';
import { cn } from '@nabd/ui-web';

export default async function PatientChartPage({ params }: { params: Promise<{ id: string }> }) {
  const locale = await getLocale();
  const { id } = await params;
  if (!['amal', 'mohammed', 'huda', 'khaled', 'reem', 'abdullah', 'najat', 'tariq'].includes(id)) notFound();

  const chart = doctorPatientChart;
  const isAmal = id === 'amal';

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-[10px] text-slate-400">
        <Link href="/doctor/patients" className="hover:text-navy-800">{locale === 'ar' ? 'المرضى' : 'Patients'}</Link>
        <span>/</span>
        <span className="text-slate-600">{chart.name}</span>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-2xl font-extrabold text-navy-800">{chart.name.charAt(0)}</span>
            <div>
              <h1 className="text-xl font-extrabold text-navy-900">{chart.name}</h1>
              <p className="mt-0.5 text-[11px] text-slate-500">{locale === 'ar' ? chart.gender : 'Female'} · {chart.age} {locale === 'ar' ? 'سنة' : 'yrs'} · <span className="font-mono">{chart.fileNumber}</span></p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                <span className="flex items-center gap-1"><Phone className="h-3 w-3" /> {chart.phone}</span>
                <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3" /> {locale === 'ar' ? 'آخر زيارة' : 'Last visit'} {formatDate(chart.lastVisit, locale, { day: '2-digit', month: 'short' })}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy-800 px-3.5 text-[10px] font-bold text-white"><FileText className="h-3.5 w-3.5" /> {locale === 'ar' ? 'بدء زيارة' : 'Start visit'}</button>
            <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-[10px] font-bold text-navy-800"><Pill className="h-3.5 w-3.5" /> {locale === 'ar' ? 'وصفة' : 'Prescription'}</button>
            <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-[10px] font-bold text-navy-800"><FlaskConical className="h-3.5 w-3.5" /> {locale === 'ar' ? 'تحليل' : 'Lab'}</button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[9px] font-bold text-red-600 ring-1 ring-red-100"><AlertTriangle className="h-3 w-3" /> {locale === 'ar' ? 'حساسية: بنسلين' : 'Allergy: penicillin'}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[9px] font-bold text-amber-700 ring-1 ring-amber-100">{locale === 'ar' ? 'ضغط الدم — مستقر' : 'Hypertension — stable'}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[9px] font-bold text-blue-700 ring-1 ring-blue-100">O+</span>
          <span className="ms-auto inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-100"><ShieldCheck className="h-3 w-3" /> {locale === 'ar' ? 'موافقة نشطة — نطاق كامل' : 'Active consent — full scope'}</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white">
            <div className="flex gap-1 overflow-x-auto border-b border-slate-100 px-3 py-2 no-scrollbar">
              {[
                { key: 'overview', ar: 'نظرة عامة', en: 'Overview', active: true },
                { key: 'visits', ar: 'الزيارات', en: 'Visits' },
                { key: 'rx', ar: 'الوصفات', en: 'Prescriptions' },
                { key: 'labs', ar: 'التحاليل', en: 'Labs' },
                { key: 'imaging', ar: 'الأشعة', en: 'Imaging' },
                { key: 'notes', ar: 'الملاحظات', en: 'Notes' },
              ].map((tab) => (
                <span key={tab.key} className={cn('shrink-0 rounded-lg px-3 py-1.5 text-[10px] font-bold', tab.active ? 'bg-navy-800 text-white' : 'text-slate-400')}>
                  {locale === 'ar' ? tab.ar : tab.en}
                </span>
              ))}
            </div>

            <div className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-navy-900">{locale === 'ar' ? 'العلامات الحيوية — آخر زيارة' : 'Vitals — last visit'}</h2>
                <span className="text-[9px] text-slate-400">{formatDate(chart.lastVisit, locale)}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: locale === 'ar' ? 'ضغط الدم' : 'Blood pressure', value: '128/82', unit: 'mmHg', icon: HeartPulse, tone: 'text-red-500', note: locale === 'ar' ? 'طبيعي' : 'Normal' },
                  { label: locale === 'ar' ? 'النبض' : 'Pulse', value: '78', unit: 'bpm', icon: Activity, tone: 'text-blue-500', note: locale === 'ar' ? 'طبيعي' : 'Normal' },
                  { label: locale === 'ar' ? 'الحرارة' : 'Temperature', value: '36.8', unit: '°C', icon: Thermometer, tone: 'text-amber-500', note: locale === 'ar' ? 'طبيعي' : 'Normal' },
                  { label: locale === 'ar' ? 'السكر الصائم' : 'Fasting glucose', value: '96', unit: 'mg/dL', icon: Droplets, tone: 'text-emerald-500', note: locale === 'ar' ? 'طبيعي' : 'Normal' },
                ].map((vital) => (
                  <div key={vital.label} className="rounded-xl border border-slate-100 p-3">
                    <div className="flex items-center justify-between">
                      <vital.icon className={`h-3.5 w-3.5 ${vital.tone}`} />
                      <span className="rounded bg-emerald-50 px-1 py-0.5 text-[7px] font-bold text-emerald-700">{vital.note}</span>
                    </div>
                    <p className="mt-2 text-lg font-extrabold text-navy-900">{vital.value}</p>
                    <p className="text-[8px] text-slate-400">{vital.label} · {vital.unit}</p>
                  </div>
                ))}
              </div>

              <h2 className="mt-5 text-sm font-bold text-navy-900">{locale === 'ar' ? 'الخط الزمني السريري' : 'Clinical timeline'}</h2>
              <div className="mt-3 space-y-3">
                {(isAmal ? chart.timeline : patientRecords.slice(0, 3).map((record) => ({ date: record.date, title: record.diagnosis, doctor: record.doctor, summary: record.summary }))).map((entry, index) => (
                  <div key={index} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span className="mt-1 h-2.5 w-2.5 rounded-full border-2 border-blue-500 bg-white" />
                      <span className="mt-1 w-px flex-1 bg-slate-100" />
                    </div>
                    <div className="flex-1 rounded-xl border border-slate-100 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <p className="text-[11px] font-bold text-navy-900">{entry.title}</p>
                        <span className="text-[9px] text-slate-400">{formatDate(entry.date, locale, { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                      </div>
                      <p className="mt-0.5 text-[9px] text-blue-600">{entry.doctor}</p>
                      <p className="mt-1.5 text-[10px] leading-5 text-slate-500">{entry.summary}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'الأدوية الحالية' : 'Current medications'}</h2>
            <div className="mt-2.5 space-y-2">
              {chart.medications.map((medication) => (
                <div key={medication} className="flex items-center gap-2 rounded-xl bg-slate-50 p-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-blue-600"><Pill className="h-3.5 w-3.5" /></span>
                  <div className="flex-1">
                    <p className="text-[10px] font-bold text-navy-900">{medication}</p>
                    <p className="text-[8px] text-slate-400">{locale === 'ar' ? 'قرص واحد يوميًا' : 'One tablet daily'}</p>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 py-2 text-[9px] font-bold text-slate-500 hover:border-blue-300">
              <Plus className="h-3 w-3" /> {locale === 'ar' ? 'إضافة دواء' : 'Add medication'}
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'الحساسية' : 'Allergies'}</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {chart.allergies.map((allergy) => (
                <span key={allergy} className="rounded-full bg-red-50 px-2.5 py-1 text-[9px] font-bold text-red-600 ring-1 ring-red-100">{allergy}</span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-bold text-navy-900">{locale === 'ar' ? 'آخر النتائج' : 'Latest results'}</h2>
            <div className="mt-2.5 space-y-1.5">
              {[
                { name: 'CBC — Hemoglobin', value: '12.8 g/dL', flag: 'طبيعي', tone: 'text-emerald-600' },
                { name: 'Fasting glucose', value: '96 mg/dL', flag: 'طبيعي', tone: 'text-emerald-600' },
                { name: 'LDL cholesterol', value: '142 mg/dL', flag: 'مرتفع', tone: 'text-amber-600' },
              ].map((result) => (
                <div key={result.name} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-2">
                  <div><p className="text-[9px] font-semibold text-navy-900">{result.name}</p><p className="text-[8px] text-slate-400">{result.value}</p></div>
                  <span className={`text-[8px] font-bold ${result.tone}`}>{result.flag}</span>
                </div>
              ))}
            </div>
            <Link href="/doctor/encounters" className="mt-2 flex items-center justify-center gap-1 text-[9px] font-bold text-blue-600">عرض الكل <ChevronLeft className={cn('h-3 w-3', locale === 'en' && 'rotate-180')} /></Link>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="text-[9px] leading-4 text-amber-900">{locale === 'ar' ? 'تم الوصول لهذا السجل بموجب علاقة علاجية نشطة. كل فتح يُسجَّل في سجل التدقيق.' : 'This record was accessed under an active care relationship. Every open is audited.'}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
