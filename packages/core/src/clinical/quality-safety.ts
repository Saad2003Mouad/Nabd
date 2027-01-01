import type { ClinicalText } from './types';

export type QualityIndicatorKey =
  | 'ENCOUNTER_COMPLETENESS'
  | 'SIGNATURE_TIMELINESS'
  | 'ALLERGY_DOCUMENTATION'
  | 'ABNORMAL_LAB_FOLLOW_UP'
  | 'PRESCRIPTION_COMPLETENESS'
  | 'BREAK_GLASS_REVIEW';

export type QualityIndicatorStatus = 'good' | 'watch' | 'gap' | 'no-data';

export type QualityIndicator = {
  key: QualityIndicatorKey;
  title: ClinicalText;
  description: ClinicalText;
  numerator: number;
  denominator: number;
  rate: number | null;
  target: number;
  status: QualityIndicatorStatus;
  limitation: ClinicalText;
};

export type QualityGapKind =
  | 'ENCOUNTER_INCOMPLETE'
  | 'SIGNATURE_DELAYED'
  | 'ALLERGY_NOT_RECORDED'
  | 'LAB_FOLLOW_UP_MISSING'
  | 'PRESCRIPTION_INCOMPLETE'
  | 'EMERGENCY_REVIEW_PENDING';

export type QualityGap = {
  id: string;
  kind: QualityGapKind;
  severity: 'high' | 'medium' | 'low';
  patientName: string;
  fileNumber: string;
  occurredAt: string;
  href: string;
  detail: ClinicalText;
};

export type QualitySafetySnapshot = {
  periodDays: number;
  generatedAt: string;
  indicators: QualityIndicator[];
  gaps: QualityGap[];
  counts: {
    signedEncounters: number;
    patientsOnActiveMedication: number;
    abnormalLabResults: number;
    issuedPrescriptions: number;
    breakGlassEvents: number;
  };
  limitations: ClinicalText[];
};

type EncounterRow = {
  id: string;
  organizationPatientId: string;
  patientName: string;
  fileNumber: string;
  createdAt: Date;
  signedAt: Date | null;
  chiefComplaint: string | null;
  assessment: string | null;
  plan: string | null;
};

type MedicationPatientRow = {
  organizationPatientId: string;
  patientName: string;
  fileNumber: string;
  allergyCount: number;
  activeMedicationCount: number;
};

type AbnormalLabRow = {
  id: string;
  organizationPatientId: string;
  patientName: string;
  fileNumber: string;
  testName: string;
  value: string | null;
  unit: string | null;
  flag: string | null;
  resultedAt: Date;
};

type FollowUpRow = {
  organizationPatientId: string;
  signedAt: Date;
};

type PrescriptionRow = {
  id: string;
  organizationPatientId: string;
  patientName: string;
  fileNumber: string;
  issuedAt: Date;
  items: Array<{ dose: string | null; frequency: string | null; durationDays: number | null }>;
};

type EmergencyAccessRow = {
  id: string;
  organizationPatientId: string;
  patientName: string;
  fileNumber: string;
  actorName: string;
  reason: string;
  createdAt: Date;
  reviewedAt: Date | null;
  expiresAt: Date;
};

export type QualitySafetyInput = {
  periodDays: number;
  now?: Date;
  encounters: EncounterRow[];
  medicationPatients: MedicationPatientRow[];
  abnormalLabs: AbnormalLabRow[];
  followUps: FollowUpRow[];
  prescriptions: PrescriptionRow[];
  emergencyAccesses: EmergencyAccessRow[];
};

const DAY = 24 * 60 * 60 * 1_000;

function rate(numerator: number, denominator: number) {
  if (!denominator) return null;
  return Math.round((numerator / denominator) * 1_000) / 1_000;
}

function statusFor(value: number | null, target: number, watch: number): QualityIndicatorStatus {
  if (value === null) return 'no-data';
  if (value >= target) return 'good';
  if (value >= watch) return 'watch';
  return 'gap';
}

function missingEncounterFields(row: EncounterRow) {
  const missing: string[] = [];
  if (!row.chiefComplaint?.trim()) missing.push('chiefComplaint');
  if (!row.assessment?.trim()) missing.push('assessment');
  if (!row.plan?.trim()) missing.push('plan');
  return missing;
}

function withinFollowUp(resultedAt: Date, followUps: FollowUpRow[]) {
  const deadline = resultedAt.getTime() + 7 * DAY;
  return followUps.some(
    (followUp) =>
      followUp.signedAt.getTime() >= resultedAt.getTime() && followUp.signedAt.getTime() <= deadline,
  );
}

/**
 * Deterministic quality and safety indicators from operational records.
 * These are structural/process indicators, not a judgment of clinical
 * appropriateness, and they are explicitly limited to activity recorded in
 * NABD. No composite score is produced.
 */
