import type {
  AllergyRecord,
  ApprovedMedicationKnowledge,
  ClinicalSeverity,
  ClinicalText,
  ConditionRecord,
  LabOrderRecord,
  MedicationRecord,
  MedicationSafetyCheck,
  MedicationSafetyEvidence,
  MedicationSafetyReport,
  PatientDemographics,
  PrescriptionRecord,
} from './types';
import { latestNumericResult } from './labs';
import { ckdEpi2021, creatinineToMgDl, egfrStage, sexFromGender } from './renal';

const BRAND_TO_GENERIC: Record<string, string> = {
  panadol: 'paracetamol',
  adol: 'paracetamol',
  tylenol: 'paracetamol',
  'بنادول': 'paracetamol',
  brufen: 'ibuprofen',
  advil: 'ibuprofen',
  voltaren: 'diclofenac',
  augmentin: 'amoxicillin',
  amoxil: 'amoxicillin',
  'أموكسيل': 'amoxicillin',
  glucophage: 'metformin',
  'جلوكوفاج': 'metformin',
  concor: 'bisoprolol',
  norvasc: 'amlodipine',
  lipitor: 'atorvastatin',
  crestor: 'rosuvastatin',
  lasix: 'furosemide',
  aldactone: 'spironolactone',
  coumadin: 'warfarin',
  xarelto: 'rivaroxaban',
  eliquis: 'apixaban',
  plavix: 'clopidogrel',
  cipro: 'ciprofloxacin',
  flagyl: 'metronidazole',
  zithromax: 'azithromycin',
  ventolin: 'salbutamol',
  losec: 'omeprazole',
  nexium: 'esomeprazole',
  zoloft: 'sertraline',
  prozac: 'fluoxetine',
  cymbalta: 'duloxetine',
  lyrica: 'pregabalin',
  neurontin: 'gabapentin',
  januvia: 'sitagliptin',
  'بروفين': 'ibuprofen',
};

/**
 * Arabic-first prescribing is the default in NABD, so the safety engine must
 * resolve Arabic generic names to the same canonical ingredient keys used by
 * the interaction rules. Keys are stored in a light normalized form: no
 * definite article, unified alef/ya/ta-marbuta variants.
 */
const ARABIC_TO_GENERIC: Record<string, string> = {
  ميتفورمين: 'metformin',
  املوديبين: 'amlodipine',
  ايبوبروفين: 'ibuprofen',
  بروفين: 'ibuprofen',
  وارفارين: 'warfarin',
  اتورفاستاتين: 'atorvastatin',
  روسوفاستاتين: 'rosuvastatin',
  سيمفاستاتين: 'simvastatin',
  بنسلين: 'penicillin',
  اموكسيسيلين: 'amoxicillin',
  اموكسيسيللين: 'amoxicillin',
  باراسيتامول: 'paracetamol',
  اسيتامينوفين: 'paracetamol',
  بنادول: 'paracetamol',
  اسبرين: 'aspirin',
  لوسارتان: 'losartan',
  فالسارتان: 'valsartan',
  انالابريل: 'enalapril',
  ليسينوبريل: 'lisinopril',
  راميبريل: 'ramipril',
  سبيرونولاكتون: 'spironolactone',
  فوروسيميد: 'furosemide',
  كلاريثرومايسين: 'clarithromycin',
  اريثرومايسين: 'erythromycin',
  ميترونيدازول: 'metronidazole',
  سيرترالين: 'sertraline',
  فلوكسيتين: 'fluoxetine',
  ترامادول: 'tramadol',
  ميثوتريكسات: 'methotrexate',
  ريفاروكسابان: 'rivaroxaban',
  ابيكسابان: 'apixaban',
  كلوبيدوجريل: 'clopidogrel',
  ديكلوفيناك: 'diclofenac',
  نابروكسين: 'naproxen',
  سلفاميثوكسازول: 'sulfamethoxazole',
  تريميثوبريم: 'trimethoprim',
  كوتريموكسازول: 'cotrimoxazole',
  بريدنيزولون: 'prednisolone',
};

