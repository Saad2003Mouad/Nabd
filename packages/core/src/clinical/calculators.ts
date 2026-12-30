import type {
  CalculatorCategory,
  CalculatorDefinition,
  CalculatorField,
  CalculatorOutput,
  CalculatorResult,
  CalculatorValues,
  ClinicalSeverity,
  ClinicalText,
  PublicCalculatorDefinition,
} from './types';
import { ckdEpi2021, cockcroftGault, egfrStage } from './renal';

const text = (ar: string, en: string): ClinicalText => ({ ar, en });

function fmt(value: number, digits = 1): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(value);
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function numberValue(values: CalculatorValues, id: string): number {
  const value = values[id];
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) throw new ClinicalCalculationError('قيمة رقمية غير صالحة', id);
  return parsed;
}

function stringValue(values: CalculatorValues, id: string): string {
  return String(values[id] ?? '');
}

function booleanValue(values: CalculatorValues, id: string): boolean {
  return values[id] === true;
}

export class ClinicalCalculationError extends Error {
  field?: string;
  clinicalMessage: ClinicalText;

  constructor(message: string, field?: string, clinicalMessage?: ClinicalText) {
    super(message);
    this.name = 'ClinicalCalculationError';
    this.field = field;
    this.clinicalMessage = clinicalMessage ?? { ar: message, en: message };
  }
}

export type CalculatorValidation =
  | { ok: true; values: CalculatorValues }
  | { ok: false; issues: { field: string; message: ClinicalText }[] };

function defaultFor(field: CalculatorField): number | boolean | string | undefined {
  if (field.defaultValue !== undefined) return field.defaultValue;
  if (field.type === 'boolean') return false;
  return undefined;
}

export function validateCalculatorInputs(id: string, raw: unknown): CalculatorValidation {
  const definition = getCalculator(id);
  if (!definition) {
    return { ok: false, issues: [{ field: 'calculatorId', message: text('الحاسبة غير موجودة', 'Calculator not found') }] };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, issues: [{ field: 'inputs', message: text('أدخل قيم الحاسبة', 'Enter calculator values') }] };
  }
  const record = raw as Record<string, unknown>;
  const values: CalculatorValues = {};
  const issues: { field: string; message: ClinicalText }[] = [];

  for (const field of definition.fields) {
    const required = field.required !== false;
    const incoming = record[field.id];

    if (field.type === 'boolean') {
      if (incoming === undefined || incoming === null || incoming === '') {
        values[field.id] = Boolean(defaultFor(field));
      } else if (incoming === true || incoming === 'true' || incoming === '1' || incoming === 1) {
        values[field.id] = true;
      } else if (incoming === false || incoming === 'false' || incoming === '0' || incoming === 0) {
        values[field.id] = false;
      } else {
        issues.push({ field: field.id, message: text('اختر نعم أو لا', 'Choose yes or no') });
      }
      continue;
    }

    if (field.type === 'select') {
      const rawValue = incoming === undefined || incoming === null ? defaultFor(field) : incoming;
      if (rawValue === undefined || rawValue === '') {
        if (required) issues.push({ field: field.id, message: text('هذا الحقل مطلوب', 'This field is required') });
        continue;
      }
      const value = String(rawValue);
      if (!field.options?.some((option) => option.value === value)) {
        issues.push({ field: field.id, message: text('اختر قيمة من القائمة', 'Choose a value from the list') });
        continue;
      }
      values[field.id] = value;
      continue;
    }

    if (incoming === undefined || incoming === null || incoming === '') {
      const fallback = defaultFor(field);
      if (fallback !== undefined) values[field.id] = fallback as number;
      else if (required) issues.push({ field: field.id, message: text('هذا الحقل مطلوب', 'This field is required') });
      continue;
    }

    const numeric = typeof incoming === 'number' ? incoming : Number(String(incoming).replace(/,/g, '.').trim());
    if (!Number.isFinite(numeric)) {
      issues.push({ field: field.id, message: text('أدخل رقمًا صالحًا', 'Enter a valid number') });
      continue;
    }
    if (field.min !== undefined && numeric < field.min) {
      issues.push({ field: field.id, message: text(`القيمة يجب ألا تقل عن ${field.min}`, `Value must be at least ${field.min}`) });
      continue;
    }
    if (field.max !== undefined && numeric > field.max) {
      issues.push({ field: field.id, message: text(`القيمة يجب ألا تزيد عن ${field.max}`, `Value must not exceed ${field.max}`) });
      continue;
    }
    values[field.id] = numeric;
  }

  return issues.length ? { ok: false, issues } : { ok: true, values };
}

function severityForScore(high: boolean, moderate = false): ClinicalSeverity {
  return high ? 'high' : moderate ? 'moderate' : 'info';
}

const ageField: CalculatorField = {
  id: 'age',
  type: 'number',
  label: text('العمر', 'Age'),
  unit: 'years',
  min: 18,
  max: 120,
  step: 1,
  required: true,
};

const sexField: CalculatorField = {
  id: 'sex',
  type: 'select',
  label: text('الجنس', 'Sex'),
  options: [
    { value: 'male', label: text('ذكر', 'Male') },
    { value: 'female', label: text('أنثى', 'Female') },
  ],
  required: true,
};

