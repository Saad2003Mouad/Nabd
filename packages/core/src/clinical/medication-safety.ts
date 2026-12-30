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
  'clavulanic acid': 'clavulanic acid',
  clavulanate: 'clavulanic acid',
  penicillins: 'penicillin',
  nsaids: 'nsaid',
  'nonsteroidal anti-inflammatory drugs': 'nsaid',
  'ace inhibitors': 'acei',
  'angiotensin converting enzyme inhibitors': 'acei',
  'angiotensin receptor blockers': 'arb',
  arbs: 'arb',
  statins: 'statin',
  ssris: 'ssri',
  'sodium valproate': 'valproate',
  'valproate sodium': 'valproate',
  'ferrous sulfate': 'ferrous',
  'ferrous fumarate': 'ferrous',
  'ferrous gluconate': 'ferrous',
};

/**
 * Multi-ingredient products and combination generics mapped explicitly to ALL of
 * their constituent active ingredients. Combination drugs must never be
 * collapsed down to the first ingredient alone.
 */
const COMBINATION_ALIASES: Record<string, string[]> = {
  'amoxicillin/clavulanate': ['amoxicillin', 'clavulanic acid'],
  'amoxicillin-clavulanate': ['amoxicillin', 'clavulanic acid'],
  'amoxicillin clavulanate': ['amoxicillin', 'clavulanic acid'],
  'amoxicillin/clavulanic acid': ['amoxicillin', 'clavulanic acid'],
  'amoxicillin clavulanic acid': ['amoxicillin', 'clavulanic acid'],
  'co-amoxiclav': ['amoxicillin', 'clavulanic acid'],
  coamoxiclav: ['amoxicillin', 'clavulanic acid'],
  augmentin: ['amoxicillin', 'clavulanic acid'],
  اوجمنتين: ['amoxicillin', 'clavulanic acid'],
  أوجمنتين: ['amoxicillin', 'clavulanic acid'],
  'trimethoprim/sulfamethoxazole': ['trimethoprim', 'sulfamethoxazole'],
  'trimethoprim-sulfamethoxazole': ['trimethoprim', 'sulfamethoxazole'],
  'trimethoprim sulfamethoxazole': ['trimethoprim', 'sulfamethoxazole'],
  'sulfamethoxazole/trimethoprim': ['sulfamethoxazole', 'trimethoprim'],
  'co-trimoxazole': ['trimethoprim', 'sulfamethoxazole'],
  cotrimoxazole: ['trimethoprim', 'sulfamethoxazole'],
  bactrim: ['trimethoprim', 'sulfamethoxazole'],
  septrin: ['trimethoprim', 'sulfamethoxazole'],
  كوتريموكسازول: ['trimethoprim', 'sulfamethoxazole'],
  'piperacillin/tazobactam': ['piperacillin', 'tazobactam'],
  'piperacillin-tazobactam': ['piperacillin', 'tazobactam'],
  tazocin: ['piperacillin', 'tazobactam'],
  'paracetamol/caffeine': ['paracetamol', 'caffeine'],
  'panadol extra': ['paracetamol', 'caffeine'],
  'losartan/hydrochlorothiazide': ['losartan', 'hydrochlorothiazide'],
  'hydrochlorothiazide/losartan': ['losartan', 'hydrochlorothiazide'],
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

function normalizeSingleIngredientSegment(raw: string): string[] {
  let value = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  if (!value) return [];

  const comboDirect = COMBINATION_ALIASES[value] ?? COMBINATION_ALIASES[arabicIngredientKey(value)];
  if (comboDirect) return [...comboDirect];

  for (const [alias, components] of Object.entries(COMBINATION_ALIASES)) {
    if (value === alias || value.startsWith(`${alias} `)) {
      return [...components];
    }
  }

  for (const [alias, canonical] of Object.entries(GENERIC_ALIASES)) {
    if (value === alias || value.startsWith(`${alias} `)) {
      return [canonical];
    }
  }

  const tokens = value.split(/[^a-z0-9\u0600-\u06FF-]+/).filter(Boolean);
  const filtered = tokens.filter((token) => !SALT_SUFFIXES.has(token) && !NON_INGREDIENT_WORDS.has(token));
  if (!filtered.length && !tokens.length) return [];

  const joined = filtered.join(' ');
  if (GENERIC_ALIASES[joined]) return [GENERIC_ALIASES[joined]];

  const first = filtered[0] ?? tokens[0] ?? '';
  if (!first) return [];
  if (/[\u0600-\u06FF]/.test(first)) {
    const arKey = arabicIngredientKey(first);
    if (COMBINATION_ALIASES[arKey]) return [...COMBINATION_ALIASES[arKey]];
    return [ARABIC_TO_GENERIC[arKey] ?? first];
  }
  if (COMBINATION_ALIASES[first]) return [...COMBINATION_ALIASES[first]];
  return [BRAND_TO_GENERIC[first] ?? GENERIC_ALIASES[first] ?? first];
}

/**
 * Extract ALL constituent active ingredients from a medication or product string.
 * Supports multi-ingredient combination products separated by `/`, `+`, `&`, `,`,
 * `and`, `with`, or known combination product aliases.
 */
export function extractDrugIngredients(name: string): string[] {
  const cleaned = String(name ?? '')
    .toLowerCase()
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/\(([^)]*)\)/g, ' $1 ')
    // Strip compound strengths such as "500mg/125mg", "400mg/57mg/5ml", "500/125 mg", "5 mg" BEFORE splitting combinations.
    .replace(/\b\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)*\s*(?:mg|g|mcg|µg|ug|ml|iu|units?|%|mg\/ml|mg\/5ml|mg\/dose)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return [];

  const wholeWithoutForms = cleaned
    .replace(/[^a-z0-9\u0600-\u06FF\s/+\-&,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (COMBINATION_ALIASES[wholeWithoutForms]) {
    return [...new Set(COMBINATION_ALIASES[wholeWithoutForms])];
  }
  for (const [alias, components] of Object.entries(COMBINATION_ALIASES)) {
    if (wholeWithoutForms === alias || wholeWithoutForms.startsWith(`${alias} `)) {
      return [...new Set(components)];
    }
  }

  // Split on combination delimiters only when they look like ingredient separators.
  const segments = wholeWithoutForms
    .split(/\s*(?:\/|\+|&|,|\band\b|\bwith\b|\s+مع\s+)\s*/i)
    .map((segment) => segment.replace(/[^a-z0-9\u0600-\u06FF\s-]+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const out: string[] = [];
  for (const segment of segments.length ? segments : [wholeWithoutForms]) {
    for (const ing of normalizeSingleIngredientSegment(segment)) {
      if (ing && !out.includes(ing)) out.push(ing);
    }
  }
  return out;
}

export function normalizeDrugName(name: string): string {
  return extractDrugIngredients(name)[0] ?? '';
}

const PRODUCT_FORM_WORDS = new Set<string>([
  ...NON_INGREDIENT_WORDS,
  'film',
  'coated',
  'effervescent',
  'chewable',
  'dispersible',
  'orodispersible',
  'oral',
  'vial',
  'vials',
  'ampoule',
  'ampoules',
  'sachet',
  'sachets',
  'suppository',
  'suppositories',
  'inhaler',
  'spray',
  'gel',
  'ophthalmic',
  'otic',
  'nasal',
  'topical',
  'injectable',
  'extended',
  'release',
  'modified',
  'delayed',
  'sustained',
  'powder',
  'granules',
  'lozenge',
  'patch',
  'emulsion',
  'tube',
  'bottle',
  'pack',
  'packs',
  'box',
  'blister',
]);

const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const EXTENDED_ARABIC_INDIC_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

function productAliasTokens(name: string): string[] {
  const value = String(name ?? '')
    .toLowerCase()
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\u066B/g, '.')
    .replace(/\u066C/g, ',')
    .replace(/[٠-٩]/g, (char) => String(ARABIC_INDIC_DIGITS.indexOf(char)))
    .replace(/[۰-۹]/g, (char) => String(EXTENDED_ARABIC_INDIC_DIGITS.indexOf(char)))
    .replace(/\([^)]*\)/g, ' ')
    .replace(/(\d+(?:[.,]\d+)?)\s*(mg|g|mcg|µg|ug|ml|iu|units?|%)(?=\b|\/)/g, (_match, rawNumber: string, rawUnit: string) => {
      const number = rawNumber.replace(',', '.').replace(/^0+(?=\d)/, '');
      const unit = rawUnit === 'unit' || rawUnit === 'units' ? 'iu' : rawUnit;
      return `${number}${unit}`;
    });

  return value
    .replace(/[^a-z0-9\u0600-\u06FF./%]+/g, ' ')
    .split(/\s+/)
    .map((token) => token.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean)
    .filter((token) => !/^[./%]+$/.test(token))
    .filter((token) => !PRODUCT_FORM_WORDS.has(token))
    .map((token) => (/[\u0600-\u06FF]/.test(token) ? token.replace(/^ال/, '') : token))
    .filter(Boolean);
}

/**
 * Normalize a product name/brand into a deterministic alias key used only for
 * exact product-level matching. Unlike normalizeDrugName(), this preserves
 * brand and strength tokens so a brand product is never confused with the
 * generic ingredient (e.g. "Concor 5 mg" must not resolve to the ingredient
 * alias "bisoprolol").
 */
export function normalizeProductAlias(name: string): string {
  return [...new Set(productAliasTokens(name))].sort().join(' ');
}

/** Strength/unit tokens (e.g. "5mg", "500mg/5ml") extracted from a product name. */
export function productStrengthTokens(name: string): string[] {
  return [...new Set(productAliasTokens(name).filter((token) => /^\d/.test(token)))];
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
  ingredients: string[];
  productKey: string;
  doseMg: number | null;
  dosesPerDay: number | null;
  detail: string;
};

function parseSingleDoseMg(text?: string | null): number | null {
  if (!text) return null;
  const normalized = String(text).trim().toLowerCase().replace(',', '.');
  // Unambiguous single-ingredient mass dose only (never guess mixed combinations or unknown units).
  const match = normalized.match(/^\s*(\d+(?:\.\d+)?)\s*(mg|g|mcg|µg|ug)\b/);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  const unit = match[2];
  if (unit === 'g') return value * 1000;
  if (unit === 'mg') return value;
  return value / 1000;
}

function parseDosesPerDay(text?: string | null): number | null {
  if (!text) return null;
  const normalized = String(text).trim().toLowerCase();
  if (/\b(?:once|qd|od|daily|q24h)\b|مرة يومياً|مرة واحدة/.test(normalized)) return 1;
  if (/\b(?:twice|bid|q12h|2x)\b|مرتين/.test(normalized)) return 2;
  if (/\b(?:tid|thrice|three times|q8h|3x)\b|3 مرات|ثلاث مرات/.test(normalized)) return 3;
  if (/\b(?:qid|four times|q6h|4x)\b|4 مرات|أربع مرات/.test(normalized)) return 4;
  return null;
}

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
    const ingredients = extractDrugIngredients(medication.name);
    if (!ingredients.length) continue;
    therapies.push({
      key: `medication:${medication.id}`,
      kind: 'medication',
      id: medication.id,
      name: medication.name,
      ingredient: ingredients[0],
      ingredients,
      productKey: normalizeProductAlias(medication.name),
      doseMg: ingredients.length === 1 ? parseSingleDoseMg(medication.dose ?? medication.name.match(/\b\d+(?:[.,]\d+)?\s*(?:mg|g|mcg|µg|ug)\b/i)?.[0]) : null,
      dosesPerDay: parseDosesPerDay(medication.frequency),
      detail: [medication.dose, medication.frequency, medication.route].filter(Boolean).join(' · '),
    });
  }

  for (const prescription of prescriptions) {
    for (const item of prescription.items) {
      if (!therapyActive(prescription, item.durationDays, now)) continue;
      const ingredients = extractDrugIngredients(item.medicationName);
      if (!ingredients.length) continue;
      therapies.push({
        key: `prescription:${prescription.id}:${item.id}`,
        kind: 'prescription',
        id: item.id,
        name: item.medicationName,
        ingredient: ingredients[0],
        ingredients,
        productKey: normalizeProductAlias(item.medicationName),
        doseMg: ingredients.length === 1 ? parseSingleDoseMg(item.dose ?? item.medicationName.match(/\b\d+(?:[.,]\d+)?\s*(?:mg|g|mcg|µg|ug)\b/i)?.[0]) : null,
        dosesPerDay: parseDosesPerDay(item.frequency),
        detail: [item.dose, item.frequency, item.durationDays ? `${item.durationDays} days` : null].filter(Boolean).join(' · '),
      });
    }
  }

  return therapies;
}