function arabicIngredientKey(token: string): string {
  return token
    .replace(/^ال/, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');
}

const GENERIC_ALIASES: Record<string, string> = {
  acetaminophen: 'paracetamol',
  'amoxicillin/clavulanate': 'amoxicillin',
  'amoxicillin-clavulanate': 'amoxicillin',
  'co-amoxiclav': 'amoxicillin',
  penicillins: 'penicillin',
  'nsaids': 'nsaid',
  'nonsteroidal anti-inflammatory drugs': 'nsaid',
  'ace inhibitors': 'acei',
  'angiotensin converting enzyme inhibitors': 'acei',
  'angiotensin receptor blockers': 'arb',
  'arbs': 'arb',
  'statins': 'statin',
  'ssris': 'ssri',
  'sodium valproate': 'valproate',
  'valproate sodium': 'valproate',
  'ferrous sulfate': 'ferrous',
  'ferrous fumarate': 'ferrous',
  'ferrous gluconate': 'ferrous',
};

const SALT_SUFFIXES = new Set([
  'hydrochloride',
  'hcl',
  'sulfate',
  'sulphate',
  'succinate',
  'tartrate',
  'maleate',
  'mesylate',
  'besylate',
  'fumarate',
  'citrate',
  'phosphate',
  'acetate',
  'bitartrate',
  'hydrobromide',
  'dihydrate',
  'monohydrate',
]);

const NON_INGREDIENT_WORDS = new Set([
  'tablet',
  'tablets',
  'capsule',
  'capsules',
  'syrup',
  'suspension',
  'injection',
  'infusion',
  'solution',
  'cream',
  'ointment',
  'drops',
  'drop',
  'xr',
  'sr',
  'er',
  'cr',
  'od',
  'forte',
  'allergy',
  'allergic',
  'intolerance',
  'reaction',
]);

const CLASS_MEMBERS: Record<string, string[]> = {
  penicillin: ['amoxicillin', 'ampicillin', 'penicillin', 'flucloxacillin', 'piperacillin', 'amoxicillin'],
  nsaid: ['ibuprofen', 'naproxen', 'diclofenac', 'aspirin', 'indomethacin', 'meloxicam', 'celecoxib', 'etoricoxib', 'ketorolac'],
  sulfa: ['sulfamethoxazole', 'sulfadiazine'],
  statin: ['atorvastatin', 'rosuvastatin', 'simvastatin', 'pravastatin', 'lovastatin'],
  acei: ['enalapril', 'lisinopril', 'ramipril', 'captopril', 'perindopril', 'benazepril', 'fosinopril', 'quinapril', 'trandolapril'],
  arb: ['losartan', 'valsartan', 'irbesartan', 'candesartan', 'telmisartan', 'olmesartan'],
  ssri: ['fluoxetine', 'sertraline', 'citalopram', 'escitalopram', 'paroxetine', 'fluvoxamine'],
};

export function normalizeDrugName(name: string): string {
  let value = name
    .toLowerCase()
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b\d+(?:\.\d+)?\s*(?:mg|g|mcg|µg|ug|ml|iu|%|mg\/ml|mg\/5ml|mg\/dose)\b/gi, ' ')
    .replace(/[^a-z0-9\u0600-\u06FF\s/-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  for (const [alias, canonical] of Object.entries(GENERIC_ALIASES)) {
    if (value === alias || value.startsWith(`${alias} `)) {
      value = `${canonical}${value.slice(alias.length)}`;
      break;
    }
  }

  const tokens = value.split(/[^a-z0-9\u0600-\u06FF]+/).filter(Boolean);
  const filtered = tokens.filter((token) => !SALT_SUFFIXES.has(token) && !NON_INGREDIENT_WORDS.has(token));
  const first = filtered[0] ?? tokens[0] ?? '';
  if (/[\u0600-\u06FF]/.test(first)) {
    return ARABIC_TO_GENERIC[arabicIngredientKey(first)] ?? first;
  }
  return BRAND_TO_GENERIC[first] ?? GENERIC_ALIASES[first] ?? first;
}

function ageFromDob(dateOfBirth?: Date | string | null): number | null {
  if (!dateOfBirth) return null;
  const dob = dateOfBirth instanceof Date ? dateOfBirth : new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  if (now.getMonth() < dob.getMonth() || (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate())) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

function therapyActive(prescription: PrescriptionRecord, itemDurationDays: number | null | undefined, now: Date): boolean {
  const status = prescription.status ?? 'ISSUED';
  if (!['ISSUED', 'DISPENSED'].includes(status)) return false;
  const issued = prescription.issuedAt ?? prescription.createdAt;
  if (!issued) return true;
  const issuedDate = issued instanceof Date ? issued : new Date(issued);
  if (Number.isNaN(issuedDate.getTime())) return true;
  if (itemDurationDays && itemDurationDays > 0) {
    return issuedDate.getTime() + itemDurationDays * 86_400_000 >= now.getTime();
  }
  return issuedDate.getTime() + 180 * 86_400_000 >= now.getTime();
}

type Therapy = {
  key: string;
  kind: 'medication' | 'prescription';
  id: string;
  name: string;
  ingredient: string;
  detail: string;
};

function buildTherapies(
  medications: MedicationRecord[],
  prescriptions: PrescriptionRecord[],
  now: Date,
): Therapy[] {
  const therapies: Therapy[] = [];
  for (const medication of medications) {
    if (medication.isActive === false) continue;
    if (medication.endDate) {
      const end = medication.endDate instanceof Date ? medication.endDate : new Date(medication.endDate);
      if (!Number.isNaN(end.getTime()) && end.getTime() < now.getTime()) continue;
    }
    const ingredient = normalizeDrugName(medication.name);
    if (!ingredient) continue;
    therapies.push({
      key: `medication:${medication.id}`,
      kind: 'medication',
      id: medication.id,
      name: medication.name,
      ingredient,
      detail: [medication.dose, medication.frequency, medication.route].filter(Boolean).join(' · '),
    });
  }

  for (const prescription of prescriptions) {
    for (const item of prescription.items) {
      if (!therapyActive(prescription, item.durationDays, now)) continue;
      const ingredient = normalizeDrugName(item.medicationName);
      if (!ingredient) continue;
      therapies.push({
        key: `prescription:${prescription.id}:${item.id}`,
        kind: 'prescription',
        id: item.id,
        name: item.medicationName,
        ingredient,
        detail: [item.dose, item.frequency, item.durationDays ? `${item.durationDays} days` : null].filter(Boolean).join(' · '),
      });
    }
  }

  return therapies;
}

function allergyMatches(allergy: AllergyRecord, therapy: Therapy): boolean {
  const allergyKey = normalizeDrugName(allergy.substance);
  if (!allergyKey) return false;
  if (therapy.ingredient === allergyKey || therapy.ingredient.includes(allergyKey) || allergyKey.includes(therapy.ingredient)) return true;
  return CLASS_MEMBERS[allergyKey]?.includes(therapy.ingredient) ?? false;
}

const EMPTY_APPROVED_KNOWLEDGE: ApprovedMedicationKnowledge = {
  loaded: false,
  interactions: [],
  safetyRules: [],
  ingredientIdByAlias: {},
  ingredientNameById: {},
  approvedIngredientCount: 0,
  approvedProductCount: 0,
  approvedBrandCount: 0,
  approvedEvidenceCount: 0,
  approvedInteractionCount: 0,
  approvedSafetyRuleCount: 0,
  pendingInteractionCandidateCount: 0,
  pendingSafetyRuleCandidateCount: 0,
  excludedInteractionCount: 0,
  excludedSafetyRuleCount: 0,
  warnings: [],
};

function normalizedSeverity(value: string | null | undefined): ClinicalSeverity {
  const text = String(value ?? '').toLowerCase();
  if (text === 'high' || text === 'major' || text === 'contraindicated' || text === 'contraindication') return 'high';
  if (text === 'moderate') return 'moderate';
  if (text === 'low' || text === 'minor') return 'low';
  return 'moderate';
}

function severityRankOf(value: ClinicalSeverity | string): number {
  return value === 'high' ? 0 : value === 'moderate' ? 1 : value === 'low' ? 2 : 3;
}

function uniqueEvidence(evidence: MedicationSafetyEvidence[] | undefined): MedicationSafetyEvidence[] {
  const seen = new Set<string>();
  return (evidence ?? []).filter((item) => {
    const key = `${item.evidenceId}:${item.relation}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function resolveTherapyIngredientIds(therapy: Therapy, knowledge: ApprovedMedicationKnowledge): string[] {
  if (!knowledge.loaded) return [];
  const ids = knowledge.ingredientIdByAlias[therapy.ingredient];
  return Array.isArray(ids) ? ids : [];
}

export function buildMedicationSafety(input: {
  patient: PatientDemographics;
  allergies: AllergyRecord[];
  conditions?: ConditionRecord[];
  medications: MedicationRecord[];
  prescriptions: PrescriptionRecord[];
  labs: LabOrderRecord[];
  knowledge?: ApprovedMedicationKnowledge;
}): MedicationSafetyReport {
  const now = new Date();
  const therapies = buildTherapies(input.medications, input.prescriptions, now);
  const checks: MedicationSafetyCheck[] = [];

  const allergyGroups = new Map<string, { allergy: AllergyRecord; therapies: Therapy[] }>();
  for (const allergy of input.allergies) {
    for (const therapy of therapies) {
      if (!allergyMatches(allergy, therapy)) continue;
      const key = `${normalizeDrugName(allergy.substance)}::${therapy.ingredient}`;
      const group = allergyGroups.get(key) ?? { allergy, therapies: [] };
      if (!group.therapies.some((item) => item.key === therapy.key)) group.therapies.push(therapy);
      allergyGroups.set(key, group);
    }
  }

  for (const [key, group] of allergyGroups) {
    const names = group.therapies.map((therapy) => therapy.name);
    const severityWord = (group.allergy.severity ?? '').toLowerCase();
    const isSevere = /severe|anaphyl|critical|high/.test(severityWord);
    checks.push({
      key: `allergy:${key}`,
      type: 'ALLERGY',
      severity: isSevere ? 'high' : 'high',
      title: { ar: 'تعارض مع حساسية مسجلة', en: 'Recorded allergy conflict' },
      detail: {
        ar: `الحساسية المسجلة ضد «${group.allergy.substance}» تتطابق مع: ${names.join('، ')}${group.allergy.reaction ? ` — التفاعل المسجل: ${group.allergy.reaction}` : ''}.`,
        en: `The recorded allergy to “${group.allergy.substance}” matches: ${names.join(', ')}${group.allergy.reaction ? ` — recorded reaction: ${group.allergy.reaction}` : ''}.`,
      },
      recommendation: {
        ar: 'لا تستمر في وصف الدواء المطابق. تحقق من الحساسية واختر بديلًا آمنًا ووثّق القرار.',
        en: 'Do not continue prescribing the matching medicine. Verify the allergy, choose a safe alternative, and document the decision.',
      },
      source: { ar: 'سجل حساسية المريض', en: 'Patient allergy record' },
      medications: names,
    });
  }

  const ingredientGroups = new Map<string, Therapy[]>();
  for (const therapy of therapies) {
    const list = ingredientGroups.get(therapy.ingredient) ?? [];
    list.push(therapy);
    ingredientGroups.set(therapy.ingredient, list);
  }

  let duplicateGroups = 0;
  for (const [ingredient, group] of ingredientGroups) {
    if (ingredient.length < 3 || group.length < 2) continue;
    duplicateGroups += 1;
    const names = [...new Set(group.map((therapy) => therapy.name))];
    checks.push({
      key: `duplicate:${ingredient}`,
      type: 'DUPLICATE',
      severity: 'moderate',
      title: { ar: 'تكرار نفس المادة الفعالة', en: 'Duplicate active ingredient' },
      detail: {
        ar: `تظهر المادة الفعالة «${ingredient}» في أكثر من سجل نشط: ${names.join('، ')}. قد يكون هذا تكرارًا علاجيًا أو تكرارًا في التوثيق.`,
        en: `The active ingredient “${ingredient}” appears in more than one active record: ${names.join(', ')}. This may be duplicate therapy or duplicate documentation.`,
      },
      recommendation: {
        ar: 'راجع قائمة الأدوية والوصفات الحالية، وحدد ما إذا كان الدواء مكررًا أو مجرد سجل مكرر قبل الاستمرار.',
        en: 'Review the current medication and prescription list, and determine whether the medicine is duplicated or the record is duplicated before continuing.',
      },
      source: { ar: 'مراجعة قائمة أدوية المريض', en: 'Patient medication reconciliation' },
      medications: names,
    });
  }

  let interactionMatches = 0;
  const knowledge = input.knowledge ?? EMPTY_APPROVED_KNOWLEDGE;
  const ingredientIdsByTherapy = new Map<string, string[]>();
  const therapyIngredientIds = (therapy: Therapy): string[] => {
    const cached = ingredientIdsByTherapy.get(therapy.key);
    if (cached) return cached;
    const ids = resolveTherapyIngredientIds(therapy, knowledge);
    ingredientIdsByTherapy.set(therapy.key, ids);
    return ids;
  };
  const seenInteractions = new Set<string>();
  for (const rule of knowledge.interactions) {
    const sideA = therapies.filter((therapy) => therapyIngredientIds(therapy).some((id) => rule.ingredientAIds.includes(id)));
    const sideB = therapies.filter((therapy) => therapyIngredientIds(therapy).some((id) => rule.ingredientBIds.includes(id)));
    if (!sideA.length || !sideB.length) continue;
    for (const a of sideA) {
      for (const b of sideB) {
        if (a.key === b.key) continue;
        const sharedIds = therapyIngredientIds(a).filter((id) => therapyIngredientIds(b).includes(id));
        if (sharedIds.length) continue;
        const pairKey = [therapyIngredientIds(a).join('+'), therapyIngredientIds(b).join('+')].sort().join('::');
        const key = `${rule.id}:${pairKey}`;
        if (seenInteractions.has(key)) continue;
        seenInteractions.add(key);
        interactionMatches += 1;
        const evidence = uniqueEvidence(rule.evidence);
        const severity = normalizedSeverity(rule.severity);
        checks.push({
          key: `interaction:${key}`,
          type: 'INTERACTION',
          severity,
          title: rule.title,
          detail: {
            ar: `${rule.detail.ar} الأدوية: ${a.name} + ${b.name}.`,
            en: `${rule.detail.en} Medicines: ${a.name} + ${b.name}.`,
          },
          recommendation: rule.recommendation,
          source: rule.source,
          sourceUrl: rule.sourceUrl ?? evidence.find((item) => item.url)?.url ?? undefined,
          medications: [a.name, b.name],
          knowledge: {
            kind: 'DrugInteraction',
            id: rule.id,
            reviewStatus: 'APPROVED',
            reviewedAt: rule.reviewedAt,
            severity,
            reason: rule.detail.en,
            evidence,
          },
        });
      }
    }
  }

  const creatinine = latestNumericResult(
    input.labs,
    (name) => /creatinine/i.test(name) && !/urine|clearance/i.test(name) || /كرياتينين/.test(name) && !/بول|تصفية/.test(name),
  );
  const age = ageFromDob(input.patient.dateOfBirth);
  const sex = sexFromGender(input.patient.gender);
  let egfr: MedicationSafetyReport['egfr'] = null;

  if (creatinine && age !== null && age >= 18 && sex) {
    const scrMgDl = creatinineToMgDl(creatinine.value, creatinine.unit) ?? (creatinine.value <= 20 ? creatinine.value : creatinine.value / 88.4);
    if (scrMgDl > 0 && scrMgDl < 30) {
      const value = ckdEpi2021({ scrMgDl, age, sex });
      egfr = { value, stage: egfrStage(value), date: creatinine.at };
    }
  }

  let renalFlags = 0;
  let safetyRuleMatches = 0;
  const seenSafetyRules = new Set<string>();
  if (knowledge.loaded) {
    for (const rule of knowledge.safetyRules) {
      const applicability = rule.applicability ?? {};
      const ingredientIds = [
        ...(Array.isArray(applicability.ingredientIds) ? applicability.ingredientIds : []),
        ...(rule.ingredientId ? [rule.ingredientId] : []),
      ];
      if (!ingredientIds.length || rule.productId) continue;
      const matchedTherapies = therapies.filter((therapy) => therapyIngredientIds(therapy).some((id) => ingredientIds.includes(id)));
      if (!matchedTherapies.length) continue;

      const hasRenalCriteria = rule.ruleType === 'RENAL_RESTRICTION'
        || applicability.maxEgfrExclusive !== undefined
        || applicability.minEgfrInclusive !== undefined;
      if (hasRenalCriteria) {
        if (!egfr) continue;
        if (applicability.maxEgfrExclusive !== undefined && !(egfr.value < applicability.maxEgfrExclusive)) continue;
        if (applicability.minEgfrInclusive !== undefined && !(egfr.value >= applicability.minEgfrInclusive)) continue;
      }
      if (applicability.minAgeInclusive !== undefined && (age === null || age < applicability.minAgeInclusive)) continue;
      if (applicability.maxAgeExclusive !== undefined && (age === null || age >= applicability.maxAgeExclusive)) continue;
      if (applicability.conditionNameIncludes?.length) {
        const recorded = (input.conditions ?? []).map((condition) => `${condition.name} ${condition.code ?? ''}`.toLowerCase());
        const matchedCondition = applicability.conditionNameIncludes.some((needle) =>
          recorded.some((text) => text.includes(String(needle).toLowerCase())),
        );
        if (!matchedCondition) continue;
      }
      const key = `safety-rule:${rule.id}`;
      if (seenSafetyRules.has(key)) continue;
      seenSafetyRules.add(key);
      const severity = normalizedSeverity(applicability.severity ?? (rule.ruleType === 'CONTRAINDICATION' ? 'high' : 'moderate'));
      if (rule.ruleType === 'RENAL_RESTRICTION') renalFlags += 1;
      else safetyRuleMatches += 1;
      const evidence = uniqueEvidence(rule.evidence);
      checks.push({
        key,
        type: rule.ruleType === 'RENAL_RESTRICTION' ? 'RENAL' : 'SAFETY_RULE',
        severity,
        title: rule.title,
        detail: rule.detail,
        recommendation: rule.recommendation,
        source: {
          ar: evidence[0]?.sourceName ?? 'قاعدة معرفة سريرية معتمدة',
          en: evidence[0]?.sourceName ?? 'Approved clinical knowledge rule',
        },
        sourceUrl: evidence.find((item) => item.url)?.url ?? undefined,
        medications: [...new Set(matchedTherapies.map((item) => item.name))],
        knowledge: {
          kind: 'DrugSafetyRule',
          id: rule.id,
          reviewStatus: 'APPROVED',
          reviewedAt: rule.reviewedAt,
          severity,
          reason: rule.detail.en,
          evidence,
        },
      });
    }
  }

  const severityRank: Record<string, number> = { high: 0, moderate: 1, low: 2, info: 3 };
  checks.sort((a, b) => severityRankOf(a.severity) - severityRankOf(b.severity));

  const approvedRuleCount = knowledge.interactions.length + knowledge.safetyRules.length;
  const warnings: ClinicalText[] = [
    ...knowledge.warnings,
    {
      ar: 'التغطية غير كاملة: تُفحص فقط القواعد المعتمدة صراحةً والمرتبطة بدليل معتمد وترخيص يسمح بالاستخدام التشغيلي. غياب التنبيه لا يعني غياب الخطر.',
      en: 'Coverage is incomplete: only explicitly approved rules backed by approved evidence and an operationally allowed licence are evaluated. Absence of an alert does not mean absence of risk.',
    },
  ];

  return {
    checks,
    activeTherapies: therapies.length,
    allergyMatches: allergyGroups.size,
    duplicateGroups,
    interactionMatches,
    safetyRuleMatches,
    renalFlags,
    egfr,
    coverage: {
      interactionRuleCount: knowledge.interactions.length,
      approvedSafetyRuleCount: knowledge.safetyRules.length,
      approvedEvidenceCount: knowledge.approvedEvidenceCount,
      approvedCatalogIngredientCount: knowledge.approvedIngredientCount,
      approvedCatalogProductCount: knowledge.approvedProductCount,
      pendingCandidateCount: knowledge.pendingInteractionCandidateCount + knowledge.pendingSafetyRuleCandidateCount,
      excludedUnapprovedRuleCount: knowledge.excludedInteractionCount + knowledge.excludedSafetyRuleCount,
      knowledgeLoaded: knowledge.loaded,
      insufficientCoverage: true,
      comprehensive: false,
      label: approvedRuleCount > 0
        ? { ar: 'قواعد معرفية معتمدة محدودة', en: 'Limited approved knowledge rules' }
        : knowledge.loaded
          ? { ar: 'لا توجد قواعد معتمدة', en: 'No approved rules loaded' }
          : { ar: 'قاعدة المعرفة غير محمّلة', en: 'Knowledge base not loaded' },
      disclaimer: {
        ar: 'هذه القواعد المعتمدة المحدودة ليست بديلاً عن قاعدة تفاعلات دوائية مرخصة وحديثة أو مراجعة صيدلي سريري. التغطية غير كافية، وغياب التنبيه لا يعني غياب الخطر. لا يعدّل النظام أي وصفة تلقائياً.',
        en: 'These limited approved rules are not a substitute for a licensed, current drug-interaction database or clinical pharmacist review. Coverage is insufficient and absence of an alert does not mean absence of risk. The engine never modifies prescriptions automatically.',
      },
      warnings,
    },
  };
}
