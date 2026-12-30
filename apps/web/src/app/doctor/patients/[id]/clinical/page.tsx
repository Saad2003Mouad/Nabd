import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Calculator,
  FileHeart,
  FlaskConical,
  HeartPulse,
  Microscope,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Minus,
} from 'lucide-react';
import { prisma } from '@nabd/db';
import {
  buildClinicalIntelligence,
  calculatorCategories,
  calculatorRegistryVersionUsable,
  formatDateInZone,
  getPatientChart,
  listCalculators,
  loadApprovedLabKnowledge,
  loadApprovedMedicationKnowledge,
  writeAudit,
  type ClinicalAlert,
  type LabTrend,
} from '@nabd/core';
import { cn } from '@nabd/ui-web';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { EmptyState, InfoRow, Panel, StatCard } from '@/components/portal/ui';
import { ClinicalWorkbench, type SavedCalculationView } from '@/components/portal/clinical-workbench';
import { MedicationSafetyCheck } from '@/components/portal/medication-safety-check';
import { LabTrendChart } from '@/components/portal/charts';

const severityTone = {
  high: 'border-rose-200 bg-rose-50',
  moderate: 'border-amber-200 bg-amber-50',
  low: 'border-blue-200 bg-blue-50',
  info: 'border-slate-200 bg-slate-50',
} as const;

const severityDot = {
  high: 'bg-rose-500',
  moderate: 'bg-amber-500',
  low: 'bg-blue-500',
  info: 'bg-slate-400',
} as const;

const categoryLabel = {
  ALLERGY: { ar: 'حساسية', en: 'Allergy' },
  DUPLICATE: { ar: 'تكرار', en: 'Duplicate' },
  INTERACTION: { ar: 'تفاعل', en: 'Interaction' },
  SAFETY_RULE: { ar: 'قاعدة سلامة', en: 'Safety rule' },
  RENAL: { ar: 'كلى', en: 'Renal' },
  HEPATIC: { ar: 'كبد', en: 'Hepatic' },
  PREGNANCY: { ar: 'حمل', en: 'Pregnancy' },
  LACTATION: { ar: 'رضاعة', en: 'Lactation' },
  PEDIATRIC: { ar: 'أطفال', en: 'Pediatric' },
  DOSE_LIMIT: { ar: 'حد الجرعة', en: 'Dose limit' },
  CONTRAINDICATION: { ar: 'مانع استعمال', en: 'Contraindication' },
  LAB: { ar: 'مختبر', en: 'Lab' },
  GAP: { ar: 'توثيق', en: 'Documentation' },
  RISK: { ar: 'خطورة', en: 'Risk' },
} as const;

const labStatusTone = {
  CRITICAL: 'bg-rose-100 text-rose-800',
  HIGH: 'bg-amber-100 text-amber-800',
  LOW: 'bg-blue-100 text-blue-800',
  NORMAL: 'bg-emerald-100 text-emerald-800',
  UNKNOWN: 'bg-slate-100 text-slate-600',
} as const;

