import type {
  ApprovedLabKnowledge,
  ApprovedMedicationKnowledge,
  ClinicalAlert,
  ClinicalChartInput,
  ClinicalIntelligence,
  ClinicalText,
  ConditionRecord,
  LabIntelligenceSummary,
  LabTrend,
  MedicationSafetyReport,
  PatientDemographics,
} from './types';
import { latestNumericResult } from './labs';
import { buildLabIntelligence } from './labs';
import { buildMedicationSafety } from './medication-safety';
import { hba1cToPercent } from './renal';

function ageFromDob(dateOfBirth?: Date | string | null): number | null {
  if (!dateOfBirth) return null;
  const dob = dateOfBirth instanceof Date ? dateOfBirth : new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  if (now.getMonth() < dob.getMonth() || (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate())) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

function isDiabetes(condition: ConditionRecord): boolean {
  const text = `${condition.name} ${condition.code ?? ''}`.toLowerCase();
  return /diabet|dm\b|dm2|type 2|type 1|سكري/.test(text);
}

function isCkd(condition: ConditionRecord): boolean {
  const text = `${condition.name} ${condition.code ?? ''}`.toLowerCase();
  return /chronic kidney|ckd|renal failure|kidney disease|فشل كلوي|كلى مزمن|مرض كلوي/.test(text);
}

function formatLabValue(trend: LabTrend): string {
  return `${trend.latest.raw}${trend.unit ? ` ${trend.unit}` : ''}`;
}

function labAlert(trend: LabTrend, severity: ClinicalAlert['severity']): ClinicalAlert {
  const previousText = trend.previous
    ? {
        ar: `القيمة السابقة: ${trend.previous.raw}${trend.unit ? ` ${trend.unit}` : ''} (${trend.previous.at.slice(0, 10)}).`,
        en: `Previous value: ${trend.previous.raw}${trend.unit ? ` ${trend.unit}` : ''} (${trend.previous.at.slice(0, 10)}).`,
      }
    : { ar: 'لا توجد قيمة سابقة قابلة للمقارنة.', en: 'No comparable previous value.' };
  const rangeText = trend.referenceRange
    ? { ar: `النطاق المرجعي: ${trend.referenceRange}.`, en: `Reference range: ${trend.referenceRange}.` }
    : { ar: 'النطاق المرجعي غير مسجل.', en: 'Reference range is not recorded.' };

  return {
    key: `lab:${trend.status.toLowerCase()}:${trend.key}:${trend.latest.at}`,
    category: 'LAB',
    severity,
    title:
      trend.status === 'CRITICAL'
        ? { ar: 'نتيجة مختبر حرجة', en: 'Critical laboratory result' }
        : { ar: 'نتيجة مختبر جديدة خارج النطاق', en: 'New out-of-range laboratory result' },
    detail: {
      ar: `${trend.testName}: ${formatLabValue(trend)}. ${rangeText.ar} ${previousText.ar}`,
      en: `${trend.testName}: ${formatLabValue(trend)}. ${rangeText.en} ${previousText.en}`,
    },
    recommendation: {
      ar: 'راجع النتيجة في سياق الحالة السريرية، وتأكد من صحتها أو أعدها عند الحاجة. التنبيه لا يمثل تشخيصًا.',
      en: 'Review the result in clinical context, confirm or repeat when appropriate. This alert is not a diagnosis.',
    },
    source: { ar: 'بيانات نتائج المختبر المسجلة للمريض', en: 'Recorded patient laboratory results' },
    entity: { type: 'LabResult', id: trend.latest.orderId },
  };
}

export function buildClinicalAlerts(input: {
  patient: PatientDemographics;
  chart: ClinicalChartInput;
  medicationSafety: MedicationSafetyReport;
  labs: LabIntelligenceSummary;
}): ClinicalAlert[] {
  const alerts: ClinicalAlert[] = [];

  for (const check of input.medicationSafety.checks) {
    const category = check.type;
    alerts.push({
      key: `med:${check.key}`,
      category,
      severity: check.severity,
      title: check.title,
      detail: check.detail,
      recommendation: check.recommendation,
      source: check.source,
      sourceUrl: check.sourceUrl,
    });
  }

  for (const trend of input.labs.trends) {
    if (trend.status === 'CRITICAL') {
      alerts.push(labAlert(trend, 'high'));
    } else if (trend.newAbnormal) {
      alerts.push(labAlert(trend, 'moderate'));
    }
  }

  const signed = [...input.chart.encounters]
    .filter((encounter) => encounter.status === 'SIGNED')
    .sort((a, b) => String(b.signedAt ?? '').localeCompare(String(a.signedAt ?? '')))
    .slice(0, 3);

  for (const encounter of signed) {
    if (!encounter.assessment?.trim()) {
      alerts.push({
        key: `gap:encounter:${encounter.id}:assessment`,
        category: 'GAP',
        severity: 'low',
        title: { ar: 'زيارة موقعة دون تقييم سريري', en: 'Signed encounter without an assessment' },
        detail: {
          ar: `الزيارة الموقعة بتاريخ ${String(encounter.signedAt ?? '').slice(0, 10)} لا تحتوي على تقييم مكتوب.`,
          en: `The encounter signed on ${String(encounter.signedAt ?? '').slice(0, 10)} has no written assessment.`,
        },
        recommendation: {
          ar: 'أضف تقييمًا سريريًا واضحًا أو وثّق سبب عدم الحاجة إليه وفق سياسة المؤسسة.',
          en: 'Add a clear clinical assessment or document why it is not required according to organization policy.',
        },
        source: { ar: 'سجل الزيارة السريرية', en: 'Clinical encounter record' },
        entity: { type: 'ClinicalEncounter', id: encounter.id },
      });
    }
    if (!encounter.plan?.trim()) {
      alerts.push({
        key: `gap:encounter:${encounter.id}:plan`,
        category: 'GAP',
        severity: 'low',
        title: { ar: 'زيارة موقعة دون خطة', en: 'Signed encounter without a plan' },
        detail: {
          ar: `الزيارة الموقعة بتاريخ ${String(encounter.signedAt ?? '').slice(0, 10)} لا تحتوي على خطة مكتوبة.`,
          en: `The encounter signed on ${String(encounter.signedAt ?? '').slice(0, 10)} has no written plan.`,
        },
        recommendation: {
          ar: 'وثّق خطة المتابعة والعلاج أو سبب عدم الحاجة إليها.',
          en: 'Document the follow-up and treatment plan, or why it is not required.',
        },
        source: { ar: 'سجل الزيارة السريرية', en: 'Clinical encounter record' },
        entity: { type: 'ClinicalEncounter', id: encounter.id },
      });
    }
  }

  const recentPrescriptions = input.chart.prescriptions
    .filter((prescription) => ['ISSUED', 'DISPENSED'].includes(prescription.status ?? 'ISSUED'))
    .slice(0, 5);
  for (const prescription of recentPrescriptions) {
    if (!prescription.encounterId) continue;
    const encounter = input.chart.encounters.find((item) => item.id === prescription.encounterId);
    if (!encounter || encounter.diagnoses.length > 0) continue;
    alerts.push({
      key: `gap:prescription:${prescription.id}:diagnosis`,
      category: 'GAP',
      severity: 'low',
      title: { ar: 'وصفة مرتبطة بزيارة دون تشخيص', en: 'Prescription linked to an encounter without a diagnosis' },
      detail: {
        ar: 'توجد وصفة صادرة مرتبطة بزيارة لا تحتوي على تشخيص مسجل. راجع التوثيق قبل الاعتماد عليه في المتابعة.',
        en: 'An issued prescription is linked to an encounter with no recorded diagnosis. Review the documentation before relying on it for follow-up.',
      },
      recommendation: {
        ar: 'أضف التشخيص أو سبب الوصف وفق سياسة التوثيق، أو صحح ارتباط الوصفة.',
        en: 'Add the diagnosis or prescribing indication per documentation policy, or correct the prescription link.',
      },
      source: { ar: 'سجل الوصفات والزيارات', en: 'Prescription and encounter records' },
      entity: { type: 'Prescription', id: prescription.id },
    });
  }

  const activeConditions = input.chart.conditions.filter((condition) => (condition.status ?? 'ACTIVE') === 'ACTIVE');
  const diabetes = activeConditions.some(isDiabetes);
  if (diabetes) {
    const a1c = latestNumericResult(input.chart.labs, (name) => /hba1c|a1c|glycated|glycosylated|الهيموغلوبين السكري/i.test(name));
    const percent = a1c ? hba1cToPercent(a1c.value, a1c.unit) : null;
    if (percent !== null && percent >= 9) {
      alerts.push({
        key: `risk:diabetes:a1c:${a1c?.at ?? ''}`,
        category: 'RISK',
        severity: 'moderate',
        title: { ar: 'سكر تراكمي مرتفع مع داء السكري', en: 'High HbA1c with diabetes' },
        detail: {
          ar: `أحدث HbA1c مسجل ${percent.toFixed(1)}%${a1c?.at ? ` بتاريخ ${a1c.at.slice(0, 10)}` : ''}، وهو أعلى من الهدف العام لمعظم البالغين غير الحوامل.`,
          en: `The latest recorded HbA1c is ${percent.toFixed(1)}%${a1c?.at ? ` on ${a1c.at.slice(0, 10)}` : ''}, above the usual target for most non-pregnant adults.`,
        },
        recommendation: {
          ar: 'راجع الالتزام والخطة العلاجية والعوامل المؤثرة، وحدد موعد متابعة مناسبًا.',
          en: 'Review adherence, the treatment plan, and contributing factors, and arrange appropriate follow-up.',
        },
        source: { ar: 'بيانات HbA1c المسجلة وإرشادات ADA', en: 'Recorded HbA1c and ADA guidance' },
      });
    }
  }

  const ckd = activeConditions.some(isCkd);
  if (ckd && input.medicationSafety.egfr && input.medicationSafety.egfr.value < 30) {
    alerts.push({
      key: 'risk:ckd:egfr',
      category: 'RISK',
      severity: 'high',
      title: { ar: 'داء كلى مزمن مع انخفاض شديد بالترشيح', en: 'Chronic kidney disease with severely reduced filtration' },
      detail: {
        ar: `eGFR المحسوب ${input.medicationSafety.egfr.value} mL/min/1.73m² (${input.medicationSafety.egfr.stage}) مع تشخيص كلى مزمن مسجل.`,
        en: `Calculated eGFR is ${input.medicationSafety.egfr.value} mL/min/1.73m² (${input.medicationSafety.egfr.stage}) with a recorded chronic kidney disease diagnosis.`,
      },
      recommendation: {
        ar: 'راجع الأدوية والجرعات، وقيّم الحاجة لمتابعة تخصصية وتحاليل الكلى والبيلirubin البروتيني.',
        en: 'Review medicines and doses, and assess specialist follow-up along with kidney and albuminuria testing.',
      },
      source: { ar: 'سجل التشخيص ونتائج المختبر', en: 'Diagnosis record and laboratory results' },
    });
  }

  const severityRank: Record<ClinicalAlert['severity'], number> = { high: 0, moderate: 1, low: 2, info: 3 };
  const seen = new Set<string>();
  return alerts
    .filter((alert) => {
      if (seen.has(alert.key)) return false;
      seen.add(alert.key);
      return true;
    })
    .sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || a.title.en.localeCompare(b.title.en));
}

