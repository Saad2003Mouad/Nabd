/**
 * Versioned clinical calculator registry seed.
 *
 * Copies the 22 calculator definitions from `@nabd/core` into the versioned
 * `ClinicalCalculator` / `ClinicalCalculatorVersion` registry:
 *   - parent row per calculator (code, bilingual title/description);
 *   - one version row per calculator definition version (initially `1.0`);
 *   - input/output definitions, units, interpretation metadata, test cases;
 *   - unapproved reference-only evidence stubs linked with CONTEXT relation.
 *
 * Safety properties:
 *   - Versions are always written as PENDING_REVIEW and are never auto-approved.
 *   - Re-running is idempotent when the spec hash is unchanged.
 *   - If a local calculator definition changed without bumping its version,
 *     the seed refuses to overwrite the existing version row (fail loudly so a
 *     new version can be introduced instead of silently changing results).
 *   - Every test case is executed against the real calculator before writing;
 *     any mismatch aborts the seed.
 *
 * Usage:
 *   tsx scripts/clinical-knowledge/seed-calculators.ts            (dry run)
 *   tsx scripts/clinical-knowledge/seed-calculators.ts --apply    (persist)
 */
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { PrismaClient } from '@prisma/client';
import {
  computeCalculator,
  listCalculators,
  validateCalculatorInputs,
} from '../../packages/core/src/clinical/calculators';
import { canonicalJson } from '../../packages/core/src/clinical/knowledge-review';
import { clinicalPrismaOptions } from './db-connection.mjs';

type PrismaLike = InstanceType<typeof PrismaClient>;

const CATEGORY_MAP: Record<string, string> = {
  vitals: 'VITAL_SIGNS',
  labs: 'LABORATORY',
  risk: 'RISK_SCORE',
  drug: 'DRUG_DOSING',
  pediatrics: 'PEDIATRICS',
  cardiology: 'CARDIOLOGY',
  renal: 'RENAL',
  other: 'OTHER',
};

const UNIT_CODE_MAP: Record<string, string> = {
  kg: 'KG',
  mg: 'MG',
  mL: 'ML',
  '%': 'PCT',
  hours: 'HR',
};

type SeedCase = {
  key: string;
  description: string;
  inputs: Record<string, number | boolean | string>;
  expectedValue: number | null;
  tolerance?: number;
  boundary?: boolean;
};

