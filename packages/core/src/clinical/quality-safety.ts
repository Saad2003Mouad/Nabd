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
      title: { ar: 'Ø§ÙƒØªÙ…Ø§Ù„ Ø§Ù„Ø²ÙŠØ§Ø±Ø© Ø§Ù„Ù…ÙˆÙ‚Ø¹Ø©', en: 'Signed encounter completeness' },
      description: {
        ar: 'Ù†Ø³Ø¨Ø© Ø§Ù„Ø²ÙŠØ§Ø±Ø§Øª Ø§Ù„Ù…ÙˆÙ‚Ø¹Ø© Ø§Ù„ØªÙŠ ØªØ­ØªÙˆÙŠ Ø´ÙƒÙˆÙ‰ Ø±Ø¦ÙŠØ³ÙŠØ© ÙˆØªÙ‚ÙŠÙŠÙ…Ù‹Ø§ ÙˆØ®Ø·Ø© Ù…ÙƒØªÙˆØ¨Ø©.',
        en: 'Share of signed encounters with a chief complaint, assessment, and plan documented.',
      },
      numerator: completeEncounters,
      denominator: input.encounters.length,
      rate: rate(completeEncounters, input.encounters.length),
      target: 0.95,
      status: statusFor(rate(completeEncounters, input.encounters.length), 0.95, 0.85),
      limitation: {
        ar: 'ÙŠÙ‚ÙŠØ³ ÙˆØ¬ÙˆØ¯ Ø§Ù„Ø­Ù‚ÙˆÙ„ ÙÙ‚Ø·ØŒ ÙˆÙ„Ø§ ÙŠØ­ÙƒÙ… Ø¹Ù„Ù‰ Ø¯Ù‚Ø© Ø§Ù„Ù…Ø­ØªÙˆÙ‰ Ø£Ùˆ Ù…Ù„Ø§Ø¡Ù…ØªÙ‡ Ø§Ù„Ø³Ø±ÙŠØ±ÙŠØ©.',
        en: 'Measures field presence only; it does not judge clinical accuracy or appropriateness.',
      },
    },
    {
      key: 'SIGNATURE_TIMELINESS',
      title: { ar: 'Ø§Ù„ØªÙˆÙ‚ÙŠØ¹ Ø®Ù„Ø§Ù„ 24 Ø³Ø§Ø¹Ø©', en: 'Signed within 24 hours' },
      description: {
        ar: 'Ù†Ø³Ø¨Ø© Ø§Ù„Ø²ÙŠØ§Ø±Ø§Øª Ø§Ù„Ù…ÙˆÙ‚Ø¹Ø© Ø®Ù„Ø§Ù„ 24 Ø³Ø§Ø¹Ø© Ù…Ù† Ø¨Ø¯Ø¡ Ø§Ù„Ù…Ø³ÙˆØ¯Ø©.',
        en: 'Share of signed encounters signed within 24 hours of starting the draft.',
      },
      numerator: signedWithinDay,
      denominator: input.encounters.length,
      rate: rate(signedWithinDay, input.encounters.length),
      target: 0.9,
      status: statusFor(rate(signedWithinDay, input.encounters.length), 0.9, 0.75),
      limitation: {
        ar: 'Ù‚Ø¯ ØªÙƒÙˆÙ† Ø§Ù„Ù…Ø³ÙˆØ¯Ø© Ø§Ù„Ø·ÙˆÙŠÙ„Ø© Ù…Ø´Ø±ÙˆØ¹Ø©ØŒ ÙˆØ§Ù„ØªØ£Ø®ÙŠØ± Ù„Ø§ ÙŠØ¹Ù†ÙŠ Ø¨Ø§Ù„Ø¶Ø±ÙˆØ±Ø© Ø¥Ù‡Ù…Ø§Ù„Ù‹Ø§ Ø³Ø±ÙŠØ±ÙŠÙ‹Ø§.',
        en: 'A long draft may be legitimate; delay does not necessarily mean clinical neglect.',
      },
    },
    {
      key: 'ALLERGY_DOCUMENTATION',
      title: { ar: 'ØªØ³Ø¬ÙŠÙ„ Ø§Ù„Ø­Ø³Ø§Ø³ÙŠØ© Ù‚Ø¨Ù„ Ø§Ù„Ø£Ø¯ÙˆÙŠØ©', en: 'Allergy record for medicated patients' },
      description: {
        ar: 'Ù†Ø³Ø¨Ø© Ø§Ù„Ù…Ø±Ø¶Ù‰ Ø§Ù„Ø°ÙŠÙ† Ù„Ø¯ÙŠÙ‡Ù… Ø¯ÙˆØ§Ø¡ Ù†Ø´Ø· ÙˆÙ…Ø³Ø¬Ù„ Ù„Ø¯ÙŠÙ‡Ù… Ø³Ø¬Ù„ Ø­Ø³Ø§Ø³ÙŠØ© ÙˆØ§Ø­Ø¯ Ø¹Ù„Ù‰ Ø§Ù„Ø£Ù‚Ù„.',
        en: 'Share of patients with an active medicine who have at least one allergy record.',
      },
      numerator: patientsWithAllergy,
      denominator: input.medicationPatients.length,
      rate: rate(patientsWithAllergy, input.medicationPatients.length),
      target: 0.9,
      status: statusFor(rate(patientsWithAllergy, input.medicationPatients.length), 0.9, 0.75),
      limitation: {
        ar: 'ØºÙŠØ§Ø¨ Ø§Ù„Ø³Ø¬Ù„ Ù‚Ø¯ ÙŠØ¹Ù†ÙŠ Ø¹Ø¯Ù… ÙˆØ¬ÙˆØ¯ Ø­Ø³Ø§Ø³ÙŠØ© Ù…Ø¹Ø±ÙˆÙØ©ØŒ ÙˆÙ„ÙŠØ³ Ø¨Ø§Ù„Ø¶Ø±ÙˆØ±Ø© Ù†Ù‚ØµÙ‹Ø§ ÙÙŠ Ø§Ù„Ø±Ø¹Ø§ÙŠØ©. Ù„Ø§ ØªÙˆØ¬Ø¯ Ø­Ø§Ù„ÙŠÙ‹Ø§ Ø­Ø§Ù„Ø© "Ù„Ø§ ØªÙˆØ¬Ø¯ Ø­Ø³Ø§Ø³ÙŠØ© Ù…Ø¹Ø±ÙˆÙØ©" Ù…Ù†ÙØµÙ„Ø©.',
        en: 'An absent record may mean no known allergy rather than missing care. There is currently no separate "no known allergies" flag.',
      },
    },
    {
      key: 'ABNORMAL_LAB_FOLLOW_UP',
      title: { ar: 'Ù…ØªØ§Ø¨Ø¹Ø© Ø§Ù„Ù†ØªØ§Ø¦Ø¬ ØºÙŠØ± Ø§Ù„Ø·Ø¨ÙŠØ¹ÙŠØ©', en: 'Abnormal lab follow-up' },
      description: {
        ar: 'Ù†Ø³Ø¨Ø© Ø§Ù„Ù†ØªØ§Ø¦Ø¬ ØºÙŠØ± Ø§Ù„Ø·Ø¨ÙŠØ¹ÙŠØ© Ø§Ù„ØªÙŠ ØªØ¨Ø¹Ù‡Ø§ Ø·Ø¨ÙŠØ¨ Ø¨Ø²ÙŠØ§Ø±Ø© Ù…ÙˆÙ‚Ø¹Ø© Ø®Ù„Ø§Ù„ 7 Ø£ÙŠØ§Ù… ÙÙŠ Ù†ÙØ³ Ø§Ù„Ù…Ø¤Ø³Ø³Ø©.',
        en: 'Share of abnormal results followed by a signed clinician encounter within 7 days in the same organization.',
      },
      numerator: followedUpLabs,
      denominator: input.abnormalLabs.length,
      rate: rate(followedUpLabs, input.abnormalLabs.length),
      target: 0.95,
      status: statusFor(rate(followedUpLabs, input.abnormalLabs.length), 0.95, 0.8),
      limitation: {
        ar: 'Ø§Ù„Ù…ØªØ§Ø¨Ø¹Ø© Ù‚Ø¯ ØªØ­Ø¯Ø« Ø®Ø§Ø±Ø¬ NABD Ø£Ùˆ ÙÙŠ Ù…Ø¤Ø³Ø³Ø© Ø£Ø®Ø±Ù‰Ø› Ø§Ù„ØºÙŠØ§Ø¨ Ù‡Ù†Ø§ Ù„ÙŠØ³ Ø¯Ù„ÙŠÙ„Ù‹Ø§ Ø¹Ù„Ù‰ Ø¹Ø¯Ù… Ø§Ù„Ù…ØªØ§Ø¨Ø¹Ø©.',
        en: 'Follow-up may occur outside NABD or at another organization; absence here is not proof of missed care.',
      },
    },
    {
      key: 'PRESCRIPTION_COMPLETENESS',
      title: { ar: 'Ø§ÙƒØªÙ…Ø§Ù„ Ø§Ù„ÙˆØµÙØ§Øª', en: 'Prescription completeness' },
      description: {
        ar: 'Ù†Ø³Ø¨Ø© Ø§Ù„ÙˆØµÙØ§Øª Ø§Ù„ØµØ§Ø¯Ø±Ø© Ø§Ù„ØªÙŠ ØªØ­ØªÙˆÙŠ ÙƒÙ„ Ø¨Ù†Ø¯ Ù…Ù†Ù‡Ø§ Ø¹Ù„Ù‰ Ø¬Ø±Ø¹Ø© ÙˆØªÙƒØ±Ø§Ø± ÙˆÙ…Ø¯Ø©.',
        en: 'Share of issued prescriptions where every item has a dose, frequency, and duration.',
      },
      numerator: completePrescriptions,
      denominator: input.prescriptions.length,
      rate: rate(completePrescriptions, input.prescriptions.length),
      target: 0.95,
      status: statusFor(rate(completePrescriptions, input.prescriptions.length), 0.95, 0.85),
      limitation: {
        ar: 'Ø§Ù„Ø­Ù‚ÙˆÙ„ Ø§Ù„Ù…ÙƒØªÙ…Ù„Ø© Ù„Ø§ ØªØ¶Ù…Ù† ØµØ­Ø© Ø§Ù„Ø¬Ø±Ø¹Ø© Ø£Ùˆ Ù…Ù„Ø§Ø¡Ù…ØªÙ‡Ø§ Ù„Ù„Ù…Ø±ÙŠØ¶.',
        en: 'Complete fields do not guarantee the dose is correct or appropriate for the patient.',
      },
    },
    {
      key: 'BREAK_GLASS_REVIEW',
      title: { ar: 'Ù…Ø±Ø§Ø¬Ø¹Ø© Ø§Ù„ÙˆØµÙˆÙ„ Ø§Ù„Ø·Ø§Ø±Ø¦', en: 'Break-glass review' },
      description: {
        ar: 'Ù†Ø³Ø¨Ø© Ø­Ø§Ù„Ø§Øª Ø§Ù„ÙˆØµÙˆÙ„ Ø§Ù„Ø·Ø§Ø±Ø¦ Ø§Ù„ØªÙŠ Ø±Ø§Ø¬Ø¹ØªÙ‡Ø§ Ø¥Ø¯Ø§Ø±Ø© Ø§Ù„Ù…Ø¤Ø³Ø³Ø© Ø¨Ø¹Ø¯ Ø§Ù„Ø§Ø³ØªØ®Ø¯Ø§Ù….',
        en: 'Share of break-glass access events reviewed by organization administration after use.',
      },
      numerator: reviewedBreakGlass,
      denominator: input.emergencyAccesses.length,
      rate: rate(reviewedBreakGlass, input.emergencyAccesses.length),
      target: 1,
      status: statusFor(rate(reviewedBreakGlass, input.emergencyAccesses.length), 1, 0.8),
      limitation: {
        ar: 'ÙŠØ´Ù…Ù„ ÙÙ‚Ø· Ø­Ø§Ù„Ø§Øª Ø§Ù„Ø·ÙˆØ§Ø±Ø¦ Ø§Ù„Ù…Ø³Ø¬Ù„Ø© ÙÙŠ NABDØŒ ÙˆÙ„Ø§ ÙŠÙ‚ÙŠØ³ Ù…Ù„Ø§Ø¡Ù…Ø© Ù‚Ø±Ø§Ø± Ø§Ù„ÙˆØµÙˆÙ„ Ù†ÙØ³Ù‡.',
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
        ar: `Ø²ÙŠØ§Ø±Ø© Ù…ÙˆÙ‚Ø¹Ø© Ù†Ø§Ù‚ØµØ©: ${item.missing
          .map((field) => (field === 'chiefComplaint' ? 'Ø§Ù„Ø´ÙƒÙˆÙ‰' : field === 'assessment' ? 'Ø§Ù„ØªÙ‚ÙŠÙŠÙ…' : 'Ø§Ù„Ø®Ø·Ø©'))
          .join('ØŒ ')}`,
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
          ar: `ÙˆÙÙ‚Ø¹Øª Ø¨Ø¹Ø¯ ${hours} Ø³Ø§Ø¹Ø© Ù…Ù† Ø¨Ø¯Ø¡ Ø§Ù„Ù…Ø³ÙˆØ¯Ø©`,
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
          ar: `${row.activeMedicationCount} Ø¯ÙˆØ§Ø¡ Ù†Ø´Ø· Ø¨Ø¯ÙˆÙ† Ø³Ø¬Ù„ Ø­Ø³Ø§Ø³ÙŠØ©`,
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
        ar: `${row.testName}: ${row.value ?? 'â€”'} ${row.unit ?? ''} (${row.flag ?? 'ØºÙŠØ± Ø·Ø¨ÙŠØ¹ÙŠ'}) Ø¨Ø¯ÙˆÙ† Ø²ÙŠØ§Ø±Ø© Ù…ÙˆÙ‚Ø¹Ø© Ø®Ù„Ø§Ù„ 7 Ø£ÙŠØ§Ù…`,
        en: `${row.testName}: ${row.value ?? 'â€”'} ${row.unit ?? ''} (${row.flag ?? 'abnormal'}) without a signed encounter within 7 days`,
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
          ar: !row.items.length ? 'ÙˆØµÙØ© ØµØ§Ø¯Ø±Ø© Ø¨Ø¯ÙˆÙ† Ø¨Ù†ÙˆØ¯' : `${incompleteItems.length} Ø¨Ù†Ø¯ Ù†Ø§Ù‚Øµ Ø§Ù„Ø¬Ø±Ø¹Ø© Ø£Ùˆ Ø§Ù„ØªÙƒØ±Ø§Ø± Ø£Ùˆ Ø§Ù„Ù…Ø¯Ø©`,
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
          ar: `ÙˆØµÙˆÙ„ Ø·Ø§Ø±Ø¦ Ø¨ÙˆØ§Ø³Ø·Ø© ${row.actorName} Ù„Ù… ØªØªÙ… Ù…Ø±Ø§Ø¬Ø¹ØªÙ‡`,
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
        ar: 'Ù‡Ø°Ù‡ Ù…Ø¤Ø´Ø±Ø§Øª Ø¥Ø¬Ø±Ø§Ø¦ÙŠØ© Ù…Ø¨Ù†ÙŠØ© Ø¹Ù„Ù‰ Ù…Ø§ Ø³ÙØ¬Ù„ ÙÙŠ NABD ÙÙ‚Ø·ØŒ ÙˆÙ„ÙŠØ³Øª ØªÙ‚ÙŠÙŠÙ…Ù‹Ø§ Ù„Ø¬ÙˆØ¯Ø© Ø§Ù„Ø±Ø¹Ø§ÙŠØ© Ø§Ù„Ø³Ø±ÙŠØ±ÙŠØ© Ø£Ùˆ Ø§Ù„ØªØ´Ø®ÙŠØµ.',
        en: 'These are process indicators based only on what was recorded in NABD; they are not a judgment of clinical care quality or diagnosis.',
      },
      {
        ar: 'Ù„Ø§ ØªÙˆØ¬Ø¯ Ø¯Ø±Ø¬Ø© Ø¬ÙˆØ¯Ø© Ù…Ø±ÙƒØ¨Ø©. ÙƒÙ„ Ù…Ø¤Ø´Ø± ÙŠÙØ¹Ø±Ø¶ Ù…Ø¹ Ù…Ù‚Ø§Ù…Ù‡ ÙˆØ­Ø¯ÙˆØ¯Ù‡ Ù„ØªØ¬Ù†Ø¨ Ø§Ù„Ø§Ø³ØªÙ†ØªØ§Ø¬Ø§Øª Ø§Ù„Ù…Ø¶Ù„Ù„Ø©.',
        en: 'There is no composite quality score. Each indicator is shown with its denominator and limitations to avoid misleading conclusions.',
      },
      {
        ar: 'Ø§Ù„Ù…Ù‚Ø§ÙŠÙŠØ³ Ù„ÙŠØ³Øª Ù…Ø¹Ø§ÙŠÙŽØ±ÙŽØ© Ø¶Ø¯ Ù…Ø¹Ø§ÙŠÙŠØ± ÙˆØ·Ù†ÙŠØ© Ø£Ùˆ Ø¯ÙˆÙ„ÙŠØ©ØŒ ÙˆÙŠØ¬Ø¨ Ø§Ø¹ØªÙ…Ø§Ø¯Ù‡Ø§ Ù…Ù† Ù„Ø¬Ù†Ø© Ø§Ù„Ø¬ÙˆØ¯Ø© Ø§Ù„Ø³Ø±ÙŠØ±ÙŠØ© Ù‚Ø¨Ù„ Ø§Ù„Ø§Ø³ØªØ®Ø¯Ø§Ù… Ø§Ù„ØªØ¹Ø§Ù‚Ø¯ÙŠ.',
        en: 'The thresholds are not calibrated against national or international standards and require clinical quality committee approval before contractual use.',
      },
    ],
  };
}