const CALCULATORS: CalculatorDefinition[] = [
  {
    id: 'bmi',
    version: '1.0',
    category: 'vitals',
    title: text('مؤشر كتلة الجسم', 'Body mass index'),
    description: text('تصنيف الوزن بالنسبة للطول للبالغين.', 'Adult weight classification relative to height.'),
    formula: 'BMI = weight (kg) / height (m)²',
    fields: [
      { id: 'weightKg', type: 'number', label: text('الوزن', 'Weight'), unit: 'kg', min: 1, max: 500, step: 0.1, required: true },
      { id: 'heightCm', type: 'number', label: text('الطول', 'Height'), unit: 'cm', min: 30, max: 300, step: 0.1, required: true },
    ],
    references: [{ label: text('تصنيف منظمة الصحة العالمية للبالغين', 'WHO adult classification'), url: 'https://www.who.int/health-topics/obesity' }],
    limitations: [
      text('للبالغين فقط. تصنيف الأطفال والمراهقين يعتمد على العمر والجنس ومخططات النمو.', 'Adults only. Children and adolescents require age- and sex-specific growth charts.'),
      text('لا يقيس تركيب الجسم، وقد يتأثر بالوذمة والحمل والرياضيين.', 'Does not measure body composition and may be misleading with edema, pregnancy, or high muscle mass.'),
    ],
    compute(values) {
      const weight = numberValue(values, 'weightKg');
      const heightM = numberValue(values, 'heightCm') / 100;
      if (heightM <= 0) throw new ClinicalCalculationError('الطول غير صالح', 'heightCm');
      const bmi = weight / (heightM * heightM);
      const rounded = round(bmi, 1);
      let interpretation: ClinicalText;
      let severity: ClinicalSeverity = 'info';
      if (rounded < 18.5) {
        interpretation = text('نقص في الوزن', 'Underweight');
        severity = 'moderate';
      } else if (rounded < 25) {
        interpretation = text('وزن ضمن النطاق الطبيعي', 'Within the normal range');
      } else if (rounded < 30) {
        interpretation = text('زيادة في الوزن', 'Overweight');
        severity = 'moderate';
      } else if (rounded < 35) {
        interpretation = text('سمنة درجة أولى', 'Obesity class I');
        severity = 'moderate';
      } else if (rounded < 40) {
        interpretation = text('سمنة درجة ثانية', 'Obesity class II');
        severity = 'high';
      } else {
        interpretation = text('سمنة درجة ثالثة', 'Obesity class III');
        severity = 'high';
      }
      return {
        value: rounded,
        display: fmt(rounded, 1),
        interpretation,
        severity,
        breakdown: [{ label: text('الطول بالمتر المربع', 'Height squared'), value: `${fmt(heightM * heightM, 2)} m²` }],
      };
    },
  },
  {
    id: 'bsa-mosteller',
    version: '1.0',
    category: 'vitals',
    title: text('مساحة سطح الجسم (Mosteller)', 'Body surface area (Mosteller)'),
    description: text('تقدير مساحة سطح الجسم المستخدم في بعض حسابات الجرعات.', 'Estimated body surface area used in some dosing calculations.'),
    formula: 'BSA = √(height (cm) × weight (kg) / 3600)',
    fields: [
      { id: 'heightCm', type: 'number', label: text('الطول', 'Height'), unit: 'cm', min: 30, max: 300, step: 0.1, required: true },
      { id: 'weightKg', type: 'number', label: text('الوزن', 'Weight'), unit: 'kg', min: 1, max: 500, step: 0.1, required: true },
    ],
    references: [{ label: text('Mosteller RD, 1987', 'Mosteller RD, 1987'), url: 'https://pubmed.ncbi.nlm.nih.gov/3650688/' }],
    limitations: [
      text('تقدير فقط. تحقق من البروتوكول المعتمد والحد الأقصى للجرعة قبل استخدامها لأي دواء.', 'Estimate only. Verify the approved protocol and maximum dose before any medicine use.'),
    ],
    compute(values) {
      const height = numberValue(values, 'heightCm');
      const weight = numberValue(values, 'weightKg');
      const bsa = round(Math.sqrt((height * weight) / 3600), 2);
      return {
        value: bsa,
        display: fmt(bsa, 2),
        unit: 'm²',
        interpretation: text('تقدير مساحة سطح الجسم. استخدمه مع مرجع دوائي معتمد وليس كأمر جرعة.', 'Estimated body surface area. Use with an approved drug reference, not as a dosing order.'),
        severity: 'info',
      };
    },
  },
  {
    id: 'map',
    version: '1.0',
    category: 'vitals',
    title: text('متوسط الضغط الشرياني', 'Mean arterial pressure'),
    description: text('تقدير متوسط الضغط خلال دورة القلب من الضغط الانقباضي والانبساطي.', 'Estimates average arterial pressure across the cardiac cycle from systolic and diastolic pressure.'),
    formula: 'MAP ≈ (SBP + 2 × DBP) / 3',
    fields: [
      { id: 'sbp', type: 'number', label: text('الضغط الانقباضي', 'Systolic blood pressure'), unit: 'mmHg', min: 40, max: 300, step: 1, required: true },
      { id: 'dbp', type: 'number', label: text('الضغط الانبساطي', 'Diastolic blood pressure'), unit: 'mmHg', min: 20, max: 200, step: 1, required: true },
    ],
    references: [{ label: text('فسيولوجيا الدوران المعتمدة سريريًا', 'Standard clinical cardiovascular physiology') }],
    limitations: [
      text('لا يغني عن تقييم التروية والأعراض والضغط الفعلي. قد لا يكون موثوقًا في القصور القلبي الشديد أو عدم انتظام النبض.', 'Does not replace perfusion assessment, symptoms, or measured pressure. May be unreliable in severe heart failure or arrhythmia.'),
    ],
    compute(values) {
      const sbp = numberValue(values, 'sbp');
      const dbp = numberValue(values, 'dbp');
      if (sbp <= dbp) throw new ClinicalCalculationError('الضغط الانقباضي يجب أن يكون أعلى من الانبساطي', 'sbp');
      const map = round((sbp + 2 * dbp) / 3, 1);
      const low = map < 65;
      return {
        value: map,
        display: fmt(map, 1),
        unit: 'mmHg',
        interpretation: low
          ? text('متوسط ضغط منخفض قد يرافقه ضعف تروية. قيّم المريض سريريًا فورًا.', 'Low mean pressure may accompany impaired perfusion. Assess the patient clinically now.')
          : map > 100
            ? text('متوسط ضغط مرتفع. راجع الضغط والقياسات والحالة السريرية.', 'High mean pressure. Review the pressure, measurements, and clinical state.')
            : text('ضمن النطاق المعتاد للبالغين، مع الاعتماد على السياق السريري.', 'Within the usual adult range, interpreted in clinical context.'),
        severity: low ? 'high' : map > 100 ? 'moderate' : 'info',
      };
    },
  },
  {
    id: 'egfr-ckd-epi-2021',
    version: '1.0',
    category: 'labs',
    title: text('معدل الترشيح الكبيبي (CKD-EPI 2021)', 'Estimated GFR (CKD-EPI 2021)'),
    description: text('تقدير وظائف الكلى للبالغين باستخدام معادلة CKD-EPI 2021 الخالية من العِرق.', 'Adult kidney function estimate using the race-free CKD-EPI 2021 equation.'),
    formula: 'eGFR = 142 × min(Scr/κ,1)^α × max(Scr/κ,1)^−1.200 × 0.9938^age × 1.012 [female]',
    fields: [
      {
        id: 'creatinine',
        type: 'number',
        label: text('الكرياتينين', 'Creatinine'),
        min: 0.1,
        max: 3000,
        step: 0.01,
        required: true,
        help: text('استخدم قيمة المصل وحدد الوحدة بدقة.', 'Use the serum value and select the correct unit.'),
      },
      {
        id: 'creatinineUnit',
        type: 'select',
        label: text('وحدة الكرياتينين', 'Creatinine unit'),
        options: [
          { value: 'mgdl', label: text('mg/dL', 'mg/dL') },
          { value: 'umol', label: text('µmol/L', 'µmol/L') },
        ],
        required: true,
      },
      ageField,
      sexField,
    ],
    references: [
      { label: text('Inker et al., NEJM 2021', 'Inker et al., NEJM 2021'), url: 'https://www.nejm.org/doi/full/10.1056/NEJMoa2102953' },
      { label: text('إرشادات KDIGO لتقييم وإدارة CKD', 'KDIGO CKD evaluation and management guidance'), url: 'https://kdigo.org/guidelines/ckd-evaluation-and-management/' },
    ],
    limitations: [
      text('للبالغين ذوي وظائف كلوية مستقرة. غير مخصص للفشل الكلوي الحاد أو الحمل أو الأطفال.', 'For adults with stable kidney function. Not intended for acute kidney injury, pregnancy, or children.'),
      text('لا تعتمد على eGFR وحده لضبط جرعات كل دواء؛ بعض الأدوية تتطلب Cockcroft-Gault أو توصية صيدلانية.', 'Do not use eGFR alone to adjust every drug; some medicines require Cockcroft-Gault or pharmacist guidance.'),
    ],
    compute(values) {
      const raw = numberValue(values, 'creatinine');
      const unit = stringValue(values, 'creatinineUnit');
      const scr = unit === 'umol' ? raw / 88.4 : raw;
      const age = numberValue(values, 'age');
      const sex = stringValue(values, 'sex') === 'female' ? 'female' : 'male';
      const egfr = ckdEpi2021({ scrMgDl: scr, age, sex });
      const stage = egfrStage(egfr);
      const severity: ClinicalSeverity = stage === 'G4' || stage === 'G5' ? 'high' : stage === 'G3a' || stage === 'G3b' ? 'moderate' : 'info';
      const interpretation =
        stage === 'G1' || stage === 'G2'
          ? text('ترشيح محفوظ أو مرتفع. ابحث عن علامات تلف كلوي أو ألبومين في البول لتكتمل الصورة.', 'Preserved or high filtration. Look for kidney damage markers or albuminuria to complete the picture.')
          : stage === 'G3a' || stage === 'G3b'
            ? text('انخفاض متوسط في وظائف الكلى. راجع الأدوية والجرعات والمتابعة.', 'Moderate reduction in kidney function. Review medicines, doses, and follow-up.')
            : text('انخفاض شديد في وظائف الكلى. يلزم تقييم سريري عاجل وخطة متابعة.', 'Severe reduction in kidney function. Urgent clinical assessment and follow-up planning are needed.');
      return {
        value: egfr,
        display: fmt(egfr, 1),
        unit: 'mL/min/1.73m²',
        interpretation: { ar: `${interpretation.ar} المرحلة ${stage}.`, en: `${interpretation.en} Stage ${stage}.` },
        severity,
        breakdown: [
          { label: text('الكرياتينين بوحدة mg/dL', 'Creatinine in mg/dL'), value: fmt(scr, 2) },
          { label: text('المرحلة', 'Stage'), value: stage },
        ],
      };
    },
  },
  {
    id: 'eag',
    version: '1.0',
    category: 'labs',
    title: text('متوسط السكر التقديري من HbA1c', 'Estimated average glucose from HbA1c'),
    description: text('تحويل HbA1c إلى متوسط سكر تقديري بوحدتي mg/dL وmmol/L.', 'Converts HbA1c to an estimated average glucose in mg/dL and mmol/L.'),
    formula: 'eAG (mg/dL) = 28.7 × HbA1c − 46.7',
    fields: [
      { id: 'hba1c', type: 'number', label: text('HbA1c', 'HbA1c'), unit: '%', min: 3, max: 20, step: 0.1, required: true },
    ],
    references: [{ label: text('دراسة ADAG وإرشادات ADA', 'ADAG study and ADA guidance'), url: 'https://pubmed.ncbi.nlm.nih.gov/15824214/' }],
    limitations: [
      text('تقدير متوسط وليس قياسًا مباشرًا. قد يختلف مع فقر الدم أو الحمل أو تغيرات عمر كريات الدم.', 'An estimate, not a direct measurement. May differ with anemia, pregnancy, or red-cell lifespan changes.'),
      text('لا يُستخدم وحده لتشخيص السكري أو تعديل العلاج.', 'Not to be used alone to diagnose diabetes or adjust treatment.'),
    ],
    compute(values) {
      const a1c = numberValue(values, 'hba1c');
      const mgdl = round(28.7 * a1c - 46.7, 1);
      const mmol = round(1.59 * a1c - 2.59, 1);
      const severity: ClinicalSeverity = a1c >= 9 ? 'high' : a1c >= 6.5 ? 'moderate' : 'info';
      const interpretation =
        a1c < 5.7
          ? text('ضمن النطاق غير السكري.', 'Within the non-diabetic range.')
          : a1c < 6.5
            ? text('نطاق ما قبل السكري. التأكيد يعتمد على التقييم السريري والاختبارات المعتمدة.', 'Prediabetes range. Confirmation depends on clinical assessment and approved testing.')
            : text('نطاق داء السكري. هذه ليست تشخيصًا بحد ذاتها ويجب تفسيرها مع السياق السريري.', 'Diabetes range. This is not a diagnosis by itself and must be interpreted in clinical context.');
      return {
        value: mgdl,
        display: `${fmt(mgdl, 1)} mg/dL`,
        unit: 'mg/dL',
        interpretation: { ar: `${interpretation.ar} المتوسط التقديري ${fmt(mmol, 1)} mmol/L.`, en: `${interpretation.en} Estimated average ${fmt(mmol, 1)} mmol/L.` },
        severity,
        breakdown: [
          { label: text('بـ mg/dL', 'mg/dL'), value: fmt(mgdl, 1) },
          { label: text('بـ mmol/L', 'mmol/L'), value: fmt(mmol, 1) },
        ],
      };
    },
  },
  {
    id: 'corrected-calcium',
    version: '1.0',
    category: 'labs',
    title: text('الكالسيوم المصحح بالألبومين', 'Albumin-corrected calcium'),
    description: text('تقدير الكالسيوم عند وجود نقص ألبومين، بالاعتماد على معادلة تصحيح تقليدية.', 'Estimates calcium in the presence of hypoalbuminemia using a conventional correction formula.'),
    formula: 'Corrected Ca = measured Ca + 0.8 × (4.0 − albumin)',
    fields: [
      { id: 'calcium', type: 'number', label: text('الكالسيوم المقاس', 'Measured calcium'), unit: 'mg/dL', min: 1, max: 20, step: 0.1, required: true },
      { id: 'albumin', type: 'number', label: text('الألبومين', 'Albumin'), unit: 'g/dL', min: 0.5, max: 6, step: 0.1, required: true },
    ],
    references: [{ label: text('معادلة تصحيح الكالسيوم التقليدية', 'Conventional calcium correction formula') }],
    limitations: [
      text('تقدير تقريبي. الكالسيوم المتأين أو القياس المباشر أفضل في الحالات الحرجة أو الاضطرابات الشديدة.', 'An approximation. Ionized or directly measured calcium is preferred in critical illness or severe disturbances.'),
    ],
    compute(values) {
      const calcium = numberValue(values, 'calcium');
      const albumin = numberValue(values, 'albumin');
      const corrected = round(calcium + 0.8 * (4 - albumin), 1);
      const severity: ClinicalSeverity = corrected < 7.5 || corrected > 12 ? 'high' : corrected < 8.5 || corrected > 10.5 ? 'moderate' : 'info';
      const interpretation =
        corrected < 8.5
          ? text('أقل من النطاق المعتاد. راجع الأعراض والمسبب والكالسيوم المتأين.', 'Below the usual range. Review symptoms, cause, and ionized calcium.')
          : corrected > 10.5
            ? text('أعلى من النطاق المعتاد. راجع الأعراض والمسبب والكالسيوم المتأين.', 'Above the usual range. Review symptoms, cause, and ionized calcium.')
            : text('ضمن النطاق التقريبي المعتاد، مع الاعتماد على النطاق المرجعي للمختبر.', 'Within the usual approximate range, subject to the laboratory reference range.');
      return {
        value: corrected,
        display: fmt(corrected, 1),
        unit: 'mg/dL',
        interpretation,
        severity,
      };
    },
  },
  {
    id: 'anion-gap',
    version: '1.0',
    category: 'labs',
    title: text('فجوة الأنيون', 'Anion gap'),
    description: text('حساب فجوة الأنيون من الصوديوم والكلوريد والبيكربونات.', 'Calculates the anion gap from sodium, chloride, and bicarbonate.'),
    formula: 'AG = Na − (Cl + HCO₃)',
    fields: [
      { id: 'sodium', type: 'number', label: text('الصوديوم', 'Sodium'), unit: 'mmol/L', min: 80, max: 200, step: 1, required: true },
      { id: 'chloride', type: 'number', label: text('الكلوريد', 'Chloride'), unit: 'mmol/L', min: 50, max: 150, step: 1, required: true },
      { id: 'bicarbonate', type: 'number', label: text('البيكربونات', 'Bicarbonate'), unit: 'mmol/L', min: 5, max: 50, step: 1, required: true },
    ],
    references: [{ label: text('تفسير غازات الدم والكهارل المعتمد سريريًا', 'Standard clinical acid–base and electrolyte interpretation') }],
    limitations: [
      text('النطاق الطبيعي يختلف بين المختبرات. نقص الألبومين قد يخفض الفجوة ويخفي ارتفاعًا حقيقيًا.', 'Normal ranges vary by laboratory. Hypoalbuminemia can lower the gap and mask a true elevation.'),
    ],
    compute(values) {
      const sodium = numberValue(values, 'sodium');
      const chloride = numberValue(values, 'chloride');
      const bicarbonate = numberValue(values, 'bicarbonate');
      const gap = round(sodium - (chloride + bicarbonate), 1);
      const severity: ClinicalSeverity = gap > 20 ? 'high' : gap > 12 ? 'moderate' : 'info';
      const interpretation =
        gap > 12
          ? text('فجوة مرتفعة. راجع الأسباب المحتملة مثل الحماض الكيتوني أو اللاكتيك أو الفشل الكلوي أو السموم، مع الألبومين.', 'Elevated gap. Review possible causes such as ketoacidosis, lactic acidosis, kidney failure, or toxins, along with albumin.')
          : gap < 6
            ? text('فجوة منخفضة. راجع الألبومين واحتمال خطأ القياس.', 'Low gap. Review albumin and the possibility of measurement error.')
            : text('ضمن النطاق التقريبي 8–12 دون البوتاسيوم. اعتمد النطاق المرجعي للمختبر.', 'Within the approximate 8–12 range without potassium. Use the laboratory reference range.');
      return {
        value: gap,
        display: fmt(gap, 1),
        unit: 'mmol/L',
        interpretation,
        severity,
      };
    },
  },
  {
    id: 'corrected-sodium',
    version: '1.0',
    category: 'labs',
    title: text('الصوديوم المصحح لفرط السكر', 'Sodium corrected for hyperglycemia'),
    description: text('تقدير الصوديوم في وجود ارتفاع سكر الدم باستخدام تصحيح Katz.', 'Estimates sodium in hyperglycemia using the Katz correction.'),
    formula: 'Na corrected = Na + 0.024 × (glucose − 100)',
    fields: [
      { id: 'sodium', type: 'number', label: text('الصوديوم', 'Sodium'), unit: 'mmol/L', min: 90, max: 200, step: 1, required: true },
      { id: 'glucose', type: 'number', label: text('السكر', 'Glucose'), unit: 'mg/dL', min: 20, max: 1000, step: 1, required: true },
    ],
    references: [{ label: text('تصحيح Katz للصوديوم في فرط السكر', 'Katz sodium correction in hyperglycemia') }],
    limitations: [
      text('تقدير تقريبي. لا يغني عن قياس الأوسمولالية أو الصوديوم المتأين وتقييم الحالة السريرية.', 'An estimate. Does not replace osmolality or ionized sodium measurement and clinical assessment.'),
    ],
    compute(values) {
      const sodium = numberValue(values, 'sodium');
      const glucose = numberValue(values, 'glucose');
      const corrected = round(sodium + 0.024 * (glucose - 100), 1);
      return {
        value: corrected,
        display: fmt(corrected, 1),
        unit: 'mmol/L',
        interpretation: text('قيمة مصححة تقديرية. قيّمها مع حالة المريض والقياسات الأخرى.', 'Estimated corrected value. Interpret with the patient state and other measurements.'),
        severity: corrected < 125 || corrected > 155 ? 'high' : 'info',
        breakdown: [{ label: text('الفرق عن المقاس', 'Difference from measured'), value: `${fmt(corrected - sodium, 1)} mmol/L` }],
      };
    },
  },
  {
    id: 'ldl-friedewald',
    version: '1.0',
    category: 'labs',
    title: text('الكوليسترول الضار المحسوب (Friedewald)', 'Calculated LDL cholesterol (Friedewald)'),
    description: text('تقدير LDL من الكوليسترول الكلي وHDL والدهون الثلاثية.', 'Estimates LDL from total cholesterol, HDL, and triglycerides.'),
    formula: 'LDL = TC − HDL − TG / 5 (mg/dL)',
    fields: [
      { id: 'totalCholesterol', type: 'number', label: text('الكوليسترول الكلي', 'Total cholesterol'), unit: 'mg/dL', min: 50, max: 600, step: 1, required: true },
      { id: 'hdl', type: 'number', label: text('HDL', 'HDL'), unit: 'mg/dL', min: 5, max: 150, step: 1, required: true },
      { id: 'triglycerides', type: 'number', label: text('الدهون الثلاثية', 'Triglycerides'), unit: 'mg/dL', min: 20, max: 2000, step: 1, required: true },
    ],
    references: [{ label: text('Friedewald et al., 1972', 'Friedewald et al., 1972'), url: 'https://pubmed.ncbi.nlm.nih.gov/4337382/' }],
    limitations: [
      text('غير صالحة عند الدهون الثلاثية ≥400 mg/dL. استخدم LDL المباشر أو معادلة Martin-Hopkins.', 'Not valid when triglycerides are ≥400 mg/dL. Use direct LDL or the Martin-Hopkins equation.'),
      text('ليست بديلًا عن تقييم مخاطر القلب والأوعية الدموية الشامل.', 'Not a substitute for comprehensive cardiovascular risk assessment.'),
    ],
    compute(values) {
      const total = numberValue(values, 'totalCholesterol');
      const hdl = numberValue(values, 'hdl');
      const triglycerides = numberValue(values, 'triglycerides');
      if (triglycerides >= 400) {
        return {
          value: null,
          display: '—',
          unit: 'mg/dL',
          interpretation: text('لا يمكن حساب LDL بمعادلة Friedewald عند الدهون الثلاثية ≥400 mg/dL. استخدم LDL المباشر.', 'Friedewald LDL cannot be calculated when triglycerides are ≥400 mg/dL. Use direct LDL.'),
          severity: 'info',
          warnings: [text('المعادلة غير صالحة في هذه الحالة.', 'The equation is not valid in this case.')],
        };
      }
      const ldl = round(total - hdl - triglycerides / 5, 1);
      const severity: ClinicalSeverity = ldl >= 190 ? 'high' : ldl >= 160 ? 'moderate' : 'info';
      const interpretation =
        ldl < 100
          ? text('ضمن النطاق الأمثل لمعظم البالغين.', 'Within the optimal range for most adults.')
          : ldl < 130
            ? text('قريب من الأمثل. يعتمد الهدف على مخاطر المريض.', 'Near optimal. The target depends on the patient’s risk.')
            : ldl < 160
              ? text('حدّي الارتفاع. راجع مخاطر القلب والأوعية الدموية.', 'Borderline high. Review cardiovascular risk.')
              : ldl < 190
                ? text('مرتفع. راجع المخاطر والخطة العلاجية.', 'High. Review risk and the treatment plan.')
                : text('مرتفع جدًا. راجع الأسباب والخطة العلاجية والتقييم التخصصي.', 'Very high. Review causes, treatment, and specialist assessment.');
      return {
        value: ldl,
        display: fmt(ldl, 1),
        unit: 'mg/dL',
        interpretation,
        severity,
        breakdown: [{ label: text('TG/5', 'TG/5'), value: fmt(triglycerides / 5, 1) }],
      };
    },
  },
  {
    id: 'ag-ratio',
    version: '1.0',
    category: 'labs',
    title: text('نسبة الألبومين إلى الغلوبيولين', 'Albumin-to-globulin ratio'),
    description: text('حساب نسبة A/G من الألبومين والبروتين الكلي.', 'Calculates the A/G ratio from albumin and total protein.'),
    formula: 'Globulin = total protein − albumin; A/G = albumin / globulin',
    fields: [
      { id: 'albumin', type: 'number', label: text('الألبومين', 'Albumin'), unit: 'g/dL', min: 0.5, max: 6, step: 0.1, required: true },
      { id: 'totalProtein', type: 'number', label: text('البروتين الكلي', 'Total protein'), unit: 'g/dL', min: 1, max: 12, step: 0.1, required: true },
    ],
    references: [{ label: text('تفسير بروتينات المصل المعتمد', 'Standard serum protein interpretation') }],
    limitations: [
      text('ليست تشخيصًا بحد ذاتها. تفسر مع الرحلان الكهربائي والبروتين الكلي والألبومين والسياق السريري.', 'Not a diagnosis by itself. Interpret with electrophoresis, total protein, albumin, and clinical context.'),
    ],
    compute(values) {
      const albumin = numberValue(values, 'albumin');
      const total = numberValue(values, 'totalProtein');
      const globulin = round(total - albumin, 2);
      if (globulin <= 0) throw new ClinicalCalculationError('البروتين الكلي يجب أن يكون أعلى من الألبومين', 'totalProtein');
      const ratio = round(albumin / globulin, 2);
      return {
        value: ratio,
        display: fmt(ratio, 2),
        interpretation: text('نسبة تقديرية. قيّمها مع الرحلان الكهربائي والسياق السريري.', 'Estimated ratio. Interpret with electrophoresis and clinical context.'),
        severity: ratio < 0.8 || ratio > 3 ? 'moderate' : 'info',
        breakdown: [{ label: text('الغلوبيولين', 'Globulin'), value: `${fmt(globulin, 2)} g/dL` }],
      };
    },
  },
  {
    id: 'mentzer',
    version: '1.0',
    category: 'labs',
    title: text('مؤشر Mentzer', 'Mentzer index'),
    description: text('مؤشر مساعد في التفريق بين صغر الكريات الحديدي والثلاسيميا، وليس تشخيصًا.', 'A supportive index in microcytic anemia, not a diagnosis.'),
    formula: 'Mentzer index = MCV / RBC (millions/µL)',
    fields: [
      { id: 'mcv', type: 'number', label: text('MCV', 'MCV'), unit: 'fL', min: 40, max: 150, step: 0.1, required: true },
      { id: 'rbc', type: 'number', label: text('RBC', 'RBC'), unit: 'million/µL', min: 1, max: 10, step: 0.01, required: true },
    ],
    references: [{ label: text('Mentzer WC, 1973', 'Mentzer WC, 1973') }],
    limitations: [
      text('لا تُستخدم وحدها. يلزم تقييم الحديد والفيريتين والهيموغلوبين والرحلان الكهربائي حسب الحالة.', 'Do not use alone. Iron studies, ferritin, hemoglobin, and electrophoresis are needed as clinically indicated.'),
    ],
    compute(values) {
      const mcv = numberValue(values, 'mcv');
      const rbc = numberValue(values, 'rbc');
      const index = round(mcv / rbc, 1);
      const interpretation =
        index < 13
          ? text('أقل من 13 يميل لصالح الثلاسيميا، لكنه ليس تشخيصًا.', 'Below 13 leans toward thalassemia, but is not diagnostic.')
          : index > 13
            ? text('أكثر من 13 يميل لصالح نقص الحديد، لكنه ليس تشخيصًا.', 'Above 13 leans toward iron deficiency, but is not diagnostic.')
            : text('قيمة متداخلة لا ترجح سببًا.', 'An overlapping value does not favor a cause.');
      return { value: index, display: fmt(index, 1), interpretation, severity: 'info' };
    },
  },
  {
    id: 'cockcroft-gault',
    version: '1.0',
    category: 'drug',
    title: text('تصفية الكرياتينين (Cockcroft-Gault)', 'Creatinine clearance (Cockcroft-Gault)'),
    description: text('تقدير تصفية الكرياتينين المستخدمة في بعض قرارات جرعات الأدوية.', 'Estimated creatinine clearance used in some drug-dosing decisions.'),
    formula: 'CrCl = ((140 − age) × weight) / (72 × Scr) × 0.85 [female]',
    fields: [
      ageField,
      { id: 'weightKg', type: 'number', label: text('الوزن', 'Weight'), unit: 'kg', min: 20, max: 300, step: 0.1, required: true },
      { id: 'creatinine', type: 'number', label: text('الكرياتينين', 'Creatinine'), unit: 'mg/dL', min: 0.1, max: 20, step: 0.01, required: true },
      sexField,
    ],
    references: [{ label: text('Cockcroft & Gault, 1976', 'Cockcroft & Gault, 1976'), url: 'https://pubmed.ncbi.nlm.nih.gov/1244564/' }],
    limitations: [
      text('تعتمد على الوزن الفعلي غالبًا، لكن اختيار الوزن (الفعلي/المثالي/المعدل) يختلف حسب الدواء والحالة.', 'Usually uses actual weight, but the choice of actual/ideal/adjusted weight varies by drug and condition.'),
      text('ليست بديلًا عن توصية الصيدلي أو مرجع الجرعات المعتمد.', 'Not a substitute for pharmacist guidance or an approved dosing reference.'),
    ],
    compute(values) {
      const age = numberValue(values, 'age');
      const weight = numberValue(values, 'weightKg');
      const scr = numberValue(values, 'creatinine');
      const sex = stringValue(values, 'sex') === 'female' ? 'female' : 'male';
      const crcl = cockcroftGault({ age, weightKg: weight, scrMgDl: scr, sex });
      const severity: ClinicalSeverity = crcl < 15 ? 'high' : crcl < 30 ? 'high' : crcl < 60 ? 'moderate' : 'info';
      const interpretation =
        crcl >= 90
          ? text('تصفية تقديرية طبيعية أو مرتفعة.', 'Normal or high estimated clearance.')
          : crcl >= 60
            ? text('انخفاض خفيف. راجع الأدوية ذات الهامش الضيق.', 'Mild reduction. Review medicines with a narrow therapeutic index.')
            : crcl >= 30
              ? text('انخفاض متوسط. يلزم مراجعة جرعات الأدوية.', 'Moderate reduction. Drug doses need review.')
              : crcl >= 15
                ? text('انخفاض شديد. راجع الجرعات مع مرجع دوائي وصيدلي.', 'Severe reduction. Review doses with a drug reference and pharmacist.')
                : text('تصفية منخفضة جدًا. يلزم تقييم عاجل وخطة جرعات متخصصة.', 'Very low clearance. Urgent assessment and specialist dosing are needed.');
      return {
        value: crcl,
        display: fmt(crcl, 1),
        unit: 'mL/min',
        interpretation,
        severity,
      };
    },
  },
  {
    id: 'iv-drip-rate',
    version: '1.0',
    category: 'drug',
    title: text('معدل التسريب الوريدي', 'Intravenous drip rate'),
    description: text('حساب معدل الحجم بالساعة وعدد القطرات بالدقيقة.', 'Calculates hourly volume and drops per minute.'),
    formula: 'mL/hr = volume / hours; gtt/min = (volume × drop factor) / (hours × 60)',
    fields: [
      { id: 'volumeMl', type: 'number', label: text('الحجم', 'Volume'), unit: 'mL', min: 1, max: 10000, step: 1, required: true },
      { id: 'hours', type: 'number', label: text('المدة', 'Duration'), unit: 'hours', min: 0.1, max: 240, step: 0.1, required: true },
      { id: 'dropFactor', type: 'number', label: text('معامل القطرات', 'Drop factor'), unit: 'gtt/mL', min: 5, max: 60, step: 1, required: true },
    ],
    references: [{ label: text('حساب معدل التسريب المعتمد في التمريض', 'Standard nursing infusion-rate calculation') }],
    limitations: [
      text('تحقق من وصفة التسريب والمضخة ومعامل القطارة والحجم المتبقي. لا تعتمد الحاسبة كأمر إعطاء.', 'Verify the infusion order, pump, drip set factor, and remaining volume. Do not use the calculator as an administration order.'),
    ],
    compute(values) {
      const volume = numberValue(values, 'volumeMl');
      const hours = numberValue(values, 'hours');
      const dropFactor = numberValue(values, 'dropFactor');
      const mlHr = round(volume / hours, 1);
      const gttMin = round((volume * dropFactor) / (hours * 60), 1);
      return {
        value: mlHr,
        display: `${fmt(mlHr, 1)} mL/hr · ${fmt(gttMin, 1)} gtt/min`,
        unit: 'mL/hr',
        interpretation: text('تحقق من الوصفة والمضخة ومعامل القطارة قبل الاستخدام.', 'Verify the order, pump, and drip set factor before use.'),
        severity: 'info',
        breakdown: [
          { label: text('الحجم بالساعة', 'Hourly volume'), value: `${fmt(mlHr, 1)} mL/hr` },
          { label: text('القطرات بالدقيقة', 'Drops per minute'), value: `${fmt(gttMin, 1)} gtt/min` },
        ],
      };
    },
  },
  {
    id: 'cha2ds2-vasc',
    version: '1.0',
    category: 'cardiology',
    title: text('CHA₂DS₂-VASc', 'CHA₂DS₂-VASc'),
    description: text('تقدير خطر السكتة الدماغية لدى مرضى الرجفان الأذيني غير الناتج عن صمام.', 'Stroke risk estimate in non-valvular atrial fibrillation.'),
    formula: 'CHF 1 + HTN 1 + Age ≥75 2 + DM 1 + Stroke 2 + Vascular 1 + Age 65–74 1 + Female 1',
    fields: [
      { id: 'age', type: 'number', label: text('العمر', 'Age'), unit: 'years', min: 18, max: 120, step: 1, required: true },
      sexField,
      { id: 'chf', type: 'boolean', label: text('قصور قلب احتقاني', 'Congestive heart failure') },
      { id: 'hypertension', type: 'boolean', label: text('ارتفاع ضغط', 'Hypertension') },
      { id: 'diabetes', type: 'boolean', label: text('داء سكري', 'Diabetes') },
      { id: 'stroke', type: 'boolean', label: text('سكتة/نوبة إقفارية عابرة/انصمام', 'Stroke/TIA/thromboembolism') },
      { id: 'vascular', type: 'boolean', label: text('مرض وعائي', 'Vascular disease') },
    ],
    references: [{ label: text('إرشادات ESC للرجفان الأذيني', 'ESC atrial fibrillation guidance'), url: 'https://www.escardio.org/Guidelines/Clinical-Practice-Guidelines/Atrial-Fibrillation' }],
    limitations: [
      text('أداة لدعم القرار وليست أمرًا بمضاد التخثر. يجب موازنة خطر النزف وتفضيلات المريض والحالة السريرية.', 'A decision-support tool, not an anticoagulation order. Balance bleeding risk, patient preferences, and clinical state.'),
      text('لا تُطبق على الرجفان الناتج عن مرض صمامي شديد أو الصمام الميكانيكي بالطريقة نفسها.', 'Does not apply the same way to severe valvular disease or mechanical valves.'),
    ],
    compute(values) {
      const age = numberValue(values, 'age');
      const female = stringValue(values, 'sex') === 'female';
      let score = 0;
      if (booleanValue(values, 'chf')) score += 1;
      if (booleanValue(values, 'hypertension')) score += 1;
      if (booleanValue(values, 'diabetes')) score += 1;
      if (booleanValue(values, 'stroke')) score += 2;
      if (booleanValue(values, 'vascular')) score += 1;
      if (age >= 75) score += 2;
      else if (age >= 65) score += 1;
      if (female) score += 1;
      const high = female ? score >= 3 : score >= 2;
      const moderate = female ? score === 2 : score === 1;
      return {
        value: score,
        display: `${score} ${score === 1 ? 'point' : 'points'}`,
        interpretation: high
          ? text('خطر سكتة مرتفع بما يكفي لمراجعة مضاد التخثر وفق الإرشادات، بعد تقييم النزف.', 'Stroke risk is high enough to review anticoagulation per guidance, after bleeding assessment.')
          : moderate
            ? text('خطر متوسط. راجع الإرشادات وتفضيلات المريض وخطر النزف.', 'Intermediate risk. Review guidance, patient preferences, and bleeding risk.')
            : text('خطر منخفض. أعد التقييم إذا تغيرت العوامل.', 'Low risk. Reassess if factors change.'),
        severity: severityForScore(high, moderate),
        breakdown: [{ label: text('النقاط', 'Points'), value: String(score) }],
      };
    },
  },
  {
    id: 'has-bled',
    version: '1.0',
    category: 'cardiology',
    title: text('HAS-BLED', 'HAS-BLED'),
    description: text('تقدير خطر النزف لدى مرضى الرجفان الأذيني.', 'Bleeding risk estimate in atrial fibrillation.'),
    formula: 'Hypertension 1 + Abnormal renal/liver 1 each + Stroke 1 + Bleeding 1 + Labile INR 1 + Elderly 1 + Drugs/Alcohol 1 each',
    fields: [
      { id: 'age', type: 'number', label: text('العمر', 'Age'), unit: 'years', min: 18, max: 120, step: 1, required: true },
      { id: 'hypertension', type: 'boolean', label: text('ارتفاع ضغط غير مضبوط (SBP >160)', 'Uncontrolled hypertension (SBP >160)') },
      { id: 'renal', type: 'boolean', label: text('اختلال كلوي', 'Abnormal renal function') },
      { id: 'liver', type: 'boolean', label: text('اختلال كبدي', 'Abnormal liver function') },
      { id: 'stroke', type: 'boolean', label: text('سكتة سابقة', 'Previous stroke') },
      { id: 'bleeding', type: 'boolean', label: text('نزف سابق أو قابلية للنزف', 'Previous bleeding or bleeding predisposition') },
      { id: 'labileInr', type: 'boolean', label: text('INR غير مستقر', 'Labile INR') },
      { id: 'drugs', type: 'boolean', label: text('أدوية تزيد النزف', 'Concomitant bleeding-risk drugs') },
      { id: 'alcohol', type: 'boolean', label: text('كحول ≥8 وحدات/أسبوع', 'Alcohol ≥8 units/week') },
    ],
    references: [{ label: text('Pisters et al., 2010', 'Pisters et al., 2010'), url: 'https://pubmed.ncbi.nlm.nih.gov/20299623/' }],
    limitations: [
      text('النتيجة المرتفعة ليست سببًا لحرمان المريض من مضاد التخثر؛ بل تستدعي تصحيح العوامل القابلة للتعديل ومراقبة أقرب.', 'A high score is not a reason to withhold anticoagulation; it calls for correcting modifiable factors and closer monitoring.'),
    ],
    compute(values) {
      let score = 0;
      if (booleanValue(values, 'hypertension')) score += 1;
      if (booleanValue(values, 'renal')) score += 1;
      if (booleanValue(values, 'liver')) score += 1;
      if (booleanValue(values, 'stroke')) score += 1;
      if (booleanValue(values, 'bleeding')) score += 1;
      if (booleanValue(values, 'labileInr')) score += 1;
      if (numberValue(values, 'age') > 65) score += 1;
      if (booleanValue(values, 'drugs')) score += 1;
      if (booleanValue(values, 'alcohol')) score += 1;
      const high = score >= 3;
      return {
        value: score,
        display: `${score} ${score === 1 ? 'point' : 'points'}`,
        interpretation: high
          ? text('خطر نزف مرتفع. راجع العوامل القابلة للتعديل وزد المراقبة، دون إيقاف مضاد التخثر تلقائيًا.', 'High bleeding risk. Address modifiable factors and increase monitoring, without automatically stopping anticoagulation.')
          : text('خطر نزف منخفض أو متوسط. أعد التقييم دوريًا.', 'Low or moderate bleeding risk. Reassess periodically.'),
        severity: high ? 'high' : 'info',
      };
    },
  },
  {
    id: 'curb-65',
    version: '1.0',
    category: 'risk',
    title: text('CURB-65', 'CURB-65'),
    description: text('تقييم شدة الالتهاب الرئوي المكتسب من المجتمع للبالغين.', 'Adult community-acquired pneumonia severity assessment.'),
    formula: 'Confusion 1 + Urea >7 mmol/L 1 + RR ≥30 1 + SBP <90 or DBP ≤60 1 + Age ≥65 1',
    fields: [
      { id: 'confusion', type: 'boolean', label: text('تغير في الوعي', 'New confusion') },
      { id: 'ureaValue', type: 'number', label: text('اليوريا/نيتروجين اليوريا', 'Urea/BUN'), min: 0.5, max: 300, step: 0.1, required: true },
      {
        id: 'ureaUnit',
        type: 'select',
        label: text('وحدة اليوريا', 'Urea unit'),
        options: [
          { value: 'mmol', label: text('يوريا mmol/L', 'Urea mmol/L') },
          { value: 'bun', label: text('BUN mg/dL', 'BUN mg/dL') },
        ],
        required: true,
      },
      { id: 'respiratoryRate', type: 'number', label: text('معدل التنفس', 'Respiratory rate'), unit: '/min', min: 4, max: 80, step: 1, required: true },
      { id: 'sbp', type: 'number', label: text('الضغط الانقباضي', 'Systolic BP'), unit: 'mmHg', min: 40, max: 300, step: 1, required: true },
      { id: 'dbp', type: 'number', label: text('الضغط الانبساطي', 'Diastolic BP'), unit: 'mmHg', min: 20, max: 200, step: 1, required: true },
      { id: 'age', type: 'number', label: text('العمر', 'Age'), unit: 'years', min: 18, max: 120, step: 1, required: true },
    ],
    references: [{ label: text('Lim et al., Thorax 2003', 'Lim et al., Thorax 2003'), url: 'https://pubmed.ncbi.nlm.nih.gov/12728155/' }],
    limitations: [
      text('أداة مساعدة لتقدير الشدة، وليست بديلًا عن التقييم السريري والأكسجين والصورة الشعاعية.', 'A severity aid, not a substitute for clinical assessment, oxygen status, and imaging.'),
    ],
    compute(values) {
      const urea = numberValue(values, 'ureaValue');
      const ureaUnit = stringValue(values, 'ureaUnit');
      const ureaHigh = ureaUnit === 'mmol' ? urea > 7 : urea > 19;
      let score = 0;
      if (booleanValue(values, 'confusion')) score += 1;
      if (ureaHigh) score += 1;
      if (numberValue(values, 'respiratoryRate') >= 30) score += 1;
      if (numberValue(values, 'sbp') < 90 || numberValue(values, 'dbp') <= 60) score += 1;
      if (numberValue(values, 'age') >= 65) score += 1;
      const interpretation =
        score <= 1
          ? text('شدة منخفضة. قد يكون العلاج المنزلي ممكنًا حسب التقييم الكامل.', 'Low severity. Home treatment may be possible after full assessment.')
          : score === 2
            ? text('شدة متوسطة. قيّم الحاجة للدخول والمراقبة.', 'Moderate severity. Assess the need for admission and monitoring.')
            : text('شدة مرتفعة. قيّم الحاجة للرعاية المركزة والتقييم العاجل.', 'High severity. Assess the need for intensive care and urgent evaluation.');
      return {
        value: score,
        display: `${score} / 5`,
        interpretation,
        severity: severityForScore(score >= 3, score === 2),
      };
    },
  },
  {
    id: 'qsofa',
    version: '1.0',
    category: 'risk',
    title: text('qSOFA', 'qSOFA'),
    description: text('أداة إنذار سريعة في الاشتباه بالإنتان، وليست تعريفًا للإنتان.', 'A rapid warning tool in suspected sepsis; not a sepsis definition.'),
    formula: 'RR ≥22 1 + altered mentation 1 + SBP ≤100 1',
    fields: [
      { id: 'respiratoryRate', type: 'boolean', label: text('معدل التنفس ≥22/دقيقة', 'Respiratory rate ≥22/min') },
      { id: 'alteredMentation', type: 'boolean', label: text('تغير في الوعي', 'Altered mentation') },
      { id: 'sbp', type: 'boolean', label: text('ضغط انقباضي ≤100 mmHg', 'Systolic BP ≤100 mmHg') },
    ],
    references: [{ label: text('Singer et al., JAMA 2016', 'Singer et al., JAMA 2016'), url: 'https://pubmed.ncbi.nlm.nih.gov/26903338/' }],
    limitations: [
      text('لا تشخيص ولا تنفي الإنتان. لا تستخدمها وحدها لاتخاذ قرار العلاج أو النقل.', 'Does not diagnose or exclude sepsis. Do not use alone for treatment or transfer decisions.'),
    ],
    compute(values) {
      let score = 0;
      if (booleanValue(values, 'respiratoryRate')) score += 1;
      if (booleanValue(values, 'alteredMentation')) score += 1;
      if (booleanValue(values, 'sbp')) score += 1;
      return {
        value: score,
        display: `${score} / 3`,
        interpretation:
          score >= 2
            ? text('خطر مرتفع. قيّم المريض فورًا وطبق مسار الإنتان المعتمد في المؤسسة.', 'High risk. Assess the patient now and follow the organization’s approved sepsis pathway.')
            : text('أقل من عتبتين. لا تستبعد الإنتان؛ تابع التقييم السريري.', 'Below two criteria. Sepsis is not excluded; continue clinical assessment.'),
        severity: score >= 2 ? 'high' : 'info',
      };
    },
  },
  {
    id: 'wells-dvt',
    version: '1.0',
    category: 'risk',
    title: text('Wells لتخثر الأوردة العميقة', 'Wells score for DVT'),
    description: text('تقدير الاحتمال السريري لتخثر الأوردة العميقة.', 'Clinical probability estimate for deep vein thrombosis.'),
    formula: 'Sum of 9 clinical items, with −2 when an alternative diagnosis is at least as likely',
    fields: [
      { id: 'activeCancer', type: 'boolean', label: text('سرطان نشط', 'Active cancer') },
      { id: 'paralysis', type: 'boolean', label: text('شلل/ضعف أو تثبيت حديث', 'Paralysis/paresis or recent immobilization') },
      { id: 'bedridden', type: 'boolean', label: text('ملازمة الفراش >3 أيام أو جراحة كبرى <12 أسبوعًا', 'Bedridden >3 days or major surgery <12 weeks') },
      { id: 'tenderness', type: 'boolean', label: text('ألم على مسار الأوردة العميقة', 'Tenderness along the deep venous system') },
      { id: 'legSwelling', type: 'boolean', label: text('تورم الساق كاملة', 'Entire leg swelling') },
      { id: 'calfSwelling', type: 'boolean', label: text('تورم الساق >3 سم مقابل الأخرى', 'Calf swelling >3 cm versus the other leg') },
      { id: 'pittingEdema', type: 'boolean', label: text('وذمة انطباعية', 'Pitting edema') },
      { id: 'collateralVeins', type: 'boolean', label: text('أوردة سطحية جانبية', 'Collateral superficial veins') },
      { id: 'previousDvt', type: 'boolean', label: text('تخثر وريدي سابق', 'Previous DVT') },
      { id: 'alternative', type: 'boolean', label: text('تشخيص بديل محتمل بنفس القدر', 'Alternative diagnosis at least as likely') },
    ],
    references: [{ label: text('Wells et al., Lancet 1997', 'Wells et al., Lancet 1997'), url: 'https://pubmed.ncbi.nlm.nih.gov/9408892/' }],
    limitations: [
      text('تحتاج سياقًا سريريًا واختبارات مناسبة (D-dimer أو تصوير). لا تستخدمها وحدها لنفي أو تأكيد التخثر.', 'Requires clinical context and appropriate testing (D-dimer or imaging). Do not use alone to rule DVT in or out.'),
    ],
    compute(values) {
      const items = ['activeCancer', 'paralysis', 'bedridden', 'tenderness', 'legSwelling', 'calfSwelling', 'pittingEdema', 'collateralVeins', 'previousDvt'];
      const score = items.reduce((total, id) => total + (booleanValue(values, id) ? 1 : 0), 0) + (booleanValue(values, 'alternative') ? -2 : 0);
      const high = score >= 3;
      const moderate = score >= 1 && score < 3;
      return {
        value: score,
        display: `${score} ${score === 1 ? 'point' : 'points'}`,
        interpretation: high
          ? text('احتمال مرتفع (ثلاثي المستويات). تابع المسار التشخيصي المعتمد.', 'High probability (three-tier). Follow the approved diagnostic pathway.')
          : moderate
            ? text('احتمال متوسط. استخدم الاختبارات المناسبة حسب البروتوكول.', 'Moderate probability. Use appropriate testing per protocol.')
            : text('احتمال منخفض. لا تستبعد التخثر إن بقي الشك السريري.', 'Low probability. Do not exclude DVT if clinical suspicion remains.'),
        severity: severityForScore(high, moderate),
      };
    },
  },
  {
    id: 'wells-pe',
    version: '1.0',
    category: 'risk',
    title: text('Wells للانصمام الرئوي', 'Wells score for pulmonary embolism'),
    description: text('تقدير الاحتمال السريري للانصمام الرئوي.', 'Clinical probability estimate for pulmonary embolism.'),
    formula: 'DVT signs 3 + PE likely 3 + HR >100 1.5 + immobilization/surgery 1.5 + previous DVT/PE 1.5 + hemoptysis 1 + malignancy 1',
    fields: [
      { id: 'dvtSigns', type: 'boolean', label: text('علامات تخثر وريدي عميق', 'Clinical signs of DVT') },
      { id: 'peLikely', type: 'boolean', label: text('الانصمام الرئوي هو التشخيص الأرجح', 'PE is the most likely diagnosis') },
      { id: 'heartRate', type: 'boolean', label: text('نبض >100/دقيقة', 'Heart rate >100/min') },
      { id: 'immobilization', type: 'boolean', label: text('تثبيت أو جراحة خلال 4 أسابيع', 'Immobilization or surgery within 4 weeks') },
      { id: 'previousPe', type: 'boolean', label: text('تخثر وريدي أو انصمام سابق', 'Previous DVT/PE') },
      { id: 'hemoptysis', type: 'boolean', label: text('نفث دم', 'Hemoptysis') },
      { id: 'malignancy', type: 'boolean', label: text('سرطان نشط', 'Active malignancy') },
    ],
    references: [{ label: text('Wells et al., Ann Intern Med 2000', 'Wells et al., Ann Intern Med 2000'), url: 'https://pubmed.ncbi.nlm.nih.gov/10744147/' }],
    limitations: [
      text('تحتاج تقييمًا سريريًا واختبارات مناسبة. لا تستخدمها وحدها لاتخاذ قرار مضاد التخثر.', 'Requires clinical assessment and appropriate testing. Do not use alone for anticoagulation decisions.'),
    ],
    compute(values) {
      let score = 0;
      if (booleanValue(values, 'dvtSigns')) score += 3;
      if (booleanValue(values, 'peLikely')) score += 3;
      if (booleanValue(values, 'heartRate')) score += 1.5;
      if (booleanValue(values, 'immobilization')) score += 1.5;
      if (booleanValue(values, 'previousPe')) score += 1.5;
      if (booleanValue(values, 'hemoptysis')) score += 1;
      if (booleanValue(values, 'malignancy')) score += 1;
      const high = score > 6;
      const moderate = score >= 2 && score <= 6;
      return {
        value: score,
        display: `${fmt(score, 1)} ${score === 1 ? 'point' : 'points'}`,
        interpretation: high
          ? text('احتمال مرتفع. تابع مسار التصوير والتقييم العاجل.', 'High probability. Follow the imaging and urgent assessment pathway.')
          : moderate
            ? text('احتمال متوسط. استخدم الاختبارات المناسبة حسب البروتوكول.', 'Moderate probability. Use appropriate testing per protocol.')
            : text('احتمال منخفض. لا تستبعد الانصمام إن بقي الشك السريري.', 'Low probability. Do not exclude PE if clinical suspicion remains.'),
        severity: severityForScore(high, moderate),
      };
    },
  },
  {
    id: 'qtc-bazett',
    version: '1.0',
    category: 'cardiology',
    title: text('QTc (Bazett)', 'QTc (Bazett)'),
    description: text('تصحيح فترة QT حسب معدل النبض.', 'Corrects the QT interval for heart rate.'),
    formula: 'QTc = QT / √(RR), RR = 60 / heart rate',
    fields: [
      { id: 'qtMs', type: 'number', label: text('QT', 'QT'), unit: 'ms', min: 200, max: 800, step: 1, required: true },
      { id: 'heartRate', type: 'number', label: text('معدل النبض', 'Heart rate'), unit: '/min', min: 20, max: 250, step: 1, required: true },
      sexField,
    ],
    references: [{ label: text('معادلة Bazett وإرشادات AHA/ACCF/HRS', 'Bazett formula and AHA/ACCF/HRS guidance') }],
    limitations: [
      text('Bazett تبالغ في التصحيح عند تسارع النبض وتقل عند بطئه. قد تكون Fridericia أنسب في بعض الحالات.', 'Bazett overcorrects at high heart rates and undercorrects at low rates. Fridericia may be preferable in some cases.'),
      text('تحتاج تخطيطًا قياسيًا ومراجعة الطبيب، خاصة مع الأدوية المطيلة لـ QT.', 'Requires a standard ECG and clinician review, especially with QT-prolonging medicines.'),
    ],
    compute(values) {
      const qt = numberValue(values, 'qtMs');
      const hr = numberValue(values, 'heartRate');
      const female = stringValue(values, 'sex') === 'female';
      const rr = 60 / hr;
      const qtc = round(qt / Math.sqrt(rr), 1);
      const high = qtc >= 500 || (female ? qtc >= 470 : qtc >= 460);
      const moderate = qtc >= (female ? 460 : 450);
      return {
        value: qtc,
        display: fmt(qtc, 1),
        unit: 'ms',
        interpretation: high
          ? text('QTc مطول بشكل مهم. راجع الأدوية والكهارل والتخطيط فورًا.', 'Markedly prolonged QTc. Review medicines, electrolytes, and ECG now.')
          : moderate
            ? text('QTc في الحد الأعلى. راجع الأدوية والكهارل والمتابعة.', 'QTc at the upper limit. Review medicines, electrolytes, and follow-up.')
            : text('QTc ضمن النطاق المعتاد، مع الاعتماد على التخطيط والسياق.', 'QTc within the usual range, interpreted with the ECG and context.'),
        severity: high ? 'high' : moderate ? 'moderate' : 'info',
        breakdown: [{ label: text('RR', 'RR'), value: `${fmt(rr, 2)} s` }],
      };
    },
  },
  {
    id: 'ideal-body-weight',
    version: '1.0',
    category: 'drug',
    title: text('الوزن المثالي (Devine)', 'Ideal body weight (Devine)'),
    description: text('تقدير الوزن المثالي المستخدم في بعض قرارات الجرعات.', 'Ideal body weight estimate used in some dosing decisions.'),
    formula: 'Male: 50 + 2.3 × (inches over 60); Female: 45.5 + 2.3 × (inches over 60)',
    fields: [
      { id: 'heightCm', type: 'number', label: text('الطول', 'Height'), unit: 'cm', min: 120, max: 230, step: 0.1, required: true },
      sexField,
    ],
    references: [{ label: text('Devine BJ, 1974', 'Devine BJ, 1974') }],
    limitations: [
      text('تقدير وليس وزنًا حقيقيًا. قد لا يناسب السمنة الشديدة أو الحالات الخاصة؛ استخدم الوزن المعدل حسب البروتوكول.', 'An estimate, not actual weight. May not fit severe obesity or special situations; use adjusted weight per protocol.'),
    ],
    compute(values) {
      const heightCm = numberValue(values, 'heightCm');
      const inches = heightCm / 2.54;
      const base = stringValue(values, 'sex') === 'female' ? 45.5 : 50;
      const value = round(base + 2.3 * Math.max(0, inches - 60), 1);
      return {
        value,
        display: fmt(value, 1),
        unit: 'kg',
        interpretation: text('وزن مثالي تقديري لبعض حسابات الجرعات. راجع المرجع الدوائي قبل الاستخدام.', 'Estimated ideal weight for some dosing calculations. Review the drug reference before use.'),
        severity: 'info',
      };
    },
  },
  {
    id: 'weight-based-dose',
    version: '1.0',
    category: 'pediatrics',
    title: text('جرعة حسب الوزن', 'Weight-based dose'),
    description: text('حساب جرعة لكل كيلوغرام والجرعة اليومية، مع فحص حد أقصى اختياري. ليس أمرًا دوائيًا.', 'Calculates a per-kilogram dose and daily total, with optional maximum checks. This is not a medication order.'),
    formula: 'Single dose = weight × mg/kg; daily = single dose × doses/day',
    fields: [
      { id: 'weightKg', type: 'number', label: text('الوزن', 'Weight'), unit: 'kg', min: 0.5, max: 300, step: 0.1, required: true },
      { id: 'doseMgPerKg', type: 'number', label: text('الجرعة لكل كجم', 'Dose per kg'), unit: 'mg/kg', min: 0.01, max: 1000, step: 0.01, required: true },
      { id: 'dosesPerDay', type: 'number', label: text('عدد الجرعات يوميًا', 'Doses per day'), min: 1, max: 12, step: 1, required: true },
      { id: 'maxSingleMg', type: 'number', label: text('الحد الأقصى للجرعة الواحدة (اختياري)', 'Maximum single dose (optional)'), unit: 'mg', min: 0, max: 100000, step: 0.1, required: false },
      { id: 'maxDailyMg', type: 'number', label: text('الحد الأقصى اليومي (اختياري)', 'Maximum daily dose (optional)'), unit: 'mg', min: 0, max: 200000, step: 0.1, required: false },
    ],
    references: [{ label: text('تحتاج مرجع جرعات أطفال معتمدًا وبروتوكول المؤسسة', 'Requires an approved pediatric dosing reference and organization protocol') }],
    limitations: [
      text('هذه الحاسبة لا تحدد دواءً ولا تشخيصًا ولا تعدل الجرعة. يجب التحقق من العمر والوزن والدلالة ووظائف الكلى والكبد والحدود القصوى والتركيز.', 'This calculator does not choose a medicine, diagnosis, or adjustment. Verify age, weight, indication, renal/hepatic function, maximum limits, and concentration.'),
      text('جرعات الأطفال تحددها مراجع معتمدة وبروتوكول المؤسسة، وليست نتيجة حساب آلي منفرد.', 'Pediatric doses are set by approved references and organization protocol, not by a standalone calculation.'),
    ],
    compute(values) {
      const weight = numberValue(values, 'weightKg');
      const perKg = numberValue(values, 'doseMgPerKg');
      const doses = numberValue(values, 'dosesPerDay');
      const single = round(weight * perKg, 2);
      const daily = round(single * doses, 2);
      const maxSingle = values.maxSingleMg === undefined ? null : Number(values.maxSingleMg);
      const maxDaily = values.maxDailyMg === undefined ? null : Number(values.maxDailyMg);
      const warnings: ClinicalText[] = [];
      let severity: ClinicalSeverity = 'info';
      if (maxSingle !== null && Number.isFinite(maxSingle) && maxSingle > 0 && single > maxSingle) {
        warnings.push(text('الجرعة الواحدة المحسوبة تتجاوز الحد الأقصى المدخل.', 'The calculated single dose exceeds the entered maximum.'));
        severity = 'high';
      }
      if (maxDaily !== null && Number.isFinite(maxDaily) && maxDaily > 0 && daily > maxDaily) {
        warnings.push(text('الجرعة اليومية المحسوبة تتجاوز الحد الأقصى المدخل.', 'The calculated daily dose exceeds the entered maximum.'));
        severity = 'high';
      }
      return {
        value: single,
        display: `${fmt(single, 2)} mg/dose · ${fmt(daily, 2)} mg/day`,
        unit: 'mg',
        interpretation: text('حساب رياضي فقط. تحقق من المرجع المعتمد والحد الأقصى والدلالة قبل أي وصف.', 'Mathematical calculation only. Verify the approved reference, maximum dose, and indication before any prescription.'),
        severity,
        warnings,
        breakdown: [
          { label: text('الجرعة الواحدة', 'Single dose'), value: `${fmt(single, 2)} mg` },
          { label: text('الجرعة اليومية', 'Daily dose'), value: `${fmt(daily, 2)} mg` },
        ],
      };
    },
  },
];