export function buildClinicalIntelligence(input: {
  patient: PatientDemographics;
  chart: ClinicalChartInput;
  knowledge?: ApprovedMedicationKnowledge;
  labKnowledge?: ApprovedLabKnowledge;
  organizationId?: string | null;
}): ClinicalIntelligence {
  const labs = buildLabIntelligence(input.chart.labs, {
    patient: input.patient,
    labKnowledge: input.labKnowledge,
    organizationId: input.organizationId,
  });
  const medicationSafety = buildMedicationSafety({
    patient: input.patient,
    allergies: input.chart.allergies,
    conditions: input.chart.conditions,
    medications: input.chart.medications,
    prescriptions: input.chart.prescriptions,
    labs: input.chart.labs,
    knowledge: input.knowledge,
  });
  const alerts = buildClinicalAlerts({
    patient: input.patient,
    chart: input.chart,
    medicationSafety,
    labs,
  });

  const egfr = medicationSafety.egfr
    ? {
        ...medicationSafety.egfr,
        interpretation: egfrInterpretation(medicationSafety.egfr.stage),
      }
    : null;

  return {
    generatedAt: new Date().toISOString(),
    patient: {
      age: ageFromDob(input.patient.dateOfBirth),
      gender: input.patient.gender ?? null,
      bloodType: input.patient.bloodType ?? null,
    },
    medicationSafety,
    labs,
    alerts,
    egfr,
    counts: {
      activeMedications: medicationSafety.activeTherapies,
      activeConditions: input.chart.conditions.filter((condition) => (condition.status ?? 'ACTIVE') === 'ACTIVE').length,
      allergies: input.chart.allergies.length,
      abnormalLabs: labs.abnormal,
      criticalLabs: labs.critical,
      signedEncounters: input.chart.encounters.filter((encounter) => encounter.status === 'SIGNED').length,
    },
  };
}

export function egfrInterpretation(stage: string): ClinicalText {
  if (stage === 'G1' || stage === 'G2') {
    return {
      ar: 'ترشيح كلوي محفوظ أو مرتفع. التفسير يعتمد أيضًا على وجود علامات تلف كلوي أو ألبومين في البول.',
      en: 'Preserved or high kidney filtration. Interpretation also depends on markers of kidney damage or albuminuria.',
    };
  }
  if (stage === 'G3a' || stage === 'G3b') {
    return {
      ar: 'انخفاض في وظائف الكلى. راجع الأدوية والجرعات والمتابعة، ولا تعتمد على eGFR وحده لتعديل كل دواء.',
      en: 'Reduced kidney function. Review medicines, doses, and follow-up; do not rely on eGFR alone to adjust every drug.',
    };
  }
  return {
    ar: 'انخفاض شديد في وظائف الكلى. يلزم مراجعة سريرية عاجلة للأدوية والجرعات وخطة المتابعة.',
    en: 'Severely reduced kidney function. Urgent clinical review of medicines, doses, and the follow-up plan is needed.',
  };
}