function matchedAllergyIngredient(allergy: AllergyRecord, therapy: Therapy): string | null {
  const allergyKeys = extractDrugIngredients(allergy.substance);
  if (!allergyKeys.length) return null;
  for (const allergyKey of allergyKeys) {
    for (const ing of therapy.ingredients) {
      if (ing === allergyKey || (allergyKey.length >= 4 && ing.includes(allergyKey)) || (ing.length >= 4 && allergyKey.includes(ing))) {
        return ing;
      }
      if (CLASS_MEMBERS[allergyKey]?.includes(ing)) return ing;
    }
  }
  return null;
}

const EMPTY_APPROVED_KNOWLEDGE: ApprovedMedicationKnowledge = {
  loaded: false,
  loadStatus: 'unavailable',
  loadError: null,
  interactions: [],
  safetyRules: [],
  crossReactivities: [],
  doseGuidelines: [],
  ingredientIdByAlias: {},
  ingredientNameById: {},
  productIdByAlias: {},
  productIngredientIdsByProductId: {},
  ambiguousProductAliasCount: 0,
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

/**
 * Map an explicit severity; unknown/unrecognized severities return null and
 * the rule is skipped. Unknown severity is never coerced to "moderate".
 */
function normalizedSeverity(value: string | null | undefined): ClinicalSeverity | null {
  const text = String(value ?? '').trim().toLowerCase();
  if (text === 'high' || text === 'major' || text === 'contraindicated' || text === 'contraindication') return 'high';
  if (text === 'moderate') return 'moderate';
  if (text === 'low' || text === 'minor') return 'low';
  if (text === 'info') return 'info';
  return null;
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

function resolveTherapyProductIds(therapy: Therapy, knowledge: ApprovedMedicationKnowledge): string[] {
  if (!knowledge.loaded || !therapy.productKey) return [];
  const ids = knowledge.productIdByAlias?.[therapy.productKey];
  return Array.isArray(ids) ? ids : [];
}

function resolveTherapyIngredientIds(therapy: Therapy, knowledge: ApprovedMedicationKnowledge): string[] {
  if (!knowledge.loaded) return [];
  const productIds = resolveTherapyProductIds(therapy, knowledge);
  const fromExactProduct = new Set<string>();
  for (const productId of productIds) {
    const productIngs = knowledge.productIngredientIdsByProductId?.[productId];
    if (Array.isArray(productIngs)) {
      for (const id of productIngs) fromExactProduct.add(id);
    }
  }
  if (fromExactProduct.size > 0) return [...fromExactProduct];

  const ids = new Set<string>();
  for (const ing of therapy.ingredients) {
    const matched = knowledge.ingredientIdByAlias?.[ing];
    if (Array.isArray(matched)) {
      for (const id of matched) ids.add(id);
    }
  }
  return [...ids];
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

  const allergyGroups = new Map<string, { allergy: AllergyRecord; matchedIngredient: string; therapies: Therapy[] }>();
  for (const allergy of input.allergies) {
    for (const therapy of therapies) {
      const matched = matchedAllergyIngredient(allergy, therapy);
      if (!matched) continue;
      const key = `${normalizeDrugName(allergy.substance)}::${matched}`;
      const group = allergyGroups.get(key) ?? { allergy, matchedIngredient: matched, therapies: [] };
      if (!group.therapies.some((item) => item.key === therapy.key)) group.therapies.push(therapy);
      allergyGroups.set(key, group);
    }
  }

  for (const [key, group] of allergyGroups) {
    const names = group.therapies.map((therapy) => therapy.name);
    checks.push({
      key: `allergy:${key}`,
      type: 'ALLERGY',
      severity: 'high',
      title: { ar: 'تعارض مع حساسية مسجلة', en: 'Recorded allergy conflict' },
      detail: {
        ar: `الحساسية المسجلة ضد «${group.allergy.substance}» تتطابق مع (${group.matchedIngredient}) في: ${names.join('، ')}${group.allergy.reaction ? ` — التفاعل المسجل: ${group.allergy.reaction}` : ''}.`,
        en: `The recorded allergy to “${group.allergy.substance}” matches (${group.matchedIngredient}) in: ${names.join(', ')}${group.allergy.reaction ? ` — recorded reaction: ${group.allergy.reaction}` : ''}.`,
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
    for (const ingredient of therapy.ingredients) {
      const list = ingredientGroups.get(ingredient) ?? [];
      if (!list.some((item) => item.key === therapy.key)) list.push(therapy);
      ingredientGroups.set(ingredient, list);
    }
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
  const productIdsByTherapy = new Map<string, string[]>();
  const therapyProductIds = (therapy: Therapy): string[] => {
    const cached = productIdsByTherapy.get(therapy.key);
    if (cached) return cached;
    const ids = resolveTherapyProductIds(therapy, knowledge);
    productIdsByTherapy.set(therapy.key, ids);
    return ids;
  };
  const seenInteractions = new Set<string>();
  for (const rule of knowledge.interactions) {
    const severity = normalizedSeverity(rule.severity);
    if (!severity) continue;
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
      const productIds = rule.productId ? [rule.productId] : [];
      if (!ingredientIds.length && !productIds.length) continue;
      const matchedTherapies = therapies.filter((therapy) => {
        if (productIds.length) {
          // Product-specific rules apply only to therapies with an exact,
          // unambiguous approved product match; if the rule also names an
          // ingredient, the matched product must contain that ingredient.
          if (!therapyProductIds(therapy).some((id) => productIds.includes(id))) return false;
          if (ingredientIds.length && !therapyIngredientIds(therapy).some((id) => ingredientIds.includes(id))) return false;
          return true;
        }
        return therapyIngredientIds(therapy).some((id) => ingredientIds.includes(id));
      });
      if (!matchedTherapies.length) continue;

      const severity = normalizedSeverity(applicability.severity ?? null);
      if (!severity) continue;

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
      const checkType: MedicationSafetyCheck['type'] =
        rule.ruleType === 'RENAL_RESTRICTION'
          ? 'RENAL'
          : rule.ruleType === 'HEPATIC_RESTRICTION'
            ? 'HEPATIC'
            : rule.ruleType === 'PREGNANCY'
              ? 'PREGNANCY'
              : rule.ruleType === 'LACTATION'
                ? 'LACTATION'
                : rule.ruleType === 'CONTRAINDICATION'
                  ? 'CONTRAINDICATION'
                  : rule.ruleType === 'AGE_RESTRICTION' && applicability.maxAgeExclusive !== undefined && applicability.maxAgeExclusive <= 18
                    ? 'PEDIATRIC'
                    : 'SAFETY_RULE';
      if (checkType === 'RENAL') renalFlags += 1;
      else safetyRuleMatches += 1;
      const evidence = uniqueEvidence(rule.evidence);
      checks.push({
        key,
        type: checkType,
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

    // Approved AllergyCrossReactivity rules
    const seenCrossReactivities = new Set<string>();
    for (const cross of knowledge.crossReactivities ?? []) {
      const evidence = uniqueEvidence(cross.evidence);
      const crossSeverity = normalizedSeverity(cross.severity);
      if (!crossSeverity || !evidence.length) continue;
      for (const allergy of input.allergies) {
        const allergyIngIds = new Set<string>();
        for (const ingName of extractDrugIngredients(allergy.substance)) {
          for (const id of knowledge.ingredientIdByAlias?.[ingName] ?? []) allergyIngIds.add(id);
        }
        const allergyOnA = allergyIngIds.has(cross.ingredientAId);
        const allergyOnB = allergyIngIds.has(cross.ingredientBId);
        if (!allergyOnA && !allergyOnB) continue;
        const targetId = allergyOnA ? cross.ingredientBId : cross.ingredientAId;
        const matched = therapies.filter((therapy) => therapyIngredientIds(therapy).includes(targetId));
        if (!matched.length) continue;
        const crossKey = `cross-allergy:${cross.id}:${allergy.id}`;
        if (seenCrossReactivities.has(crossKey)) continue;
        seenCrossReactivities.add(crossKey);
        safetyRuleMatches += 1;
        checks.push({
          key: crossKey,
          type: 'ALLERGY',
          severity: crossSeverity,
          title: { ar: `حساسية متصالبة: ${cross.ingredientAName} ↔ ${cross.ingredientBName}`, en: `Allergy cross-reactivity: ${cross.ingredientAName} ↔ ${cross.ingredientBName}` },
          detail: {
            ar: `الحساسية المسجلة ضد «${allergy.substance}» تحمل تفاعلاً متصالبًا (${cross.relationship}) مع: ${matched.map((t) => t.name).join('، ')}. ${cross.clinicalNotes.ar}`,
            en: `Allergy to “${allergy.substance}” has approved cross-reactivity (${cross.relationship}) with: ${matched.map((t) => t.name).join(', ')}. ${cross.clinicalNotes.en}`,
          },
          recommendation: {
            ar: 'تحقق من شدة الحساسية السابقة وقيّم البدائل قبل الاستمرار.',
            en: 'Review prior reaction history and consider an alternative without cross-reactivity.',
          },
          source: {
            ar: evidence[0]?.sourceName ?? 'قاعدة حساسية متصالبة معتمدة',
            en: evidence[0]?.sourceName ?? 'Approved allergy cross-reactivity rule',
          },
          sourceUrl: evidence.find((item) => item.url)?.url ?? undefined,
          medications: [...new Set(matched.map((item) => item.name))],
          knowledge: {
            kind: 'AllergyCrossReactivity',
            id: cross.id,
            reviewStatus: 'APPROVED',
            reviewedAt: cross.reviewedAt,
            severity: crossSeverity,
            reason: cross.clinicalNotes.en,
            evidence,
          },
        });
      }
    }

    // Approved DoseGuidelines & Organ/Condition DoseAdjustments (hepatic, pregnancy, lactation, pediatric, dose limits)
    const conditionText = (input.conditions ?? []).map((c) => `${c.name} ${c.code ?? ''}`.toLowerCase()).join(' | ');
    const hasHepaticCondition = /hepat|liver|cirrho|jaundice|alt|ast|كبد|تليف/.test(conditionText);
    const hasPregnancy = /pregnan|gestat|trimester|gravid|حمل|حامل/.test(conditionText);
    const hasLactation = /lactat|breastfeed|nursing|رضاعة|مرضع/.test(conditionText);
    for (const guideline of knowledge.doseGuidelines ?? []) {
      const evidence = uniqueEvidence(guideline.evidence);
      if (!evidence.length) continue;
      const matched = therapies.filter((therapy) => {
        if (guideline.productId) return therapyProductIds(therapy).includes(guideline.productId);
        return guideline.ingredientId ? therapyIngredientIds(therapy).includes(guideline.ingredientId) : false;
      });
      if (!matched.length) continue;

      if (guideline.patientGroup === 'PEDIATRIC' && (age === null || age >= 18)) continue;
      if (guideline.patientGroup === 'PREGNANCY' && !hasPregnancy) continue;
      if (guideline.patientGroup === 'LACTATION' && !hasLactation) continue;

      const guidelineSev = normalizedSeverity(guideline.severity);
      if (guidelineSev) {
        const ageViolated =
          (guideline.minimumAge !== null && age !== null && age < guideline.minimumAge)
          || (guideline.maximumAge !== null && age !== null && age >= guideline.maximumAge);
        const doseExceeded = matched.some((t) => {
          if (t.doseMg === null) return false;
          const singleOk = guideline.doseUnitCode?.toLowerCase() === 'mg' && guideline.doseMaximum !== null
            ? t.doseMg <= guideline.doseMaximum
            : true;
          const dailyMg = t.dosesPerDay !== null ? t.doseMg * t.dosesPerDay : null;
          const dailyOk = dailyMg !== null && guideline.maximumDailyUnitCode?.toLowerCase() === 'mg' && guideline.maximumDailyDose !== null
            ? dailyMg <= guideline.maximumDailyDose
            : true;
          return !singleOk || !dailyOk;
        });

        if (doseExceeded || ageViolated) {
          const gKey = `dose-guideline:${guideline.id}`;
          if (!seenSafetyRules.has(gKey)) {
            seenSafetyRules.add(gKey);
            safetyRuleMatches += 1;
            checks.push({
              key: gKey,
              type: doseExceeded ? 'DOSE_LIMIT' : 'PEDIATRIC',
              severity: guidelineSev,
              title: doseExceeded
                ? { ar: 'تجاوز حد الجرعة المعتمد', en: 'Approved dose limit check' }
                : { ar: 'تنبيه عمر المريض للجرعة المعتمدة', en: 'Approved age limit dosing alert' },
              detail: {
                ar: guideline.warnings || `تحقق من الجرعة أو الفئة العمرية (${guideline.patientGroup}) للأدوية: ${matched.map((t) => t.name).join('، ')}.`,
                en: guideline.warnings || `Verify dose/age parameters (${guideline.patientGroup}) for: ${matched.map((t) => t.name).join(', ')}.`,
              },
              recommendation: {
                ar: 'راجع الجرعة المفردة واليومية مقابل الدليل المعتمد قبل الاستمرار.',
                en: 'Verify single and total daily dose against the approved guideline before continuing.',
              },
              source: {
                ar: evidence[0]?.sourceName ?? 'دليل جرعات سريري معتمد',
                en: evidence[0]?.sourceName ?? 'Approved clinical dose guideline',
              },
              sourceUrl: evidence.find((item) => item.url)?.url ?? undefined,
              medications: [...new Set(matched.map((item) => item.name))],
              knowledge: {
                kind: 'DoseGuideline',
                id: guideline.id,
                reviewStatus: 'APPROVED',
                reviewedAt: guideline.reviewedAt,
                severity: guidelineSev,
                reason: guideline.warnings ?? `Guideline check (${guideline.patientGroup})`,
                evidence,
              },
            });
          }
        }
      }

      for (const adj of guideline.adjustments ?? []) {
        const adjSev = normalizedSeverity(adj.severity);
        if (!adjSev) continue;
        if (adj.organ === 'RENAL') {
          if (!egfr) continue;
          if (adj.maxEgfrExclusive !== null && adj.maxEgfrExclusive !== undefined && !(egfr.value < adj.maxEgfrExclusive)) continue;
          if (adj.minEgfrInclusive !== null && adj.minEgfrInclusive !== undefined && !(egfr.value >= adj.minEgfrInclusive)) continue;
        } else if (adj.organ === 'HEPATIC' && !hasHepaticCondition) {
          continue;
        } else if (adj.organ === 'PREGNANCY' && !hasPregnancy) {
          continue;
        } else if (adj.organ === 'LACTATION' && !hasLactation) {
          continue;
        } else if (!['RENAL', 'HEPATIC', 'PREGNANCY', 'LACTATION'].includes(adj.organ)) {
          continue;
        }

        const adjKey = `dose-adj:${guideline.id}:${adj.id}`;
        if (seenSafetyRules.has(adjKey)) continue;
        seenSafetyRules.add(adjKey);
        const adjType: MedicationSafetyCheck['type'] =
          adj.organ === 'RENAL'
            ? 'RENAL'
            : adj.organ === 'HEPATIC'
              ? 'HEPATIC'
              : adj.organ === 'PREGNANCY'
                ? 'PREGNANCY'
                : 'LACTATION';
        if (adjType === 'RENAL') renalFlags += 1;
        else safetyRuleMatches += 1;
        checks.push({
          key: adjKey,
          type: adjType,
          severity: adjSev,
          title: { ar: `تعديل جرعة معتمد (${adj.organ})`, en: `Approved ${adj.organ.toLowerCase()} dose adjustment` },
          detail: { ar: adj.description, en: adj.description },
          recommendation: {
            ar: 'طبّق تعديل الجرعة المعتمد بناءً على حالة المريض ووظائف الأعضاء.',
            en: 'Review approved dose adjustment requirements before prescribing or dispensing.',
          },
          source: {
            ar: evidence[0]?.sourceName ?? 'دليل تعديل الجرعات المعتمد',
            en: evidence[0]?.sourceName ?? 'Approved dose adjustment guideline',
          },
          sourceUrl: evidence.find((item) => item.url)?.url ?? undefined,
          medications: [...new Set(matched.map((item) => item.name))],
          knowledge: {
            kind: 'DoseGuideline',
            id: guideline.id,
            reviewStatus: 'APPROVED',
            reviewedAt: guideline.reviewedAt,
            severity: adjSev,
            reason: adj.description,
            evidence,
          },
        });
      }
    }
  }

  const severityRank: Record<string, number> = { high: 0, moderate: 1, low: 2, info: 3 };
  checks.sort((a, b) => severityRankOf(a.severity) - severityRankOf(b.severity));

  const approvedRuleCount =
    knowledge.interactions.length
    + knowledge.safetyRules.length
    + (knowledge.crossReactivities?.length ?? 0)
    + (knowledge.doseGuidelines?.length ?? 0);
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
      knowledgeLoadStatus: knowledge.loadStatus ?? (knowledge.loaded ? 'loaded' : 'unavailable'),
      knowledgeLoadError: knowledge.loadError ?? null,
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