const TEST_CASES: Record<string, SeedCase[]> = {
  bmi: [
    { key: 'adult-normal', description: '70 kg, 175 cm', inputs: { weightKg: 70, heightCm: 175 }, expectedValue: 22.9 },
    { key: 'boundary-lower-min', description: 'Minimum height and weight within fields bounds', inputs: { weightKg: 1, heightCm: 30 }, expectedValue: 11.1, boundary: true },
  ],
  'bsa-mosteller': [
    { key: 'adult-standard', description: '175 cm, 70 kg', inputs: { heightCm: 175, weightKg: 70 }, expectedValue: 1.84 },
    { key: 'boundary-max-height', description: 'Maximum height bound', inputs: { heightCm: 300, weightKg: 100 }, expectedValue: 2.89, boundary: true },
  ],
  map: [
    { key: 'normal-bp', description: '120/80 mmHg', inputs: { sbp: 120, dbp: 80 }, expectedValue: 93.3 },
    { key: 'low-map-boundary', description: 'Low MAP threshold check at 90/60', inputs: { sbp: 90, dbp: 60 }, expectedValue: 70, boundary: true },
  ],
  'egfr-ckd-epi-2021': [
    { key: 'male-mgdl', description: 'Creatinine 1.0 mg/dL, age 50, male', inputs: { creatinine: 1, creatinineUnit: 'mgdl', age: 50, sex: 'male' }, expectedValue: 91.7 },
    { key: 'unit-conversion-umol', description: 'Same value supplied as 88.4 umol/L must match mg/dL result', inputs: { creatinine: 88.4, creatinineUnit: 'umol', age: 50, sex: 'male' }, expectedValue: 91.7, boundary: true },
  ],
  eag: [
    { key: 'hba1c-seven', description: 'HbA1c 7%', inputs: { hba1c: 7 }, expectedValue: 154.2 },
    { key: 'boundary-min-hba1c', description: 'Lower HbA1c input bound', inputs: { hba1c: 3 }, expectedValue: 39.4, boundary: true },
  ],
  'corrected-calcium': [
    { key: 'hypoalbuminemia', description: 'Calcium 8 mg/dL, albumin 2 g/dL', inputs: { calcium: 8, albumin: 2 }, expectedValue: 9.6 },
    { key: 'normal-albumin', description: 'Albumin 4 g/dL leaves calcium unchanged', inputs: { calcium: 9, albumin: 4 }, expectedValue: 9 },
  ],
  'anion-gap': [
    { key: 'normal-gap', description: 'Na 140, Cl 100, HCO3 24', inputs: { sodium: 140, chloride: 100, bicarbonate: 24 }, expectedValue: 16 },
    { key: 'boundary-elevated', description: 'High anion gap example', inputs: { sodium: 140, chloride: 98, bicarbonate: 18 }, expectedValue: 24, boundary: true },
  ],
  'corrected-sodium': [
    { key: 'hyperglycemia', description: 'Na 130, glucose 600 mg/dL', inputs: { sodium: 130, glucose: 600 }, expectedValue: 142 },
    { key: 'normoglycemia', description: 'Glucose 100 leaves sodium unchanged', inputs: { sodium: 140, glucose: 100 }, expectedValue: 140 },
  ],
  'ldl-friedewald': [
    { key: 'standard-lipids', description: 'TC 200, HDL 40, TG 150', inputs: { totalCholesterol: 200, hdl: 40, triglycerides: 150 }, expectedValue: 130 },
    { key: 'boundary-tg-limit', description: 'Triglycerides at 400 mg/dL boundary returns no Friedewald value', inputs: { totalCholesterol: 220, hdl: 40, triglycerides: 400 }, expectedValue: null, boundary: true },
  ],
  'ag-ratio': [
    { key: 'normal-ratio', description: 'Albumin 4, total protein 7 g/dL', inputs: { albumin: 4, totalProtein: 7 }, expectedValue: 1.33 },
    { key: 'boundary-low-albumin', description: 'Low albumin input bound', inputs: { albumin: 0.5, totalProtein: 6 }, expectedValue: 0.09, boundary: true },
  ],
  mentzer: [
    { key: 'classic-value', description: 'MCV 80 fL, RBC 5 million/uL', inputs: { mcv: 80, rbc: 5 }, expectedValue: 16 },
    { key: 'boundary-max-mcv', description: 'Maximum MCV input bound', inputs: { mcv: 150, rbc: 10 }, expectedValue: 15, boundary: true },
  ],
  'cockcroft-gault': [
    { key: 'male-standard', description: 'Age 60, 70 kg, creatinine 1.0, male', inputs: { age: 60, weightKg: 70, creatinine: 1, sex: 'male' }, expectedValue: 77.8 },
    { key: 'female-factor', description: 'Same values with female factor', inputs: { age: 60, weightKg: 70, creatinine: 1, sex: 'female' }, expectedValue: 66.1 },
  ],
  'iv-drip-rate': [
    { key: 'standard-infusion', description: '1000 mL over 8 h with 20 gtt/mL set', inputs: { volumeMl: 1000, hours: 8, dropFactor: 20 }, expectedValue: 125 },
    { key: 'boundary-min-volume', description: 'Minimum volume input bound', inputs: { volumeMl: 1, hours: 1, dropFactor: 20 }, expectedValue: 1, boundary: true },
  ],
  'cha2ds2-vasc': [
    { key: 'high-risk-female', description: 'Age 78 female with CHF, HTN, DM, vascular disease', inputs: { age: 78, sex: 'female', chf: true, hypertension: true, diabetes: true, stroke: false, vascular: true }, expectedValue: 7 },
    { key: 'zero-risk-male', description: 'Young male without risk factors', inputs: { age: 30, sex: 'male', chf: false, hypertension: false, diabetes: false, stroke: false, vascular: false }, expectedValue: 0 },
  ],
  'has-bled': [
    { key: 'multiple-risk-factors', description: 'Age 70, HTN, renal disease, bleeding, drugs', inputs: { age: 70, hypertension: true, renal: true, liver: false, stroke: false, bleeding: true, labileInr: false, drugs: true, alcohol: false }, expectedValue: 5 },
    { key: 'boundary-no-factors', description: 'No bleeding risk factors at age 40', inputs: { age: 40, hypertension: false, renal: false, liver: false, stroke: false, bleeding: false, labileInr: false, drugs: false, alcohol: false }, expectedValue: 0 },
  ],
  'curb-65': [
    { key: 'moderate-risk', description: 'Urea 8 mmol/L, age 70, other items absent', inputs: { confusion: false, ureaValue: 8, ureaUnit: 'mmol', respiratoryRate: 24, sbp: 130, dbp: 80, age: 70 }, expectedValue: 2 },
    { key: 'bun-unit', description: 'BUN conversion keeps threshold consistent', inputs: { confusion: false, ureaValue: 20, ureaUnit: 'bun', respiratoryRate: 24, sbp: 130, dbp: 80, age: 50 }, expectedValue: 1 },
  ],
  qsofa: [
    { key: 'two-criteria', description: 'RR and SBP criteria present', inputs: { respiratoryRate: true, alteredMentation: false, sbp: true }, expectedValue: 2 },
    { key: 'zero-criteria', description: 'No criteria present', inputs: { respiratoryRate: false, alteredMentation: false, sbp: false }, expectedValue: 0 },
  ],
  'wells-dvt': [
    { key: 'two-points', description: 'Active cancer and leg swelling', inputs: { activeCancer: true, paralysis: false, bedridden: false, tenderness: false, legSwelling: true, calfSwelling: false, pittingEdema: false, collateralVeins: false, previousDvt: false, alternative: false }, expectedValue: 2 },
    { key: 'minus-two-alternative', description: 'Alternative diagnosis subtracts two points', inputs: { activeCancer: false, paralysis: false, bedridden: false, tenderness: false, legSwelling: false, calfSwelling: false, pittingEdema: false, collateralVeins: false, previousDvt: false, alternative: true }, expectedValue: -2, boundary: true },
  ],
  'wells-pe': [
    { key: 'moderate-probability', description: 'DVT signs, tachycardia, malignancy', inputs: { dvtSigns: true, peLikely: false, heartRate: true, immobilization: false, previousPe: false, hemoptysis: false, malignancy: true }, expectedValue: 5.5 },
    { key: 'zero-points', description: 'No criteria present', inputs: { dvtSigns: false, peLikely: false, heartRate: false, immobilization: false, previousPe: false, hemoptysis: false, malignancy: false }, expectedValue: 0 },
  ],
  'qtc-bazett': [
    { key: 'hr-sixty', description: 'QT 400 ms at HR 60 bpm', inputs: { qtMs: 400, heartRate: 60, sex: 'male' }, expectedValue: 400 },
    { key: 'boundary-rr-conversion', description: 'QT 400 ms at HR 100 bpm (RR 0.6 s)', inputs: { qtMs: 400, heartRate: 100, sex: 'female' }, expectedValue: 516.4, boundary: true },
  ],
  'ideal-body-weight': [
    { key: 'male-175cm', description: 'Male 175 cm (Devine)', inputs: { heightCm: 175, sex: 'male' }, expectedValue: 70.5 },
    { key: 'female-160cm', description: 'Female 160 cm (Devine)', inputs: { heightCm: 160, sex: 'female' }, expectedValue: 52.4 },
  ],
  'weight-based-dose': [
    { key: 'standard-dose', description: '20 kg at 10 mg/kg/dose 3 times daily', inputs: { weightKg: 20, doseMgPerKg: 10, dosesPerDay: 3 }, expectedValue: 200 },
    { key: 'max-single-warning', description: 'Optional single maximum below calculated dose triggers warning', inputs: { weightKg: 20, doseMgPerKg: 10, dosesPerDay: 3, maxSingleMg: 150 }, expectedValue: 200, boundary: true },
  ],
};

