import {
  Activity,
  AlertTriangle,
  ClipboardList,
  FileHeart,
  FlaskConical,
  Pill,
  ScanLine,
  Stethoscope,
} from 'lucide-react';
import Link from 'next/link';
import { getPatientChart } from '@nabd/core';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requirePatient } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatCard, StatusBadge } from '@/components/portal/ui';
import { PrintButton } from '@/components/portal/print-button';
import { SecureFileManager } from '@/components/portal/secure-file-manager';

export default async function PatientRecordsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { patientProfileId } = await requirePatient('/patient/records');
  const chart = await getPatientChart(patientProfileId);
  const timeZone = 'Asia/Aden';

  const counts = {
    encounters: chart.encounters.length,
    prescriptions: chart.prescriptions.length,
    labs: chart.labs.length,
    imaging: chart.imaging.length,
  };

  return (
    <div className="print-root space-y-5">
      <PageHeader
        title={ar ? 'ملفي الصحي' : 'My health record'}
        subtitle={ar ? 'السجل الكامل من المؤسسات التي لديها ملف لك. تظهر الزيارات الموقعة فقط.' : 'The full record from organizations where you have a file. Only signed visits are shown.'}
        action={<div className="no-print flex flex-wrap gap-2"><PrintButton locale={locale} /><Link href="/patient/timeline" className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 px-3 text-[10px] font-bold text-navy-800"><Activity className="h-3.5 w-3.5" />{ar ? 'عرض الخط الزمني' : 'View timeline'}</Link></div>}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={ar ? 'زيارات موقعة' : 'Signed visits'} value={counts.encounters} tone="emerald" icon={<Stethoscope className="h-4 w-4" />} />
        <StatCard label={ar ? 'وصفات' : 'Prescriptions'} value={counts.prescriptions} tone="violet" icon={<Pill className="h-4 w-4" />} />
        <StatCard label={ar ? 'تحاليل' : 'Lab orders'} value={counts.labs} tone="blue" icon={<FlaskConical className="h-4 w-4" />} />
        <StatCard label={ar ? 'أشعة' : 'Imaging'} value={counts.imaging} tone="amber" icon={<ScanLine className="h-4 w-4" />} />
      </div>

      <SecureFileManager
        locale={locale}
        endpoint="/api/v1/me/documents"
        title={ar ? 'مستنداتي وتقارير المختبر' : 'My documents & lab reports'}
        typeField="kind"
        typeOptions={[
          { value: 'DOCUMENT', labelAr: 'مستند صحي', labelEn: 'Health document' },
          { value: 'LAB_REPORT', labelAr: 'تقرير مختبر', labelEn: 'Lab report' },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title={ar ? 'الحساسية' : 'Allergies'}>
          {chart.allergies.length ? (
            <ul className="space-y-2">
              {chart.allergies.map((item) => (
                <li key={item.id} className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50/50 p-2.5">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                  <div>
                    <p className="text-[11px] font-bold text-rose-900">{item.substance}</p>
                    <p className="text-[9px] text-rose-600">{[item.reaction, item.severity].filter(Boolean).join(' · ') || (ar ? 'مسجلة' : 'Recorded')}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا توجد حساسية مسجلة' : 'No recorded allergies'}</p>}
        </Panel>
        <Panel title={ar ? 'الأمراض المزمنة' : 'Conditions'}>
          {chart.conditions.length ? (
            <ul className="space-y-2">
              {chart.conditions.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 p-2.5">
                  <span className="text-[11px] font-bold text-navy-900">{item.name}</span>
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[8px] font-bold text-amber-700">{item.status}</span>
                </li>
              ))}
            </ul>
          ) : <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا توجد أمراض مسجلة' : 'No recorded conditions'}</p>}
        </Panel>
        <Panel title={ar ? 'الأدوية الحالية' : 'Current medications'}>
          {chart.medications.length ? (
            <ul className="space-y-2">
              {chart.medications.map((item) => (
                <li key={item.id} className="rounded-xl border border-slate-100 p-2.5">
                  <p className="text-[11px] font-bold text-navy-900">{item.name}</p>
                  <p className="text-[9px] text-slate-500">{[item.dose, item.frequency, item.route].filter(Boolean).join(' · ') || (ar ? 'بدون تفاصيل' : 'No details')}</p>
                </li>
              ))}
            </ul>
          ) : <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا توجد أدوية مسجلة' : 'No recorded medications'}</p>}
        </Panel>
      </div>

      <Panel title={ar ? 'الزيارات السريرية' : 'Clinical visits'}>
        {chart.encounters.length ? (
          <div className="space-y-3">
            {chart.encounters.map((encounter) => (
              <details key={encounter.id} className="group rounded-xl border border-slate-200 open:bg-slate-50/40">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-3">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><Stethoscope className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-navy-900">{encounter.doctorProfile.user.name}</p>
                    <p className="text-[9px] text-slate-500">{encounter.organization.name} · {encounter.signedAt ? formatDateInZone(encounter.signedAt, timeZone, locale) : ''}</p>
                  </div>
                  <StatusBadge status={encounter.status} locale={locale} />
                </summary>
                <div className="grid gap-3 border-t border-slate-100 p-3 text-[10px] sm:grid-cols-2">
                  {[
                    { label: ar ? 'الشكوى' : 'Complaint', value: encounter.chiefComplaint },
                    { label: ar ? 'التقييم' : 'Assessment', value: encounter.assessment },
                    { label: ar ? 'الخطة' : 'Plan', value: encounter.plan },
                    { label: ar ? 'التشخيص' : 'Diagnosis', value: encounter.diagnoses.map((item) => item.description).join(' · ') },
                  ].map((field) => field.value ? (
                    <div key={field.label} className="rounded-lg bg-white p-2.5 ring-1 ring-slate-100">
                      <p className="text-[9px] font-bold text-slate-400">{field.label}</p>
                      <p className="mt-1 leading-6 text-navy-800">{field.value}</p>
                    </div>
                  ) : null)}
                </div>
              </details>
            ))}
          </div>
        ) : (
          <EmptyState icon={<FileHeart className="h-5 w-5" />} title={ar ? 'لا توجد زيارات موقعة' : 'No signed visits'} body={ar ? 'تظهر الزيارة بعد أن يوقعها الطبيب.' : 'A visit appears after the doctor signs it.'} />
        )}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={ar ? 'الوصفات الطبية' : 'Prescriptions'}>
          {chart.prescriptions.length ? (
            <div className="space-y-2">
              {chart.prescriptions.map((prescription) => (
                <div key={prescription.id} className="rounded-xl border border-slate-100 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold text-navy-900">{prescription.organization.name}</p>
                    <StatusBadge status={prescription.status} locale={locale} />
                  </div>
                  <p className="text-[9px] text-slate-400">{formatDateInZone(prescription.createdAt, timeZone, locale)}</p>
                  <ul className="mt-2 space-y-1">
                    {prescription.items.map((item) => (
                      <li key={item.id} className="flex items-center gap-1.5 text-[10px] text-slate-600"><Pill className="h-3 w-3 text-violet-400" />{item.medicationName}{item.dose ? ` · ${item.dose}` : ''}{item.frequency ? ` · ${item.frequency}` : ''}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : <EmptyState icon={<Pill className="h-5 w-5" />} title={ar ? 'لا توجد وصفات' : 'No prescriptions'} />}
        </Panel>

        <Panel title={ar ? 'المختبر والأشعة' : 'Labs & imaging'}>
          <div className="space-y-2">
            {chart.labs.map((lab) => (
              <div key={lab.id} className="rounded-xl border border-slate-100 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-navy-900"><FlaskConical className="h-3.5 w-3.5 text-blue-500" />{lab.organization.name}</p>
                  <StatusBadge status={lab.status} locale={locale} />
                </div>
                <p className="text-[9px] text-slate-400">{formatDateInZone(lab.orderedAt, timeZone, locale)}</p>
                {lab.results.length ? (
                  <ul className="mt-1.5 space-y-1">
                    {lab.results.map((result) => (
                      <li key={result.id} className="flex justify-between gap-2 text-[10px]"><span className="text-slate-600">{result.testName}</span><span className="font-bold text-navy-800">{result.value} {result.unit}</span></li>
                    ))}
                  </ul>
                ) : <p className="mt-1 text-[9px] text-slate-400">{ar ? 'بانتظار النتيجة' : 'Awaiting result'}</p>}
              </div>
            ))}
            {chart.imaging.map((image) => (
              <div key={image.id} className="rounded-xl border border-slate-100 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold text-navy-900"><ScanLine className="h-3.5 w-3.5 text-amber-500" />{image.modality} · {image.bodyPart}</p>
                  <StatusBadge status={image.status} locale={locale} />
                </div>
                <p className="text-[9px] text-slate-400">{image.organization.name} · {formatDateInZone(image.orderedAt, timeZone, locale)}</p>
                {image.results[0] ? <p className="mt-1 text-[10px] leading-5 text-slate-600">{image.results[0].impression || image.results[0].findings}</p> : <p className="mt-1 text-[9px] text-slate-400">{ar ? 'بانتظار التقرير' : 'Awaiting report'}</p>}
              </div>
            ))}
            {!chart.labs.length && !chart.imaging.length ? <EmptyState icon={<ClipboardList className="h-5 w-5" />} title={ar ? 'لا توجد طلبات مختبر أو أشعة' : 'No lab or imaging orders'} /> : null}
          </div>
        </Panel>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[10px] text-slate-500">
        <Activity className="h-3.5 w-3.5 text-blue-500" />
        {ar
          ? 'هذا السجل يعرض البيانات المحفوظة فعليًا. الموافقات تتحكم في مشاركة السجل مع مؤسسة أخرى.'
          : 'This record shows persisted data. Consents control sharing with another organization.'}
      </div>
    </div>
  );
}