const BY_ID = new Map(CALCULATORS.map((calculator) => [calculator.id, calculator]));

export function getCalculator(id: string): CalculatorDefinition | undefined {
  return BY_ID.get(id);
}

export function listCalculators(): PublicCalculatorDefinition[] {
  return CALCULATORS.map(({ compute: _compute, ...definition }) => definition);
}

export function computeCalculator(id: string, rawInputs: unknown): CalculatorResult {
  const definition = getCalculator(id);
  if (!definition) {
    throw new ClinicalCalculationError('الحاسبة غير موجودة', 'calculatorId', text('الحاسبة غير موجودة', 'Calculator not found'));
  }
  const validation = validateCalculatorInputs(id, rawInputs);
  if (!validation.ok) {
    const first = validation.issues[0];
    throw new ClinicalCalculationError(first.message.ar, first.field, first.message);
  }
  const output = definition.compute(validation.values);
  return {
    calculatorId: definition.id,
    version: definition.version,
    category: definition.category,
    title: definition.title,
    inputs: validation.values,
    output,
    computedAt: new Date().toISOString(),
  };
}

export type CalculatorRegistryVersionLike = {
  reviewStatus?: string | null;
  reviewedAt?: Date | string | null;
  publishedAt?: Date | string | null;
  effectiveAt?: Date | string | null;
  expiresAt?: Date | string | null;
};