function sha256(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

export function buildCalculatorSpec(calculator: ReturnType<typeof listCalculators>[number], sampleValue: number | null, sampleUnit?: string) {
  const units = calculator.fields
    .filter((field) => field.unit)
    .map((field) => ({ field: field.id, unit: field.unit }));
  return {
    schema: 'nabd-calculator-spec-v1',
    code: calculator.id,
    version: calculator.version,
    category: calculator.category,
    registryCategory: CATEGORY_MAP[calculator.category] ?? 'OTHER',
    title: calculator.title,
    description: calculator.description,
    formula: calculator.formula,
    references: calculator.references,
    limitations: calculator.limitations,
    assumptions: [
      {
        ar: 'تطبق القيم المدخلة ضمن الحدود المحددة في الحقول؛ الحاسبة أداة حساب ولا تشخص ولا تصف دواءً.',
        en: 'Inputs are assumed to be valid measurements within the defined field bounds; the calculator is a computation aid and does not diagnose or prescribe.',
      },
    ],
    exclusions: calculator.limitations,
    units,
    outputSample: { value: sampleValue, unit: sampleUnit ?? null },
    fields: calculator.fields.map((field) => ({
      id: field.id,
      type: field.type,
      label: field.label,
      unit: field.unit ?? null,
      min: field.min ?? null,
      max: field.max ?? null,
      step: field.step ?? null,
      required: field.required !== false,
      defaultValue: field.defaultValue ?? null,
      options: field.options ?? null,
      help: field.help ?? null,
    })),
  };
}

type PlannedCalculator = ReturnType<typeof planCalculator>;

export function planCalculator(calculator: ReturnType<typeof listCalculators>[number]) {
  const cases = TEST_CASES[calculator.id];
  if (!cases?.length) throw new Error(`No seed test cases defined for calculator ${calculator.id}`);
  const preparedCases = cases.map((testCase) => {
    const validation = validateCalculatorInputs(calculator.id, testCase.inputs);
    if (!validation.ok) {
      throw new Error(`Seed test case ${calculator.id}/${testCase.key} failed validation: ${JSON.stringify(validation.issues)}`);
    }
    const result = computeCalculator(calculator.id, testCase.inputs);
    const tolerance = testCase.tolerance ?? 0.15;
    const valueOk = testCase.expectedValue === null
      ? result.output.value === null
      : result.output.value !== null && Math.abs(result.output.value - testCase.expectedValue) <= tolerance;
    if (!valueOk) {
      throw new Error(
        `Seed test case ${calculator.id}/${testCase.key} expected ${testCase.expectedValue} but computed ${result.output.value}`,
      );
    }
    return {
      key: testCase.key,
      description: testCase.description,
      inputs: testCase.inputs,
      expectedOutput: {
        value: testCase.expectedValue,
        unit: result.output.unit ?? null,
        severity: result.output.severity,
      },
      tolerances: { value: tolerance },
      isBoundaryCase: Boolean(testCase.boundary),
    };
  });
  const sample = preparedCases[0];
  const sampleResult = computeCalculator(calculator.id, sample.inputs);
  const spec = buildCalculatorSpec(calculator, sampleResult.output.value, sampleResult.output.unit);
  const specHash = sha256(canonicalJson(spec));
  return {
    calculator,
    category: CATEGORY_MAP[calculator.category] ?? 'OTHER',
    spec,
    specHash,
    testCases: preparedCases,
    sampleOutput: sampleResult.output,
  };
}

async function ensureReferenceEvidence(db: PrismaLike, calculator: PlannedCalculator) {
  const links: { evidenceId: string; relation: 'CONTEXT' }[] = [];
  for (const reference of calculator.calculator.references) {
    const url = reference.url ?? null;
    const externalId = `calculator-reference:${sha256(`${reference.label.en}|${url ?? ''}`).slice(0, 24)}`;
    let evidence = await db.clinicalEvidenceRecord.findFirst({ where: { externalId }, select: { id: true } });
    if (!evidence) {
      evidence = await db.clinicalEvidenceRecord.create({
        data: {
          externalId,
          type: 'OTHER',
          title: reference.label.en || reference.label.ar,
          url,
          evidenceLevel: 'reference-only-unverified',
          summary: 'Reference copied from the built-in calculator definition. Not verified, not approved, and not an operationally licensed source record.',
          reviewStatus: 'IMPORTED',
        },
        select: { id: true },
      });
    }
    links.push({ evidenceId: evidence.id, relation: 'CONTEXT' });
  }
  return links;
}

async function ensureVersionEvidenceLinks(
  db: PrismaLike,
  versionId: string,
  calculator: PlannedCalculator,
  summary: { evidenceLinks: number; evidenceLinksCreated: number },
) {
  const evidenceLinks = await ensureReferenceEvidence(db, calculator);
  for (const link of evidenceLinks) {
    const existingLink = await db.calculatorVersionEvidence.findUnique({
      where: {
        versionId_evidenceId_relation: {
          versionId,
          evidenceId: link.evidenceId,
          relation: link.relation,
        },
      },
      select: { id: true },
    });
    if (!existingLink) summary.evidenceLinksCreated += 1;
    await db.calculatorVersionEvidence.upsert({
      where: {
        versionId_evidenceId_relation: {
          versionId,
          evidenceId: link.evidenceId,
          relation: link.relation,
        },
      },
      create: {
        versionId,
        evidenceId: link.evidenceId,
        relation: link.relation,
        notes: 'Reference-only stub copied from calculator definition; pending human verification and not approved.',
      },
      update: {},
    });
    summary.evidenceLinks += 1;
  }
}

export async function seedCalculators(
  prisma: PrismaLike,
  { apply = false, logger = console.log }: { apply?: boolean; logger?: (message: string) => void } = {},
) {
  const calculators = listCalculators();
  if (calculators.length !== 22) throw new Error(`Expected 22 calculators, found ${calculators.length}`);
  const planned = calculators.map(planCalculator);

  const units = await prisma.clinicalUnit.findMany({ select: { id: true, code: true } });
  const unitIdByCode = new Map(units.map((unit) => [unit.code, unit.id]));

  const summary = {
    mode: apply ? 'apply' : 'dry-run',
    calculators: planned.length,
    created: 0,
    unchanged: 0,
    wouldCreate: 0,
    pendingReview: 0,
    testCases: planned.reduce((sum, item) => sum + item.testCases.length, 0),
    evidenceLinks: 0,
    evidenceLinksCreated: 0,
    items: [] as { code: string; version: string; action: 'create' | 'unchanged'; specHash: string; category: string }[],
  };

  for (const item of planned) {
    const calculator = await prisma.clinicalCalculator.findUnique({
      where: { code: item.calculator.id },
      include: { versions: true },
    });
    const existingVersion = calculator?.versions.find((version) => version.version === item.calculator.version);
    if (existingVersion) {
      const existingSpec = existingVersion.formulaSpec as { specHash?: string } | null;
      const storedHash = existingSpec && typeof existingSpec === 'object' && typeof existingSpec.specHash === 'string'
        ? existingSpec.specHash
        : sha256(canonicalJson(existingVersion.formulaSpec));
      const comparableExisting = existingSpec && typeof existingSpec === 'object' && 'specHash' in existingSpec
        ? sha256(canonicalJson({ ...existingSpec, specHash: undefined }))
        : storedHash;
      if (comparableExisting !== item.specHash) {
        throw new Error(
          `Calculator ${item.calculator.id}@${item.calculator.version} already exists with a different specification ` +
          `(stored ${storedHash.slice(0, 12)}, current ${item.specHash.slice(0, 12)}). ` +
          'Bump the calculator version in packages/core/src/clinical/calculators.ts instead of overwriting a released version.',
        );
      }
      summary.unchanged += 1;
      if (existingVersion.reviewStatus === 'PENDING_REVIEW') summary.pendingReview += 1;
      // Self-heal reference links if an earlier run stopped after creating the
      // version but before finishing its evidence links. This never changes the
      // versioned formula or review status.
      if (apply) await ensureVersionEvidenceLinks(prisma, existingVersion.id, item, summary);
      summary.items.push({
        code: item.calculator.id,
        version: item.calculator.version,
        action: 'unchanged',
        specHash: item.specHash,
        category: item.category,
      });
      continue;
    }

    if (!apply) {
      summary.wouldCreate += 1;
      summary.items.push({
        code: item.calculator.id,
        version: item.calculator.version,
        action: 'create',
        specHash: item.specHash,
        category: item.category,
      });
      continue;
    }

    const specWithHash = { ...item.spec, specHash: item.specHash };
    const sampleOutputUnitCode = item.sampleOutput.unit ? UNIT_CODE_MAP[item.sampleOutput.unit] : undefined;
    const parent = await prisma.clinicalCalculator.upsert({
      where: { code: item.calculator.id },
      create: {
        code: item.calculator.id,
        name: item.calculator.title.ar,
        description: item.calculator.description.ar,
        category: item.category as any,
      },
      update: {
        name: item.calculator.title.ar,
        description: item.calculator.description.ar,
        category: item.category as any,
      },
    });
    const created = await prisma.clinicalCalculatorVersion.create({
      data: {
        calculatorId: parent.id,
        version: item.calculator.version,
        formulaSpec: specWithHash as any,
        clinicalPurpose: item.calculator.description.ar,
        warnings: [item.calculator.limitations.map((line) => line.ar).join('\n'), item.calculator.formula].filter(Boolean).join('\n'),
        limitations: item.calculator.limitations.map((line) => line.ar).join('\n'),
        exclusions: item.calculator.limitations.map((line) => line.en).join('\n'),
        reviewStatus: 'PENDING_REVIEW',
        reviewedAt: null,
        publishedAt: null,
        inputs: {
          create: item.calculator.fields.map((field, index) => {
            const unitCode = field.unit ? UNIT_CODE_MAP[field.unit] : undefined;
            return {
              code: field.id,
              label: field.label.ar,
              description: [field.label.en, field.help?.en].filter(Boolean).join(' — ') || null,
              valueType: (field.type === 'number' ? 'NUMBER' : field.type === 'boolean' ? 'BOOLEAN' : 'ENUM') as any,
              unitId: unitCode ? unitIdByCode.get(unitCode) ?? null : null,
              isRequired: field.required !== false,
              defaultValue: field.defaultValue === undefined ? undefined : (field.defaultValue as any),
              minimumValue: field.min ?? null,
              maximumValue: field.max ?? null,
              allowedValues: field.options ? (field.options as any) : undefined,
              validationRules: {
                unitLabel: field.unit ?? null,
                step: field.step ?? null,
                label: field.label,
                help: field.help ?? null,
              } as any,
              displayOrder: index,
            };
          }),
        },
        outputs: {
          create: [
            {
              code: 'value',
              label: 'القيمة المحسوبة',
              description: `Primary numeric result — ${item.calculator.title.en}`,
              valueType: 'NUMBER' as any,
              unitId: sampleOutputUnitCode ? unitIdByCode.get(sampleOutputUnitCode) ?? null : null,
              displayOrder: 0,
              interpretation: item.sampleOutput.display,
            },
          ],
        },
        testCases: {
          create: item.testCases.map((testCase) => ({
            key: testCase.key,
            description: testCase.description,
            inputs: testCase.inputs as any,
            expectedOutput: testCase.expectedOutput as any,
            tolerances: testCase.tolerances as any,
            isBoundaryCase: testCase.isBoundaryCase,
          })),
        },
      },
    });

    await ensureVersionEvidenceLinks(prisma, created.id, item, summary);
    summary.created += 1;
    summary.pendingReview += 1;
    summary.items.push({
      code: item.calculator.id,
      version: item.calculator.version,
      action: 'create',
      specHash: item.specHash,
      category: item.category,
    });
    logger(`created ${item.calculator.id}@${item.calculator.version} [PENDING_REVIEW] with ${item.testCases.length} test case(s)`);
  }

  return summary;
}

async function main() {
  const apply = process.argv.includes('--apply');
  const prisma = new PrismaClient(clinicalPrismaOptions());
  try {
    const summary = await seedCalculators(prisma, { apply });
    console.log(JSON.stringify({ ...summary, items: undefined }, null, 2));
    if (!apply) console.log('Dry run only. Re-run with --apply to write the calculator registry.');
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.stack : error);
    process.exitCode = 1;
  });
}