function alertCard(alert: ClinicalAlert, locale: 'ar' | 'en') {
  return (
    <div key={alert.key} className={cn('rounded-xl border p-3', severityTone[alert.severity])}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[10px] font-bold text-navy-900">
          <span className={cn('h-1.5 w-1.5 rounded-full', severityDot[alert.severity])} />
          {alert.title[locale]}
        </p>
        <span className="rounded-full bg-white/70 px-2 py-0.5 text-[8px] font-bold text-slate-600">
          {categoryLabel[alert.category][locale]}
        </span>
      </div>
      <p className="mt-1.5 text-[9px] leading-5 text-slate-700">{alert.detail[locale]}</p>
      <p className="mt-1 text-[9px] font-semibold leading-5 text-navy-800">{alert.recommendation[locale]}</p>
      {alert.source ? <p className="mt-1 text-[8px] text-slate-400">{alert.sourceUrl ? <a href={alert.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">{alert.source[locale]}</a> : alert.source[locale]}</p> : null}
    </div>
  );
}

function directionIcon(trend: LabTrend) {
  if (trend.direction === 'UP') return <TrendingUp className="h-3.5 w-3.5 text-amber-600" />;
  if (trend.direction === 'DOWN') return <TrendingDown className="h-3.5 w-3.5 text-blue-600" />;
  if (trend.direction === 'STABLE') return <Minus className="h-3.5 w-3.5 text-slate-400" />;
  return <Activity className="h-3.5 w-3.5 text-slate-300" />;
}

export default async function DoctorPatientClinicalPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { user, doctorProfileId } = await requireDoctor('/doctor/patients');
  const { id } = await params;
  const query = await searchParams;
  const requestedOrganization = typeof query.organization === 'string' ? query.organization : undefined;

  const profile = await prisma.patientProfile.findUnique({
    where: { id },
    include: { user: { select: { name: true, phone: true } } },
  });
  if (!profile) notFound();

  const practices = await prisma.organizationPatient.findMany({
    where: { patientProfileId: id, organization: { doctorOrganizations: { some: { doctorProfileId, status: 'ACTIVE' } } } },
    include: { organization: { select: { id: true, name: true, timezone: true } } },
    orderBy: { updatedAt: 'desc' },
  });

  const practice = practices.find((item) => item.organizationId === requestedOrganization) ?? practices[0];
  if (!practice) notFound();

  const hasRelationship = await prisma.appointment.findFirst({
    where: { doctorProfileId, organizationPatient: { patientProfileId: id, organizationId: practice.organizationId } },
    select: { id: true },
  });
  if (!hasRelationship) notFound();

  const [chart, savedRows, knowledge, labKnowledge, approvedCalculatorVersions] = await Promise.all([
    getPatientChart(id, practice.organizationId, user.id),
    prisma.clinicalCalculation.findMany({
      where: { patientProfileId: id, organizationId: practice.organizationId },
      orderBy: { createdAt: 'desc' },
      take: 25,
      select: {
        id: true,
        calculatorId: true,
        title: true,
        category: true,
        inputs: true,
        output: true,
        encounterId: true,
        createdAt: true,
        doctorProfile: { select: { user: { select: { name: true } } } },
      },
    }),
    loadApprovedMedicationKnowledge(prisma),
    loadApprovedLabKnowledge(prisma),
    prisma.clinicalCalculatorVersion.findMany({
      where: { reviewStatus: 'APPROVED', reviewedAt: { not: null }, publishedAt: { not: null } },
      select: {
        version: true,
        reviewStatus: true,
        reviewedAt: true,
        publishedAt: true,
        effectiveAt: true,
        expiresAt: true,
        calculator: { select: { code: true } },
      },
    }),
  ]);

  await writeAudit({
    organizationId: practice.organizationId,
    actorUserId: user.id,
    action: 'clinical.intelligence.viewed',
    entity: 'PatientProfile',
    entityId: id,
    metadata: { source: 'doctor_portal', savedCalculations: savedRows.length },
  });

  const intelligence = buildClinicalIntelligence({
    patient: {
      id: profile.id,
      name: profile.user.name,
      dateOfBirth: profile.dateOfBirth,
      gender: profile.gender,
      bloodType: profile.bloodType,
    },
    chart: {
      allergies: chart.allergies,
      conditions: chart.conditions,
      medications: chart.medications,
      prescriptions: chart.prescriptions,
      labs: chart.labs,
      encounters: chart.encounters,
    },
    knowledge,
    labKnowledge,
    organizationId: practice.organizationId,
  });

  const approvedCalculatorKeys = new Set(
    approvedCalculatorVersions
      .filter((row) => row.calculator?.code && calculatorRegistryVersionUsable(row))
      .map((row) => `${row.calculator.code}:${row.version}`),
  );
  const allCalculators = listCalculators();
  const calculators = allCalculators.filter((calculator) => approvedCalculatorKeys.has(`${calculator.id}:${calculator.version}`));
  const availableCategories = new Set(calculators.map((calculator) => calculator.category));
  const categories = calculatorCategories().filter((category) => availableCategories.has(category.id));
  const titleFor = new Map(allCalculators.map((calculator) => [calculator.id, calculator.title]));

  const saved: SavedCalculationView[] = savedRows.map((row) => ({
    id: row.id,
    calculatorId: row.calculatorId,
    title: titleFor.get(row.calculatorId)?.[locale] ?? row.title,
    category: row.category,
    inputs: (row.inputs ?? {}) as Record<string, unknown>,
    output: row.output as unknown as SavedCalculationView['output'],
    encounterId: row.encounterId,
    createdAt: row.createdAt.toISOString(),
    doctorName: row.doctorProfile.user.name,
  }));

  const age = profile.dateOfBirth
    ? Math.floor((Date.now() - profile.dateOfBirth.getTime()) / (365.25 * 24 * 60 * 60_000))
    : null;
  const patientDefaults: Record<string, string | number | boolean> = {};
  if (age !== null) patientDefaults.age = age;
  if (profile.gender === 'MALE') patientDefaults.sex = 'male';
  if (profile.gender === 'FEMALE') patientDefaults.sex = 'female';

  const encounters = chart.encounters
    .filter((encounter) => encounter.status === 'SIGNED' && encounter.doctorProfileId === doctorProfileId)
    .map((encounter) => ({
      id: encounter.id,
      label: `${formatDateInZone(encounter.signedAt ?? encounter.createdAt, practice.organization.timezone, locale)} · ${encounter.chiefComplaint || (ar ? 'زيارة سريرية' : 'Clinical visit')}`,
    }));

  const highAlerts = intelligence.alerts.filter((alert) => alert.severity === 'high').length;
  const labTrends = intelligence.labs.trends.filter((trend) => trend.points.length > 1 || trend.status !== 'NORMAL').slice(0, 20);
  const safety = intelligence.medicationSafety;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
        <Link href="/doctor/patients" className="hover:text-navy-800">{ar ? 'المرضى' : 'Patients'}</Link>
        <span>/</span>
        <Link href={`/doctor/patients/${id}?organization=${practice.organizationId}`} className="hover:text-navy-800">{profile.user.name}</Link>
        <span>/</span>
        <span className="text-slate-600">{ar ? 'الذكاء السريري' : 'Clinical intelligence'}</span>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-blue-600 rtl:tracking-normal">
              <Sparkles className="h-3.5 w-3.5" /> {ar ? 'الذكاء السريري' : 'Clinical intelligence'}
            </p>
            <h1 className="mt-1 text-xl font-extrabold text-navy-900">{profile.user.name}</h1>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {practice.fileNumber} · {age !== null ? `${age} ${ar ? 'سنة' : 'yrs'}` : ar ? 'العمر غير محدد' : 'Age not recorded'}
              {profile.bloodType ? ` · ${profile.bloodType}` : ''} · {age !== null && age < 18 ? (ar ? 'حسابات البالغين لا تنطبق تلقائيًا' : 'Adult calculators do not automatically apply') : ar ? 'دعم قرار للبالغين وفق القيود الموضحة' : 'Adult decision support within stated limits'}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[10px] text-slate-500">
              <span className="flex items-center gap-1"><Building2 className="h-3 w-3" />{practice.organization.name}</span>
              <span className="flex items-center gap-1"><ShieldCheck className="h-3 w-3 text-emerald-500" />{ar ? 'قراءة بموجب علاقة علاجية وموافقات المريض' : 'Read under clinical relationship and patient consent'}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {practices.map((item) => (
              <Link
                key={item.organization.id}
                href={`/doctor/patients/${id}/clinical?organization=${item.organization.id}`}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[9px] font-bold ring-1',
                  item.organizationId === practice.organizationId ? 'bg-navy-900 text-white ring-navy-900' : 'bg-white text-slate-600 ring-slate-200',
                )}
              >
                <Building2 className="h-3 w-3" /> {item.organization.name}
              </Link>
            ))}
            <Link
              href={`/doctor/patients/${id}?organization=${practice.organizationId}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-blue-600 px-3 text-[9px] font-bold text-white"
            >
              <FileHeart className="h-3 w-3" /> {ar ? 'الملف الكامل' : 'Full chart'}
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard label={ar ? 'أدوية نشطة' : 'Active medicines'} value={intelligence.counts.activeMedications} icon={<ShieldAlert className="h-4 w-4" />} tone="violet" />
        <StatCard label={ar ? 'تشخيصات نشطة' : 'Active conditions'} value={intelligence.counts.activeConditions} icon={<HeartPulse className="h-4 w-4" />} tone="blue" />
        <StatCard label={ar ? 'حساسيات مسجلة' : 'Allergies'} value={intelligence.counts.allergies} icon={<AlertTriangle className="h-4 w-4" />} tone="amber" />
        <StatCard label={ar ? 'تحاليل خارج النطاق' : 'Out-of-range labs'} value={intelligence.counts.abnormalLabs} icon={<FlaskConical className="h-4 w-4" />} tone="rose" />
        <StatCard
          label={ar ? 'تنبيهات عالية' : 'High alerts'}
          value={highAlerts}
          hint={intelligence.counts.criticalLabs ? (ar ? `${intelligence.counts.criticalLabs} نتيجة حرجة` : `${intelligence.counts.criticalLabs} critical results`) : undefined}
          icon={<Microscope className="h-4 w-4" />}
          tone={highAlerts ? 'rose' : 'emerald'}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-4">
          <Panel
            title={ar ? 'تنبيهات دعم القرار' : 'Decision support alerts'}
            action={<span className="rounded-full bg-slate-100 px-2 py-0.5 text-[8px] font-bold text-slate-500">{intelligence.alerts.length}</span>}
          >
            {intelligence.alerts.length ? (
              <div className="max-h-[540px] space-y-2 overflow-y-auto pe-1">
                {intelligence.alerts.map((alert) => alertCard(alert, locale))}
              </div>
            ) : (
              <EmptyState
                icon={<ShieldCheck className="h-5 w-5" />}
                title={ar ? 'لا تنبيهات من القواعد الحالية' : 'No alerts from the current rules'}
                body={ar ? 'غياب التنبيه لا يعني انعدام الخطر. راجع المريض والأدوية والتحاليل سريريًا.' : 'Absence of an alert does not mean absence of risk. Review the patient, medicines, and labs clinically.'}
              />
            )}
            <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[9px] leading-5 text-slate-500">
              {ar
                ? 'هذه تنبيهات دعم قرار مبنية على البيانات المسجلة، وليست تشخيصًا أو أمرًا علاجيًا. كل تنبيه يحتاج مراجعة الطبيب.'
                : 'These are decision-support alerts based on recorded data, not a diagnosis or treatment order. Every alert requires clinician review.'}
            </p>
          </Panel>

          <Panel
            title={ar ? 'السلامة الدوائية' : 'Medication safety'}
            action={<span className="rounded-full bg-amber-50 px-2 py-0.5 text-[8px] font-bold text-amber-700">{safety.coverage.label[locale]}</span>}
          >
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[8px] font-bold text-slate-400">{ar ? 'الأدوية قيد المراجعة' : 'Medicines reviewed'}</p>
                  <p className="mt-1 text-lg font-extrabold tabular-nums text-navy-900">{safety.activeTherapies}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[8px] font-bold text-slate-400">eGFR</p>
                  <p className="mt-1 text-lg font-extrabold tabular-nums text-navy-900">{safety.egfr ? `${safety.egfr.value} · ${safety.egfr.stage}` : '—'}</p>
                  <p className="text-[8px] text-slate-400">{safety.egfr?.date ? safety.egfr.date.slice(0, 10) : ar ? 'لا كرياتينين كافٍ' : 'No sufficient creatinine'}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[8px] font-bold text-slate-400">{ar ? 'تنبيهات دوائية' : 'Medication alerts'}</p>
                  <p className="mt-1 text-lg font-extrabold tabular-nums text-navy-900">{safety.checks.length}</p>
                  <p className="text-[8px] text-slate-400">
                    {ar
                      ? `${safety.allergyMatches} حساسية · ${safety.interactionMatches} تفاعل · ${safety.duplicateGroups} تكرار`
                      : `${safety.allergyMatches} allergy · ${safety.interactionMatches} interaction · ${safety.duplicateGroups} duplicate`}
                  </p>
                </div>
              </div>

              {safety.checks.length ? (
                <div className="space-y-2">
                  {safety.checks.map((check) => (
                    <div key={check.key} className={cn('rounded-xl border p-3', severityTone[check.severity])}>
                      <p className="flex items-center gap-1.5 text-[10px] font-bold text-navy-900">
                        <ShieldAlert className="h-3 w-3" /> {check.title[locale]}
                      </p>
                      <p className="mt-1 text-[9px] leading-5 text-slate-700">{check.detail[locale]}</p>
                      <p className="mt-1 text-[9px] font-semibold leading-5 text-navy-800">{check.recommendation[locale]}</p>
                      <p className="mt-1 text-[8px] text-slate-400">{check.sourceUrl ? <a href={check.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">{check.source[locale]}</a> : check.source[locale]}</p>
                      {check.knowledge ? (
                        <div className="mt-1.5 rounded-lg border border-white/60 bg-white/60 p-2 text-[8px] leading-4 text-slate-600">
                          <p><span className="font-bold">{ar ? 'السبب:' : 'Reason:'}</span> {check.knowledge.reason}</p>
                          <p><span className="font-bold">{ar ? 'الاعتماد والمراجعة:' : 'Approval & review:'}</span> {check.knowledge.reviewStatus} · {check.knowledge.reviewedAt.slice(0, 10)}</p>
                          {check.knowledge.evidence.map((evidence) => (
                            <p key={`${evidence.evidenceId}:${evidence.relation}`}>
                              <span className="font-bold">{ar ? 'الدليل:' : 'Evidence:'}</span> {evidence.title} — {[evidence.sourceName, evidence.sourceVersion, evidence.relation, evidence.approvalStatus].filter(Boolean).join(' · ')}
                            </p>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[9px] leading-5 text-emerald-900">
                  <ShieldCheck className="me-1 inline h-3 w-3" />
                  {ar ? 'لم تنطلق قواعد السلامة الحالية على القائمة المسجلة. راجع المرجع الدوائي قبل أي وصف جديد.' : 'No current safety rule fired on the recorded list. Review a drug reference before any new prescription.'}
                </p>
              )}

              <MedicationSafetyCheck locale={locale} patientId={id} organizationId={practice.organizationId} />

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[9px] leading-5 text-amber-950">
                <p className="font-bold">{ar ? 'حدود التغطية — اقرأ قبل الاعتماد' : 'Coverage limits — read before relying on this'}</p>
                <p className="mt-1">{safety.coverage.disclaimer[locale]}</p>
                <p className="mt-1 text-[8px]">
                  {ar
                    ? `${safety.coverage.interactionRuleCount} قاعدة تفاعل معتمدة و${safety.coverage.approvedSafetyRuleCount} قاعدة سلامة معتمدة فقط؛ ${safety.coverage.pendingCandidateCount} مرشحة بانتظار المراجعة و${safety.coverage.excludedUnapprovedRuleCount} مستبعدة. لا تُدّعى التغطية الكاملة.`
                    : `${safety.coverage.interactionRuleCount} approved interaction rule(s) and ${safety.coverage.approvedSafetyRuleCount} approved safety rule(s) only; ${safety.coverage.pendingCandidateCount} pending review and ${safety.coverage.excludedUnapprovedRuleCount} excluded. Full coverage is not claimed.`}
                </p>
              </div>
            </div>
          </Panel>

          <Panel
            title={ar ? 'توجهات نتائج المختبر' : 'Laboratory trends'}
            action={<span className="rounded-full bg-slate-100 px-2 py-0.5 text-[8px] font-bold text-slate-500">{intelligence.labs.numericResults} {ar ? 'قيمة رقمية' : 'numeric values'}</span>}
          >
            <p className="mb-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-[9px] leading-5 text-blue-900">
              {ar
                ? 'تُقارن القيم فقط عند تطابق اسم الفحص والوحدة. الاختلاف بين مختبرات أو وحدات أو نطاقات مرجعية مختلفة قد يعكس اختلاف القياس لا تغيرًا مرضيًا. راجع النطاق المرجعي الخاص بكل مختبر.'
                : 'Values are compared only when the test name and unit match. Differences across laboratories, units, or reference ranges may reflect measurement differences rather than disease change. Review each laboratory’s own reference range.'}
            </p>
            {labTrends.length ? (
              <div className="space-y-2">
                {labTrends.map((trend) => (
                  <div key={trend.key} className="rounded-xl border border-slate-100 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-navy-900">
                          {directionIcon(trend)}
                          {trend.testName}
                          {trend.unit ? <span className="font-mono text-[8px] font-semibold text-slate-400">{trend.unit}</span> : null}
                        </p>
                        <p className="mt-0.5 text-[8px] text-slate-400">
                          {trend.latest.organization ?? (ar ? 'مختبر غير محدد' : 'Laboratory not recorded')} · {trend.latest.at.slice(0, 10)}
                          {trend.referenceRange ? ` · ${ar ? 'النطاق' : 'Range'} ${trend.referenceRange}` : ` · ${ar ? 'لا نطاق مرجعي' : 'No reference range'}`}
                        </p>
                      </div>
                      <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', labStatusTone[trend.status])}>{trend.status}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-1">
                      <div>
                        <p className="text-[8px] font-semibold text-slate-400">{ar ? 'الأحدث' : 'Latest'}</p>
                        <p className="text-base font-extrabold tabular-nums text-navy-900">{trend.latest.raw}{trend.unit ? ` ${trend.unit}` : ''}</p>
                      </div>
                      {trend.previous ? (
                        <div>
                          <p className="text-[8px] font-semibold text-slate-400">{ar ? 'السابق' : 'Previous'}</p>
                          <p className="text-[11px] font-bold tabular-nums text-slate-500">{trend.previous.raw}{trend.unit ? ` ${trend.unit}` : ''} <span className="text-[8px] font-normal">({trend.previous.at.slice(0, 10)})</span></p>
                        </div>
                      ) : null}
                      {trend.deltaPercent !== undefined ? (
                        <p className={cn('ms-auto rounded-full px-2 py-1 text-[8px] font-bold', trend.markedChange ? 'bg-amber-50 text-amber-800' : 'bg-slate-50 text-slate-500')}>
                          {trend.deltaPercent > 0 ? '+' : ''}{trend.deltaPercent}% {ar ? 'تغير' : 'change'}
                        </p>
                      ) : null}
                    </div>
                    {trend.points.length > 1 ? (
                      <LabTrendChart
                        points={trend.points}
                        unit={trend.unit}
                        range={trend.range}
                        testName={trend.testName}
                        locale={locale}
                      />
                    ) : null}
                    {trend.newAbnormal || trend.markedChange ? (
                      <p className="mt-1 text-[8px] font-semibold text-amber-700">
                        {trend.newAbnormal
                          ? (ar ? 'أول مرة خارج النطاق مقارنة بالقياس السابق.' : 'First out-of-range value compared with the previous measurement.')
                          : (ar ? 'تغير ملحوظ؛ تحقق من الوحدة والمختبر والنطاق قبل التفسير.' : 'Marked change; check the unit, laboratory, and range before interpretation.')}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<FlaskConical className="h-5 w-5" />}
                title={ar ? 'لا نتائج مختبر رقمية كافية' : 'Not enough numeric laboratory results'}
                body={ar ? 'تحتاج المقارنة إلى نتائج رقمية بوحدات متطابقة.' : 'Comparison needs numeric results with matching units.'}
              />
            )}
          </Panel>
        </div>

        <div className="space-y-3">
          <Panel title={ar ? 'الملخص السريري' : 'Clinical summary'}>
            <div className="grid gap-x-4">
              <InfoRow label={ar ? 'العمر' : 'Age'} value={age !== null ? `${age} ${ar ? 'سنة' : 'yrs'}` : '—'} />
              <InfoRow label={ar ? 'الجنس' : 'Sex'} value={profile.gender === 'MALE' ? (ar ? 'ذكر' : 'Male') : profile.gender === 'FEMALE' ? (ar ? 'أنثى' : 'Female') : ar ? 'غير محدد' : 'Undisclosed'} />
              <InfoRow label={ar ? 'فصيلة الدم' : 'Blood type'} value={profile.bloodType ?? '—'} />
              <InfoRow label="eGFR" value={intelligence.egfr ? `${intelligence.egfr.value} · ${intelligence.egfr.stage}` : '—'} />
              <InfoRow label={ar ? 'زيارات موقعة' : 'Signed encounters'} value={intelligence.counts.signedEncounters} />
              <InfoRow label={ar ? 'آخر تحديث' : 'Generated'} value={formatDateInZone(intelligence.generatedAt, practice.organization.timezone, locale)} />
            </div>
            {intelligence.egfr ? (
              <p className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[9px] leading-5 text-slate-600">{intelligence.egfr.interpretation[locale]}</p>
            ) : (
              <p className="mt-2 text-[9px] leading-5 text-slate-400">
                {ar ? 'لم يُحسب eGFR لعدم توفر كرياتينين وبيانات عمر وجنس كافية.' : 'eGFR was not calculated because creatinine, age, or sex data were insufficient.'}
              </p>
            )}
          </Panel>

          <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5 text-[9px] leading-5 text-blue-900">
            <p className="flex items-center gap-1.5 font-bold"><Calculator className="h-3.5 w-3.5" />{ar ? 'كيف تعمل الحاسبات؟' : 'How the calculators work?'}</p>
            <p className="mt-1">
              {ar
                ? 'كل حاسبة تعرض المعادلة والمراجع والقيود. تُحفظ المدخلات والنتيجة والنسخة والتاريخ واسم الطبيب في سجل المريض. الحاسبة لا تصدر وصفة ولا تشخّص.'
                : 'Each calculator shows its formula, references, and limits. Inputs, result, version, time, and doctor are saved in the patient record. A calculator does not prescribe or diagnose.'}
            </p>
          </div>

          <Panel title={ar ? 'المرجع والحوكمة' : 'Reference and governance'}>
            <ul className="space-y-2 text-[9px] leading-5 text-slate-500">
              <li className="flex items-start gap-1.5"><ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />{ar ? 'القراءة داخل المؤسسة المختارة ووفق موافقات مشاركة المريض.' : 'Read within the selected organization and patient sharing consents.'}</li>
              <li className="flex items-start gap-1.5"><FileHeart className="mt-0.5 h-3 w-3 shrink-0 text-blue-500" />{ar ? 'كل حساب يُسجل في سجل تدقيق المؤسسة مع هوية الطبيب.' : 'Every calculation is written to the organization audit log with the doctor identity.'}</li>
              <li className="flex items-start gap-1.5"><AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-amber-500" />{ar ? 'المحتوى السريري يحتاج اعتمادًا من مراجعين سريريين قبل الاعتماد السريري الواسع، ولا يغني عن الحكم الطبي.' : 'Clinical content requires clinician sign-off before broad clinical adoption and does not replace clinical judgement.'}</li>
              <li className="flex items-start gap-1.5"><Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-violet-500" />{ar ? 'غياب التنبيه لا يعني انعدام الخطر. لا تشخيص ولا وصف تلقائي.' : 'No alert does not mean no risk. No automatic diagnosis or prescribing.'}</li>
            </ul>
          </Panel>
        </div>
      </div>

      <Panel
        title={ar ? 'منصة الحسابات السريرية' : 'Clinical calculator workbench'}
        action={<Link href="/doctor/clinical" className="inline-flex items-center gap-1 text-[9px] font-bold text-blue-600">{ar ? 'كل الحاسبات' : 'All calculators'} <ArrowRight className="h-3 w-3 rtl:rotate-180" /></Link>}
      >
        <ClinicalWorkbench
          locale={locale}
          patientId={id}
          organizationId={practice.organizationId}
          calculators={calculators}
          categories={categories}
          patientDefaults={patientDefaults}
          encounters={encounters}
          saved={saved}
        />
      </Panel>

      <Link href={`/doctor/patients/${id}?organization=${practice.organizationId}`} className="inline-flex items-center gap-1.5 text-[10px] font-bold text-blue-600">
        <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> {ar ? 'العودة إلى الملف الكامل' : 'Back to the full chart'}
      </Link>
    </div>
  );
}