/**
 * A registry calculator version may only be presented or used clinically when
 * it is explicitly APPROVED by a qualified reviewer, has a review timestamp,
 * is published (publishedAt <= now), and is within its effective/expiry window.
 * Fails closed on missing or invalid timestamps.
 */
export function calculatorRegistryVersionUsable(
  version: CalculatorRegistryVersionLike | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!version || version.reviewStatus !== 'APPROVED' || !version.reviewedAt || !version.publishedAt) return false;
  const reviewedAt = new Date(version.reviewedAt);
  const publishedAt = new Date(version.publishedAt);
  if (Number.isNaN(reviewedAt.getTime()) || Number.isNaN(publishedAt.getTime())) return false;
  if (publishedAt.getTime() > now.getTime()) return false;
  if (version.effectiveAt) {
    const effectiveAt = new Date(version.effectiveAt);
    if (Number.isNaN(effectiveAt.getTime()) || effectiveAt.getTime() > now.getTime()) return false;
  }
  if (version.expiresAt) {
    const expiresAt = new Date(version.expiresAt);
    if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= now.getTime()) return false;
  }
  return true;
}

export function calculatorCategories(): { id: CalculatorCategory; label: ClinicalText }[] {
  return [
    { id: 'vitals', label: text('المؤشرات الحيوية', 'Vital signs') },
    { id: 'labs', label: text('المختبر', 'Laboratory') },
    { id: 'risk', label: text('تقييم المخاطر', 'Risk scores') },
    { id: 'drug', label: text('حسابات دوائية', 'Drug calculations') },
    { id: 'pediatrics', label: text('الأطفال', 'Pediatrics') },
    { id: 'cardiology', label: text('القلب', 'Cardiology') },
  ];
}