export function buildQualitySafety(input: QualitySafetyInput): QualitySafetySnapshot {
  const now = input.now ?? new Date();
  const followUpsByPatient = new Map<string, FollowUpRow[]>();
  for (const followUp of input.followUps) {
    const list = followUpsByPatient.get(followUp.organizationPatientId) ?? [];
    list.push(followUp);
    followUpsByPatient.set(followUp.organizationPatientId, list);
  }

  const incompleteEncounters = input.encounters
    .map((row) => ({ row, missing: missingEncounterFields(row) }))
    .filter((item) => item.missing.length > 0);
  const completeEncounters = input.encounters.length - incompleteEncounters.length;

  const signedWithinDay = input.encounters.filter(
    (row) => row.signedAt && row.signedAt.getTime() - row.createdAt.getTime() <= DAY,
  ).length;

  const patientsWithAllergy = input.medicationPatients.filter((row) => row.allergyCount > 0).length;

  const followedUpLabs = input.abnormalLabs.filter((row) =>
    withinFollowUp(row.resultedAt, followUpsByPatient.get(row.organizationPatientId) ?? []),
  ).length;

  const completePrescriptions = input.prescriptions.filter(
    (prescription) =>
      prescription.items.length > 0 &&
      prescription.items.every(
        (item) =>
          Boolean(item.dose?.trim()) &&
          Boolean(item.frequency?.trim()) &&
          Boolean(item.durationDays && item.durationDays > 0),
      ),
  ).length;

  const reviewedBreakGlass = input.emergencyAccesses.filter((row) => Boolean(row.reviewedAt)).length;

  const indicators: QualityIndicator[] = [
    {
      key: 'ENCOUNTER_COMPLETENESS',
      title: { ar: 'اكتمال الزيارة الموقعة', en: 'Signed encounter completeness' },
      description: {
        ar: 'نسبة الزيارات الموقعة التي تحتوي شكوى رئيسية وتقييمًا وخطة مكتوبة.',
        en: 'Share of signed encounters with a chief complaint, assessment, and plan documented.',
      },
      numerator: completeEncounters,
      denominator: input.encounters.length,
      rate: rate(completeEncounters, input.encounters.length),
      target: 0.95,
      status: statusFor(rate(completeEncounters, input.encounters.length), 0.95, 0.85),
      limitation: {
        ar: 'يقيس وجود الحقول فقط، ولا يحكم على دقة المحتوى أو ملاءمته السريرية.',
        en: 'Measures field presence only; it does not judge clinical accuracy or appropriateness.',
      },
    },
    {
      key: 'SIGNATURE_TIMELINESS',
      title: { ar: 'التوقيع خلال 24 ساعة', en: 'Signed within 24 hours' },
      description: {
        ar: 'نسبة الزيارات الموقعة خلال 24 ساعة من بدء المسودة.',
        en: 'Share of signed encounters signed within 24 hours of starting the draft.',
      },
      numerator: signedWithinDay,
      denominator: input.encounters.length,
      rate: rate(signedWithinDay, input.encounters.length),
      target: 0.9,
      status: statusFor(rate(signedWithinDay, input.encounters.length), 0.9, 0.75),
      limitation: {
        ar: 'قد تكون المسودة الطويلة مشروعة، والتأخير لا يعني بالضرورة إهمالًا سريريًا.',
        en: 'A long draft may be legitimate; delay does not necessarily mean clinical neglect.',
      },
    },
    {
      key: 'ALLERGY_DOCUMENTATION',
      title: { ar: 'تسجيل الحساسية قبل الأدوية', en: 'Allergy record for medicated patients' },
      description: {
        ar: 'نسبة المرضى الذين لديهم دواء نشط ومسجل لديهم سجل حساسية واحد على الأقل.',
        en: 'Share of patients with an active medicine who have at least one allergy record.',
      },
      numerator: patientsWithAllergy,
      denominator: input.medicationPatients.length,
      rate: rate(patientsWithAllergy, input.medicationPatients.length),
      target: 0.9,
      status: statusFor(rate(patientsWithAllergy, input.medicationPatients.length), 0.9, 0.75),
      limitation: {
        ar: 'غياب السجل قد يعني عدم وجود حساسية معروفة، وليس بالضرورة نقصًا في الرعاية. لا توجد حاليًا حالة "لا توجد حساسية معروفة" منفصلة.',
        en: 'An absent record may mean no known allergy rather than missing care. There is currently no separate "no known allergies" flag.',
      },
    },
    {
      key: 'ABNORMAL_LAB_FOLLOW_UP',
      title: { ar: 'متابعة النتائج غير الطبيعية', en: 'Abnormal lab follow-up' },
      description: {
        ar: 'نسبة النتائج غير الطبيعية التي تبعها طبيب بزيارة موقعة خلال 7 أيام في نفس المؤسسة.',
        en: 'Share of abnormal results followed by a signed clinician encounter within 7 days in the same organization.',
      },
      numerator: followedUpLabs,
      denominator: input.abnormalLabs.length,
      rate: rate(followedUpLabs, input.abnormalLabs.length),
      target: 0.95,
      status: statusFor(rate(followedUpLabs, input.abnormalLabs.length), 0.95, 0.8),
      limitation: {
        ar: 'المتابعة قد تحدث خارج NABD أو في مؤسسة أخرى؛ الغياب هنا ليس دليلًا على عدم المتابعة.',
        en: 'Follow-up may occur outside NABD or at another organization; absence here is not proof of missed care.',
      },
    },
    {
      key: 'PRESCRIPTION_COMPLETENESS',
      title: { ar: 'اكتمال الوصفات', en: 'Prescription completeness' },
      description: {
        ar: 'نسبة الوصفات الصادرة التي تحتوي كل بند منها على جرعة وتكرار ومدة.',
        en: 'Share of issued prescriptions where every item has a dose, frequency, and duration.',
      },
      numerator: completePrescriptions,
      denominator: input.prescriptions.length,
      rate: rate(completePrescriptions, input.prescriptions.length),
      target: 0.95,
      status: statusFor(rate(completePrescriptions, input.prescriptions.length), 0.95, 0.85),
      limitation: {
        ar: 'الحقول المكتملة لا تضمن صحة الجرعة أو ملاءمتها للمريض.',
        en: 'Complete fields do not guarantee the dose is correct or appropriate for the patient.',
      },
    },
    {
      key: 'BREAK_GLASS_REVIEW',
      title: { ar: 'مراجعة الوصول الطارئ', en: 'Break-glass review' },
      description: {
        ar: 'نسبة حالات الوصول الطارئ التي راجعتها إدارة المؤسسة بعد الاستخدام.',
        en: 'Share of break-glass access events reviewed by organization administration after use.',
      },
      numerator: reviewedBreakGlass,
      denominator: input.emergencyAccesses.length,
      rate: rate(reviewedBreakGlass, input.emergencyAccesses.length),
      target: 1,
      status: statusFor(rate(reviewedBreakGlass, input.emergencyAccesses.length), 1, 0.8),
      limitation: {
        ar: 'يشمل فقط حالات الطوارئ المسجلة في NABD، ولا يقيس ملاءمة قرار الوصول نفسه.',
        en: 'Covers only break-glass events recorded in NABD; it does not judge whether access itself was appropriate.',
      },
    },
  ];

  const gaps: QualityGap[] = [];

  for (const item of incompleteEncounters) {
    gaps.push({
      id: `encounter:${item.row.id}`,
      kind: 'ENCOUNTER_INCOMPLETE',
      severity: item.missing.includes('plan') || item.missing.includes('assessment') ? 'high' : 'medium',
      patientName: item.row.patientName,
      fileNumber: item.row.fileNumber,
      occurredAt: (item.row.signedAt ?? item.row.createdAt).toISOString(),
      href: `/org/patients/${item.row.organizationPatientId}`,
      detail: {
        ar: `زيارة موقعة ناقصة: ${item.missing
          .map((field) => (field === 'chiefComplaint' ? 'الشكوى' : field === 'assessment' ? 'التقييم' : 'الخطة'))
          .join('، ')}`,
        en: `Signed encounter missing: ${item.missing
          .map((field) => (field === 'chiefComplaint' ? 'complaint' : field === 'assessment' ? 'assessment' : 'plan'))
          .join(', ')}`,
      },
    });
  }

  for (const row of input.encounters) {
    if (!row.signedAt) continue;
    const delay = row.signedAt.getTime() - row.createdAt.getTime();
    if (delay > DAY) {
      const hours = Math.floor(delay / (60 * 60 * 1_000));
      gaps.push({
        id: `signature:${row.id}`,
        kind: 'SIGNATURE_DELAYED',
        severity: delay > 3 * DAY ? 'medium' : 'low',
        patientName: row.patientName,
        fileNumber: row.fileNumber,
        occurredAt: row.signedAt.toISOString(),
        href: `/org/patients/${row.organizationPatientId}`,
        detail: {
          ar: `وُقعت بعد ${hours} ساعة من بدء المسودة`,
          en: `Signed ${hours} hours after the draft started`,
        },
      });
    }
  }

  for (const row of input.medicationPatients) {
    if (row.allergyCount === 0) {
      gaps.push({
        id: `allergy:${row.organizationPatientId}`,
        kind: 'ALLERGY_NOT_RECORDED',
        severity: 'medium',
        patientName: row.patientName,
        fileNumber: row.fileNumber,
        occurredAt: now.toISOString(),
        href: `/org/patients/${row.organizationPatientId}`,
        detail: {
          ar: `${row.activeMedicationCount} دواء نشط بدون سجل حساسية`,
          en: `${row.activeMedicationCount} active medicine(s) without an allergy record`,
        },
      });
    }
  }

  for (const row of input.abnormalLabs) {
    if (withinFollowUp(row.resultedAt, followUpsByPatient.get(row.organizationPatientId) ?? [])) continue;
    gaps.push({
      id: `lab:${row.id}`,
      kind: 'LAB_FOLLOW_UP_MISSING',
      severity: row.flag === 'CRITICAL' || row.flag === 'HH' || row.flag === 'LL' ? 'high' : 'medium',
      patientName: row.patientName,
      fileNumber: row.fileNumber,
      occurredAt: row.resultedAt.toISOString(),
      href: `/org/patients/${row.organizationPatientId}`,
      detail: {
        ar: `${row.testName}: ${row.value ?? '—'} ${row.unit ?? ''} (${row.flag ?? 'غير طبيعي'}) بدون زيارة موقعة خلال 7 أيام`,
        en: `${row.testName}: ${row.value ?? '—'} ${row.unit ?? ''} (${row.flag ?? 'abnormal'}) without a signed encounter within 7 days`,
      },
    });
  }

  for (const row of input.prescriptions) {
    const incompleteItems = row.items.filter(
      (item) =>
        !item.dose?.trim() || !item.frequency?.trim() || !item.durationDays || item.durationDays <= 0,
    );
    if (!row.items.length || incompleteItems.length) {
      gaps.push({
        id: `prescription:${row.id}`,
        kind: 'PRESCRIPTION_INCOMPLETE',
        severity: incompleteItems.length ? 'medium' : 'high',
        patientName: row.patientName,
        fileNumber: row.fileNumber,
        occurredAt: row.issuedAt.toISOString(),
        href: `/org/patients/${row.organizationPatientId}`,
        detail: {
          ar: !row.items.length ? 'وصفة صادرة بدون بنود' : `${incompleteItems.length} بند ناقص الجرعة أو التكرار أو المدة`,
          en: !row.items.length ? 'Issued prescription has no items' : `${incompleteItems.length} item(s) missing dose, frequency, or duration`,
        },
      });
    }
  }

  for (const row of input.emergencyAccesses) {
    if (!row.reviewedAt) {
      gaps.push({
        id: `break-glass:${row.id}`,
        kind: 'EMERGENCY_REVIEW_PENDING',
        severity: row.expiresAt.getTime() < now.getTime() ? 'high' : 'low',
        patientName: row.patientName,
        fileNumber: row.fileNumber,
        occurredAt: row.createdAt.toISOString(),
        href: '/org/emergency-access',
        detail: {
          ar: `وصول طارئ بواسطة ${row.actorName} لم تتم مراجعته`,
          en: `Break-glass access by ${row.actorName} is unreviewed`,
        },
      });
    }
  }

  const severityRank: Record<QualityGap['severity'], number> = { high: 0, medium: 1, low: 2 };
  gaps.sort((a, b) => {
    const bySeverity = severityRank[a.severity] - severityRank[b.severity];
    if (bySeverity !== 0) return bySeverity;
    return new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime();
  });

  return {
    periodDays: input.periodDays,
    generatedAt: now.toISOString(),
    indicators,
    gaps: gaps.slice(0, 25),
    counts: {
      signedEncounters: input.encounters.length,
      patientsOnActiveMedication: input.medicationPatients.length,
      abnormalLabResults: input.abnormalLabs.length,
      issuedPrescriptions: input.prescriptions.length,
      breakGlassEvents: input.emergencyAccesses.length,
    },
    limitations: [
      {
        ar: 'هذه مؤشرات إجرائية مبنية على ما سُجل في NABD فقط، وليست تقييمًا لجودة الرعاية السريرية أو التشخيص.',
        en: 'These are process indicators based only on what was recorded in NABD; they are not a judgment of clinical care quality or diagnosis.',
      },
      {
        ar: 'لا توجد درجة جودة مركبة. كل مؤشر يُعرض مع مقامه وحدوده لتجنب الاستنتاجات المضللة.',
        en: 'There is no composite quality score. Each indicator is shown with its denominator and limitations to avoid misleading conclusions.',
      },
      {
        ar: 'المقاييس ليست معايَرَة ضد معايير وطنية أو دولية، ويجب اعتمادها من لجنة الجودة السريرية قبل الاستخدام التعاقدي.',
        en: 'The thresholds are not calibrated against national or international standards and require clinical quality committee approval before contractual use.',
      },
    ],
  };
}
