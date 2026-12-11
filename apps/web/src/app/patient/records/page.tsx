import { FileHeart, FlaskConical, Pill, ScanLine, Stethoscope, AlertTriangle, Activity, Download, ShieldCheck } from 'lucide-react';
import { getLocale } from '@/lib/i18n';
import { patientProfile, patientRecords } from '@/lib/demo-data';
import { localizePatientProfile, localizePatientRecord } from '@/lib/demo-i18n';
import { formatDate } from '@/lib/format';

const icons = { encounter: Stethoscope, lab: FlaskConical, prescription: Pill, imaging: ScanLine } as const;
const labels = {
  encounter: { ar: 'زيارة سريرية', en: 'Clinical visit' },
  lab: { ar: 'نتيجة تحليل', en: 'Lab result' },
  prescription: { ar: 'وصفة طبية', en: 'Prescription' },
  imaging: { ar: 'تقرير أشعة', en: 'Imaging report' },
} as const;

export default async function PatientRecordsPage() {
  const locale = await getLocale();
  const profile = localizePatientProfile(locale);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900">{locale === 'ar' ? 'ملفي الصحي' : 'My health record'}</h1>
        <p className="mt-1 text-xs text-slate-500">
          {locale === 'ar' ? 'سجل موحد يجمع زياراتك ونتائجك ووصفاتك من كل المؤسسات التي منحت لها موافقة.' : 'A unified record of visits, results, and prescriptions across organizations you have consented to.'}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-xl font-extrabold text-navy-800">{(locale === 'ar' ? patientProfile.name : patientProfile.nameEn).charAt(0)}</span>
              <div>
                <p className="text-sm font-bold text-navy-900">{locale === 'ar' ? patientProfile.name : patientProfile.nameEn}</p>
                <p className="text-[10px] text-slate-400">{patientProfile.fileNumber} · {patientProfile.age} {locale === 'ar' ? 'سنة' : 'yrs'}</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 text-[10px]">
              {[
                { label: locale === 'ar' ? 'فصيلة الدم' : 'Blood type', value: patientProfile.bloodType },
                { label: locale === 'ar' ? 'الجنس' : 'Sex', value: locale === 'ar' ? 'أنثى' : 'Female' },
                { label: locale === 'ar' ? 'المدينة' : 'City', value: profile.city },
                { label: locale === 'ar' ? 'عضو منذ' : 'Member since', value: profile.memberSince },
              ].map((item) => (
                <div key={item.label} className="rounded-lg bg-slate-50 p-2.5">
                  <p className="text-slate-400">{item.label}</p>
                  <p className="mt-0.5 font-bold text-navy-900">{item.value}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-red-200 bg-red-50/60 p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-red-800"><AlertTriangle className="h-4 w-4" /> {locale === 'ar' ? 'الحساسية' : 'Allergies'}</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {patientProfile.allergies.map((allergy, index) => (
                <span key={allergy} className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-red-700 ring-1 ring-red-200">{profile.allergies[index] ?? allergy}</span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-navy-900"><Activity className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'الأمراض المزمنة' : 'Conditions'}</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {patientProfile.conditions.map((condition, index) => (
                <span key={condition} className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 ring-1 ring-amber-100">{profile.conditions[index] ?? condition}</span>
              ))}
            </div>
            <h2 className="mt-4 flex items-center gap-1.5 text-xs font-bold text-navy-900"><Pill className="h-4 w-4 text-blue-500" /> {locale === 'ar' ? 'الأدوية الحالية' : 'Current medications'}</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {patientProfile.medications.map((medication, index) => (
                <span key={medication} className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700 ring-1 ring-blue-100">{profile.medications[index] ?? medication}</span>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <p className="text-[10px] leading-5 text-emerald-800">
              {locale === 'ar' ? 'هذا السجل لا يُشارك تلقائيًا. كل مؤسسة ترى فقط ما وافقت عليه.' : 'This record is not shared automatically. Each organization sees only what you consent to.'}
            </p>
          </div>
        </aside>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'all', ar: 'الكل', en: 'All' },
                { key: 'encounter', ar: 'زيارات', en: 'Visits' },
                { key: 'lab', ar: 'تحاليل', en: 'Labs' },
                { key: 'imaging', ar: 'أشعة', en: 'Imaging' },
                { key: 'prescription', ar: 'وصفات', en: 'Rx' },
              ].map((filter, index) => (
                <button key={filter.key} type="button" className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${index === 0 ? 'bg-navy-800 text-white' : 'border border-slate-200 bg-white text-slate-500 hover:border-blue-300'}`}>
                  {locale === 'ar' ? filter.ar : filter.en}
                </button>
              ))}
            </div>
            <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-bold text-navy-800 hover:bg-slate-50">
              <Download className="h-3.5 w-3.5" /> {locale === 'ar' ? 'تصدير السجل' : 'Export record'}
            </button>
          </div>

          <div className="space-y-3">
            {patientRecords.map((record) => {
              const view = localizePatientRecord(record, locale);
              const Icon = icons[record.type as keyof typeof icons] ?? FileHeart;
              const label = labels[record.type as keyof typeof labels];
              return (
                <article key={record.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-500"><Icon className="h-4.5 w-4.5" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <h2 className="text-xs font-bold text-navy-900">{view.diagnosis}</h2>
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[8px] font-bold text-blue-700">{locale === 'ar' ? label.ar : label.en}</span>
                        </div>
                        <span className="text-[9px] text-slate-400">{formatDate(record.date, locale)}</span>
                      </div>
                      <p className="mt-1 text-[10px] text-slate-500">{view.organization} · {view.doctor}</p>
                      <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] leading-6 text-slate-600">{view.summary}</p>
                      <div className="mt-2 flex items-center gap-3">
                        <button type="button" className="text-[10px] font-bold text-blue-600 hover:underline">{locale === 'ar' ? 'عرض التفاصيل' : 'View details'}</button>
                        <button type="button" className="text-[10px] font-bold text-slate-400 hover:text-navy-800">{locale === 'ar' ? 'تنزيل PDF' : 'Download PDF'}</button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
