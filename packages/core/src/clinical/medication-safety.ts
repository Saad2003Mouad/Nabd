import type {
  AllergyRecord,
  ClinicalText,
  ConditionRecord,
  LabOrderRecord,
  MedicationRecord,
  MedicationSafetyCheck,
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

type InteractionRule = {
  id: string;
  a: string[];
  b: string[];
  severity: 'high' | 'moderate';
  title: ClinicalText;
  detail: ClinicalText;
  recommendation: ClinicalText;
  source: ClinicalText;
  sourceUrl: string;
};

const INTERACTION_RULES: InteractionRule[] = [
  {
    id: 'warfarin-nsaid',
    a: ['warfarin'],
    b: CLASS_MEMBERS.nsaid,
    severity: 'high',
    title: { ar: 'وارفارين مع مضاد التهاب غير ستيرويدي', en: 'Warfarin with an NSAID' },
    detail: {
      ar: 'الاستخدام المتزامن يزيد خطر النزف الهضمي والكبير، بما في ذلك مع الأسبرين بجرعة منخفضة.',
      en: 'Concurrent use increases gastrointestinal and major bleeding risk, including with low-dose aspirin.',
    },
    recommendation: {
      ar: 'راجع دواعي الاستخدام وبدائل الألم، وقيّم مراقبة INR وأعراض النزف قبل الاستمرار.',
      en: 'Review the indication and analgesic alternatives, and assess INR monitoring and bleeding precautions before continuing.',
    },
    source: { ar: 'ملصق وارفارين FDA وإرشادات ACC/AHA', en: 'FDA warfarin labeling; ACC/AHA guidance' },
    sourceUrl: 'https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=72d3ea20-27e4-4368-a666-a9b76530dbb9',
  },
  {
    id: 'warfarin-metronidazole',
    a: ['warfarin'],
    b: ['metronidazole'],
    severity: 'high',
    title: { ar: 'وارفارين مع ميترونيدازول', en: 'Warfarin with metronidazole' },
    detail: {
      ar: 'ميترونيدازول يثبط استقلاب وارفارين ويرفع INR وخطر النزف.',
      en: 'Metronidazole inhibits warfarin metabolism and can raise INR and bleeding risk.',
    },
    recommendation: {
      ar: 'تحقق من INR بشكل أوثق أثناء المضاد الحيوي وبعده، وراجع تعديل الجرعة مع المتابعة.',
      en: 'Check INR more closely during and after the antibiotic, and review dose adjustment with follow-up.',
    },
    source: { ar: 'ملصق وارفارين FDA', en: 'FDA warfarin labeling' },
    sourceUrl: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=541c9a70-adaf-4ef3-94ba-4ad4e70dfa057',
  },
  {
    id: 'warfarin-trimethoprim',
    a: ['warfarin'],
    b: ['trimethoprim', 'cotrimoxazole', 'co-trimoxazole', 'sulfamethoxazole'],
    severity: 'high',
    title: { ar: 'وارفارين مع تريميثوبريم', en: 'Warfarin with trimethoprim' },
    detail: {
      ar: 'تريميثوبريم/سلفاميثوكسازول يرفع تأثير وارفارين وINR بشكل ملحوظ.',
      en: 'Trimethoprim/sulfamethoxazole can markedly increase warfarin effect and INR.',
    },
    recommendation: {
      ar: 'راجع بديلًا مضادًا حيويًا أو خطة مراقبة INR وتعديل الجرعة.',
      en: 'Consider an alternative antibiotic or a clear INR monitoring and dose-adjustment plan.',
    },
    source: { ar: 'ملصق وارفارين FDA', en: 'FDA warfarin labeling' },
    sourceUrl: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=541c9a70-adaf-4ef3-94ba-4ad4e70dfa057',
  },
  {
    id: 'acei-arb-spironolactone',
    a: [...CLASS_MEMBERS.acei, ...CLASS_MEMBERS.arb],
    b: ['spironolactone', 'eplerenone'],
    severity: 'moderate',
    title: { ar: 'مثبط ACE/ARB مع مدر مدر للبوتاسيوم', en: 'ACE inhibitor/ARB with a potassium-sparing diuretic' },
    detail: {
      ar: 'التركيب يزيد خطر فرط بوتاسيوم الدم، خاصة مع ضعف الكلى أو مكملات البوتاسيوم.',
      en: 'The combination increases hyperkalemia risk, especially with kidney impairment or potassium supplements.',
    },
    recommendation: {
      ar: 'راجع البوتاسيوم ووظائف الكلى قبل البدء وبعد تعديل الجرعة، وحدد خطة متابعة.',
      en: 'Review potassium and kidney function before starting and after dose changes, and set a monitoring plan.',
    },
    source: { ar: 'إرشادات قصور القلب ACC/AHA/HFSA وملصقات المنتجات', en: 'ACC/AHA/HFSA heart failure guidance; product labeling' },
    sourceUrl: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=650bf1c1-b7f1-4e5b-a9f0-3a2e31b98dd3',
  },
  {
    id: 'ssri-tramadol',
    a: CLASS_MEMBERS.ssri,
    b: ['tramadol'],
    severity: 'moderate',
    title: { ar: 'مضاد SSRI مع ترامادول', en: 'SSRI with tramadol' },
    detail: {
      ar: 'قد يزيد خطر متلازمة السيروتونين والنوبات، خاصة مع أدوية أخرى مؤثرة على السيروتونين.',
      en: 'May increase serotonin syndrome and seizure risk, particularly with other serotonergic medicines.',
    },
    recommendation: {
      ar: 'راجع بديلًا مسكنًا أو خطة مراقبة الأعراض التفاعلية والنوبات.',
      en: 'Review an alternative analgesic or a monitoring plan for serotonergic symptoms and seizures.',
    },
    source: { ar: 'ملصق ترامادول FDA', en: 'FDA tramadol labeling' },
    sourceUrl: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6b0b95b2-ae4c-42e8-9f2e-bcdaffda62e2',
  },
  {
    id: 'macrolide-simvastatin',
    a: ['clarithromycin', 'erythromycin'],
    b: ['simvastatin'],
    severity: 'high',
    title: { ar: 'ماكروليد مع سيمفاستاتين', en: 'Macrolide with simvastatin' },
    detail: {
      ar: 'كلاريثرومايسين/إريثرومايسين يرفعان تركيز سيمفاستاتين وخطر اعتلال العضل والانحلال الربيدومي.',
      en: 'Clarithromycin/erythromycin increase simvastatin exposure and the risk of myopathy and rhabdomyolysis.',
    },
    recommendation: {
      ar: 'أوقف سيمفاستاتين مؤقتًا أو استخدم مضادًا حيويًا/ستاتينًا بديلًا وفق البروتوكول.',
      en: 'Consider holding simvastatin or using an alternative antibiotic/statin according to protocol.',
    },
    source: { ar: 'ملصق سيمفاستاتين FDA', en: 'FDA simvastatin labeling' },
    sourceUrl: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c85d6d02-6cf6-4995-a590-cfca302ea0c9',
  },
  {
    id: 'methotrexate-nsaid',
    a: ['methotrexate'],
    b: CLASS_MEMBERS.nsaid,
    severity: 'high',
    title: { ar: 'ميثوتريكسات مع مضاد التهاب غير ستيرويدي', en: 'Methotrexate with an NSAID' },
    detail: {
      ar: 'قد يقلل NSAID تصفية ميثوتريكسات ويزيد سميته، خاصة مع جرعات أعلى أو ضعف الكلى.',
      en: 'NSAIDs may reduce methotrexate clearance and increase toxicity, especially with higher doses or kidney impairment.',
    },
    recommendation: {
      ar: 'راجع دواعي الاستخدام والجرعة ووظائف الكلى وخطة مراقبة الدم قبل الاستمرار.',
      en: 'Review indication, dose, kidney function, and hematologic monitoring before continuing.',
    },
    source: { ar: 'ملصق ميثوتريكسات FDA', en: 'FDA methotrexate labeling' },
    sourceUrl: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d0075461-0e7e-4967-9c9b-d6440e912c0e',
  },
];

function hasIngredient(therapies: Therapy[], ingredients: string[]): Therapy[] {
  return therapies.filter((therapy) => ingredients.includes(therapy.ingredient));
}

export function buildMedicationSafety(input: {
  patient: PatientDemographics;
  allergies: AllergyRecord[];
  conditions?: ConditionRecord[];
  medications: MedicationRecord[];
  prescriptions: PrescriptionRecord[];
  labs: LabOrderRecord[];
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
  const seenInteractions = new Set<string>();
  for (const rule of INTERACTION_RULES) {
    const sideA = hasIngredient(therapies, rule.a);
    const sideB = hasIngredient(therapies, rule.b);
    if (!sideA.length || !sideB.length) continue;
    for (const a of sideA) {
      for (const b of sideB) {
        if (a.ingredient === b.ingredient) continue;
        const pairKey = [a.ingredient, b.ingredient].sort().join('::');
        const key = `${rule.id}:${pairKey}`;
        if (seenInteractions.has(key)) continue;
        seenInteractions.add(key);
        interactionMatches += 1;
        checks.push({
          key: `interaction:${key}`,
          type: 'INTERACTION',
          severity: rule.severity,
          title: rule.title,
          detail: {
            ar: `${rule.detail.ar} الدواؤان: ${a.name} + ${b.name}.`,
            en: `${rule.detail.en} Medicines: ${a.name} + ${b.name}.`,
          },
          recommendation: rule.recommendation,
          source: rule.source,
          sourceUrl: rule.sourceUrl,
          medications: [a.name, b.name],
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
  if (egfr) {
    const metformin = hasIngredient(therapies, ['metformin']);
    const nsaids = hasIngredient(therapies, CLASS_MEMBERS.nsaid);

    if (metformin.length && egfr.value < 30) {
      renalFlags += 1;
      checks.push({
        key: 'renal:metformin:contraindicated',
        type: 'RENAL',
        severity: 'high',
        title: { ar: 'ميتفورمين مع وظائف كلى منخفضة', en: 'Metformin with severely reduced kidney function' },
        detail: {
          ar: `eGFR المحسوب ${egfr.value} mL/min/1.73m² (${egfr.stage}). ميتفورمين غير موصى به عند eGFR أقل من 30 بسبب خطر الحماض اللبني.`,
          en: `Calculated eGFR is ${egfr.value} mL/min/1.73m² (${egfr.stage}). Metformin is not recommended below eGFR 30 because of lactic acidosis risk.`,
        },
        recommendation: {
          ar: 'راجع إيقاف ميتفورمين وبدائل ضبط السكر مع الطبيب المعالج فورًا.',
          en: 'Review stopping metformin and glycemic alternatives with the treating clinician promptly.',
        },
        source: { ar: 'ملصق ميتفورمين FDA وإرشادات KDIGO', en: 'FDA metformin labeling; KDIGO guidance' },
        medications: metformin.map((item) => item.name),
      });
    } else if (metformin.length && egfr.value < 45) {
      renalFlags += 1;
      checks.push({
        key: 'renal:metformin:caution',
        type: 'RENAL',
        severity: 'moderate',
        title: { ar: 'ميتفورمين مع انخفاض وظائف الكلى', en: 'Metformin with reduced kidney function' },
        detail: {
          ar: `eGFR المحسوب ${egfr.value} mL/min/1.73m² (${egfr.stage}). يُذكر عدم البدء بميتفورمين عند eGFR 30–44، ويُعدّل أو يُوقف عند الهبوط اللاحق.`,
          en: `Calculated eGFR is ${egfr.value} mL/min/1.73m² (${egfr.stage}). Initiation is not recommended at eGFR 30–44, and dose should be reviewed if kidney function declines.`,
        },
        recommendation: {
          ar: 'راجع الجرعة ووظائف الكلى بشكل دوري، وأعد التقييم مع أي هبوط جديد.',
          en: 'Review the dose and kidney function periodically, and reassess with any further decline.',
        },
        source: { ar: 'ملصق ميتفورمين FDA وإرشادات KDIGO', en: 'FDA metformin labeling; KDIGO guidance' },
        medications: metformin.map((item) => item.name),
      });
    }

    for (const nsaid of nsaids) {
      if (egfr.value >= 60) continue;
      const severe = egfr.value < 30;
      const key = `renal:nsaid:${severe ? 'severe' : 'moderate'}`;
      if (checks.some((check) => check.key === key)) continue;
      renalFlags += 1;
      checks.push({
        key,
        type: 'RENAL',
        severity: severe ? 'high' : 'moderate',
        title: { ar: 'مضاد التهاب غير ستيرويدي مع ضعف الكلى', en: 'NSAID with reduced kidney function' },
        detail: {
          ar: `eGFR المحسوب ${egfr.value} mL/min/1.73m² (${egfr.stage}). NSAIDs قد تسبب تفاقم وظائف الكلى واحتباس السوائل.`,
          en: `Calculated eGFR is ${egfr.value} mL/min/1.73m² (${egfr.stage}). NSAIDs may worsen kidney function and fluid retention.`,
        },
        recommendation: {
          ar: 'راجع بديلًا مسكنًا ومدى الحاجة للاستمرار، مع متابعة الكلى والضغط والسوائل.',
          en: 'Review an analgesic alternative and the need to continue, with kidney function, blood pressure, and fluid monitoring.',
        },
        source: { ar: 'إرشادات KDIGO وملصقات NSAIDs', en: 'KDIGO guidance; NSAID product labeling' },
        medications: nsaids.map((item) => item.name),
      });
      break;
    }

    if (egfr.value < 30 && renalFlags === 0 && therapies.length) {
      renalFlags += 1;
      checks.push({
        key: 'renal:review',
        type: 'RENAL',
        severity: 'moderate',
        title: { ar: 'مراجعة جرعات الأدوية مع ضعف الكلى', en: 'Review medication doses with reduced kidney function' },
        detail: {
          ar: `eGFR المحسوب ${egfr.value} mL/min/1.73m² (${egfr.stage}) مع ${therapies.length} دواء نشط. ليست كل الجرعات مناسبة عند هذه الوظيفة الكلوية.`,
          en: `Calculated eGFR is ${egfr.value} mL/min/1.73m² (${egfr.stage}) with ${therapies.length} active medicines. Not every dose is appropriate at this kidney function.`,
        },
        recommendation: {
          ar: 'راجع جرعات الأدوية التي تُطرح كلويًا مع مرجع دوائي وصيدلي قبل الاستمرار.',
          en: 'Review renally cleared medicines against a current drug reference and pharmacist review before continuing.',
        },
        source: { ar: 'إرشادات KDIGO لجرعات الأدوية', en: 'KDIGO guidance on drug dosing' },
        medications: therapies.map((item) => item.name),
      });
    }
  }

  const severityRank: Record<string, number> = { high: 0, moderate: 1, low: 2, info: 3 };
  checks.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  return {
    checks,
    activeTherapies: therapies.length,
    allergyMatches: allergyGroups.size,
    duplicateGroups,
    interactionMatches,
    renalFlags,
    egfr,
    coverage: {
      interactionRuleCount: INTERACTION_RULES.length,
      comprehensive: false,
      label: { ar: 'قواعد تفاعلات أولية محدودة', en: 'Limited starter interaction rules' },
      disclaimer: {
        ar: 'هذه القواعد الأولية لا تغني عن قاعدة بيانات تفاعلات دوائية مرخّصة ومحدثة ولا عن مراجعة الصيدلي السريري. غياب التنبيه لا يعني انعدام الخطر.',
        en: 'These starter rules are not a substitute for a licensed, current drug-interaction database or clinical pharmacist review. Absence of an alert does not mean absence of risk.',
      },
    },
  };
}
