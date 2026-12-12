import Link from 'next/link';
import {
  ClipboardList,
  FileHeart,
  FlaskConical,
  Pill,
  ScanLine,
  Stethoscope,
} from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { SignEncounterButton } from '@/components/portal/sign-encounter';
import { EmptyState, PageHeader, Panel, StatCard, StatusBadge } from '@/components/portal/ui';

const TABS = [
  { key: 'encounters', ar: 'الزيارات', en: 'Encounters', icon: Stethoscope },
  { key: 'prescriptions', ar: 'الوصفات', en: 'Prescriptions', icon: Pill },
  { key: 'labs', ar: 'المختبر', en: 'Labs', icon: FlaskConical },
  { key: 'imaging', ar: 'الأشعة', en: 'Imaging', icon: ScanLine },
] as const;

export default async function DoctorEncountersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { doctorProfileId } = await requireDoctor('/doctor/encounters');
  const params = await searchParams;
  const tab = TABS.find((item) => item.key === params.tab)?.key ?? 'encounters';

  const [encounters, prescriptions, labs, imaging] = await Promise.all([
    prisma.clinicalEncounter.findMany({
      where: { doctorProfileId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        organization: { select: { name: true, timezone: true } },
        organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
        diagnoses: { select: { description: true }, take: 3 },
        appointment: { select: { reference: true, startAt: true } },
      },
    }),
    prisma.prescription.findMany({
      where: { doctorProfileId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        organization: { select: { name: true, timezone: true } },
        organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
        items: true,
      },
    }),
    prisma.labOrder.findMany({
      where: { doctorProfileId },
      orderBy: { orderedAt: 'desc' },
      take: 50,
      include: {
        organization: { select: { name: true, timezone: true } },
        organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
        results: true,
      },
    }),
    prisma.imagingOrder.findMany({
      where: { doctorProfileId },
      orderBy: { orderedAt: 'desc' },
      take: 50,
      include: {
        organization: { select: { name: true, timezone: true } },
        organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
        results: true,
      },
    }),
  ]);

  const drafts = encounters.filter((item) => item.status === 'DRAFT').length;
  const activeTab = TABS.find((item) => item.key === tab)!;

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الزيارات والطلبات' : 'Encounters & orders'}
        subtitle={ar ? 'كل ما وثّقته عبر مواقع عملك: زيارات، وصفات، تحاليل، وأشعة.' : 'Everything you documented across your practice locations: encounters, prescriptions, labs, and imaging.'}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={ar ? 'الزيارات' : 'Encounters'} value={encounters.length} hint={`${drafts} ${ar ? 'مسودة' : 'draft'}`} tone="emerald" icon={<Stethoscope className="h-4 w-4" />} />
        <StatCard label={ar ? 'الوصفات' : 'Prescriptions'} value={prescriptions.length} tone="violet" icon={<Pill className="h-4 w-4" />} />
        <StatCard label={ar ? 'طلبات المختبر' : 'Lab orders'} value={labs.length} tone="blue" icon={<FlaskConical className="h-4 w-4" />} />
        <StatCard label={ar ? 'طلبات الأشعة' : 'Imaging orders'} value={imaging.length} tone="amber" icon={<ScanLine className="h-4 w-4" />} />
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5">
        {TABS.map((item) => (
          <Link
            key={item.key}
            href={`/doctor/encounters?tab=${item.key}`}
            className={`inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-[10px] font-bold ${tab === item.key ? 'bg-navy-900 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
          >
            <item.icon className="h-3.5 w-3.5" /> {ar ? item.ar : item.en}
          </Link>
        ))}
      </div>

      {tab === 'encounters' ? (
        encounters.length ? (
          <div className="space-y-3">
            {encounters.map((encounter) => (
              <Panel key={encounter.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${encounter.status === 'SIGNED' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                      <FileHeart className="h-5 w-5" />
                    </span>
                    <div>
                      <Link href={`/doctor/patients/${encounter.organizationPatient.patientProfileId}?organization=${encounter.organizationId}`} className="text-[12px] font-extrabold text-navy-900 hover:text-blue-600">
                        {encounter.organizationPatient.patientProfile.user.name}
                      </Link>
                      <p className="mt-0.5 text-[9px] text-slate-500">
                        {encounter.organization.name} · {formatDateInZone(encounter.signedAt ?? encounter.createdAt, encounter.organization.timezone, locale)}
                        {encounter.appointment ? ` · ${encounter.appointment.reference}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={encounter.status} locale={locale} />
                    {encounter.status !== 'SIGNED' ? <SignEncounterButton encounterId={encounter.id} locale={locale} /> : null}
                  </div>
                </div>
                <div className="mt-3 grid gap-2 text-[10px] sm:grid-cols-2">
                  {[
                    { label: ar ? 'الشكوى' : 'Complaint', value: encounter.chiefComplaint },
                    { label: ar ? 'التشخيص' : 'Diagnosis', value: encounter.diagnoses.map((item) => item.description).join(' · ') },
                    { label: ar ? 'التقييم' : 'Assessment', value: encounter.assessment },
                    { label: ar ? 'الخطة' : 'Plan', value: encounter.plan },
                  ].map((field) => field.value ? (
                    <div key={field.label} className="rounded-xl bg-slate-50 p-2.5">
                      <p className="text-[8px] font-bold text-slate-400">{field.label}</p>
                      <p className="mt-1 leading-5 text-navy-800">{field.value}</p>
                    </div>
                  ) : null)}
                </div>
              </Panel>
            ))}
          </div>
        ) : (
          <Panel><EmptyState icon={<Stethoscope className="h-5 w-5" />} title={ar ? 'لا زيارات موثقة' : 'No documented encounters'} body={ar ? 'تظهر الزيارة هنا عند إنشائها من موعد.' : 'Encounters appear here when created from an appointment.'} /></Panel>
        )
      ) : null}

      {tab === 'prescriptions' ? (
        prescriptions.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {prescriptions.map((prescription) => (
              <Panel key={prescription.id}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-extrabold text-navy-900">{prescription.organizationPatient.patientProfile.user.name}</p>
                    <p className="mt-0.5 text-[9px] text-slate-400">{prescription.organization.name} · {formatDateInZone(prescription.issuedAt ?? prescription.createdAt, prescription.organization.timezone, locale)}</p>
                  </div>
                  <StatusBadge status={prescription.status} locale={locale} />
                </div>
                <ul className="mt-2 space-y-1">
                  {prescription.items.map((item) => (
                    <li key={item.id} className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10px] text-slate-700">
                      <span className="font-bold text-navy-900">{item.medicationName}</span>
                      {item.dose ? ` · ${item.dose}` : ''}{item.frequency ? ` · ${item.frequency}` : ''}{item.durationDays ? ` · ${item.durationDays} ${ar ? 'يوم' : 'days'}` : ''}
                    </li>
                  ))}
                </ul>
              </Panel>
            ))}
          </div>
        ) : <Panel><EmptyState icon={<Pill className="h-5 w-5" />} title={ar ? 'لا وصفات' : 'No prescriptions'} /></Panel>
      ) : null}

      {tab === 'labs' || tab === 'imaging' ? (
        (tab === 'labs' ? labs.length : imaging.length) ? (
          <div className="space-y-2">
            {tab === 'labs'
              ? labs.map((lab) => (
                  <Panel key={lab.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold text-navy-900">{lab.organizationPatient.patientProfile.user.name} <span className="font-normal text-slate-400">· {lab.organization.name}</span></p>
                        <p className="mt-0.5 text-[9px] text-slate-400">{formatDateInZone(lab.orderedAt, lab.organization.timezone, locale)}{lab.priority !== 'ROUTINE' ? ` · ${lab.priority}` : ''}</p>
                      </div>
                      <StatusBadge status={lab.status} locale={locale} />
                    </div>
                    {lab.results.length ? (
                      <div className="mt-2 grid gap-1 sm:grid-cols-2">
                        {lab.results.map((result) => (
                          <p key={result.id} className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-[9px]">
                            <span className="text-slate-500">{result.testName}</span>
                            <span className="font-bold text-navy-800">{result.value} {result.unit}{result.flag ? ` (${result.flag})` : ''}</span>
                          </p>
                        ))}
                      </div>
                    ) : <p className="mt-2 text-[9px] text-slate-400">{ar ? 'بانتظار النتيجة' : 'Awaiting result'}</p>}
                  </Panel>
                ))
              : imaging.map((image) => (
                  <Panel key={image.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold text-navy-900">{image.modality} · {image.bodyPart} <span className="font-normal text-slate-400">— {image.organizationPatient.patientProfile.user.name}</span></p>
                        <p className="mt-0.5 text-[9px] text-slate-400">{image.organization.name} · {formatDateInZone(image.orderedAt, image.organization.timezone, locale)}</p>
                      </div>
                      <StatusBadge status={image.status} locale={locale} />
                    </div>
                    {image.results[0] ? <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-[9px] leading-5 text-slate-600">{image.results[0].impression || image.results[0].findings}</p> : <p className="mt-2 text-[9px] text-slate-400">{ar ? 'بانتظار التقرير' : 'Awaiting report'}</p>}
                  </Panel>
                ))}
          </div>
        ) : (
          <Panel><EmptyState icon={<ClipboardList className="h-5 w-5" />} title={tab === 'labs' ? (ar ? 'لا طلبات مختبر' : 'No lab orders') : (ar ? 'لا طلبات أشعة' : 'No imaging orders')} /></Panel>
        )
      ) : null}

      <p className="text-[9px] text-slate-400">{activeTab.key === 'encounters' ? (ar ? 'الزيارات الموقعة فقط تظهر في سجل المريض.' : 'Only signed encounters appear in the patient record.') : ''}</p>
    </div>
  );
}
