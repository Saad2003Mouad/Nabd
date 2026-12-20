export type ClinicalText = { ar: string; en: string };

export type ClinicalSeverity = 'info' | 'low' | 'moderate' | 'high';

export type CalculatorCategory = 'vitals' | 'risk' | 'drug' | 'labs' | 'pediatrics' | 'cardiology';

export type CalculatorFieldOption = { value: string; label: ClinicalText };

export type CalculatorField = {
  id: string;
  type: 'number' | 'boolean' | 'select';
  label: ClinicalText;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: number | boolean | string;
  options?: CalculatorFieldOption[];
  help?: ClinicalText;
  required?: boolean;
};

export type CalculatorValues = Record<string, number | boolean | string>;

export type CalculatorOutput = {
  value: number | null;
  display: string;
  unit?: string;
  interpretation: ClinicalText;
  severity: ClinicalSeverity;
  breakdown?: { label: ClinicalText; value: string }[];
  warnings?: ClinicalText[];
};

export type CalculatorDefinition = {
  id: string;
  version: string;
  category: CalculatorCategory;
  title: ClinicalText;
  description: ClinicalText;
  formula: string;
  fields: CalculatorField[];
  references: { label: ClinicalText; url?: string }[];
  limitations: ClinicalText[];
  compute: (values: CalculatorValues) => CalculatorOutput;
};

export type PublicCalculatorDefinition = Omit<CalculatorDefinition, 'compute'>;

export type CalculatorResult = {
  calculatorId: string;
  version: string;
  category: CalculatorCategory;
  title: ClinicalText;
  inputs: CalculatorValues;
  output: CalculatorOutput;
  computedAt: string;
};

export type PatientDemographics = {
  id: string;
  name?: string | null;
  dateOfBirth?: Date | string | null;
  gender?: string | null;
  bloodType?: string | null;
};

export type AllergyRecord = {
  id: string;
  substance: string;
  reaction?: string | null;
  severity?: string | null;
};

export type ConditionRecord = {
  id: string;
  name: string;
  status?: string | null;
  code?: string | null;
};

export type MedicationRecord = {
  id: string;
  name: string;
  dose?: string | null;
  frequency?: string | null;
  route?: string | null;
  isActive?: boolean;
  endDate?: Date | string | null;
};

export type PrescriptionItemRecord = {
  id: string;
  medicationName: string;
  dose?: string | null;
  frequency?: string | null;
  durationDays?: number | null;
};

export type PrescriptionRecord = {
  id: string;
  status?: string | null;
  encounterId?: string | null;
  issuedAt?: Date | string | null;
  createdAt?: Date | string | null;
  organization?: { name: string } | null;
  items: PrescriptionItemRecord[];
};

export type LabResultRecord = {
  id: string;
  testName: string;
  value?: string | null;
  unit?: string | null;
  referenceRange?: string | null;
  flag?: string | null;
  resultedAt?: Date | string | null;
};

export type LabOrderRecord = {
  id: string;
  status?: string | null;
  orderedAt: Date | string;
  resultedAt?: Date | string | null;
  organization?: { name: string } | null;
  results: LabResultRecord[];
};

export type EncounterRecord = {
  id: string;
  status?: string | null;
  signedAt?: Date | string | null;
  chiefComplaint?: string | null;
  assessment?: string | null;
  plan?: string | null;
  doctorProfile?: { user?: { name: string } | null } | null;
  diagnoses: { id: string; description: string }[];
};

export type ClinicalChartInput = {
  allergies: AllergyRecord[];
  conditions: ConditionRecord[];
  medications: MedicationRecord[];
  prescriptions: PrescriptionRecord[];
  labs: LabOrderRecord[];
  encounters: EncounterRecord[];
};

export type LabPoint = {
  value: number;
  raw: string;
  at: string;
  flag?: string | null;
  orderId: string;
  organization?: string | null;
};

export type LabTrendStatus = 'LOW' | 'HIGH' | 'CRITICAL' | 'NORMAL' | 'UNKNOWN';

export type LabTrend = {
  key: string;
  testName: string;
  unit?: string | null;
  points: LabPoint[];
  latest: LabPoint;
  previous?: LabPoint;
  delta?: number;
  deltaPercent?: number;
  direction: 'UP' | 'DOWN' | 'STABLE' | 'UNKNOWN';
  referenceRange?: string | null;
  range?: { low?: number; high?: number } | null;
  status: LabTrendStatus;
  newAbnormal: boolean;
  markedChange: boolean;
};

export type LabIntelligenceSummary = {
  totalResults: number;
  numericResults: number;
  abnormal: number;
  critical: number;
  trends: LabTrend[];
  newAbnormalities: LabTrend[];
};

export type MedicationSafetyEvidence = {
  evidenceId: string;
  title: string;
  type: string;
  relation: string;
  sourceKey: string | null;
  sourceName: string | null;
  sourceVersion: string | null;
  publisher: string | null;
  reviewedAt: string | null;
  approvalStatus: string;
  url: string | null;
  doi: string | null;
};

export type MedicationSafetyKnowledgeMeta = {
  kind: 'DrugInteraction' | 'DrugSafetyRule';
  id: string;
  reviewStatus: 'APPROVED';
  reviewedAt: string;
  severity: ClinicalSeverity;
  reason: string;
  evidence: MedicationSafetyEvidence[];
};

export type ApprovedInteractionRule = {
  id: string;
  ingredientAIds: string[];
  ingredientBIds: string[];
  ingredientANames: string[];
  ingredientBNames: string[];
  severity: ClinicalSeverity;
  sourceSeverity: string;
  title: ClinicalText;
  detail: ClinicalText;
  recommendation: ClinicalText;
  source: ClinicalText;
  sourceUrl?: string;
  reviewedAt: string;
  evidence: MedicationSafetyEvidence[];
};

export type ApprovedSafetyRuleApplicability = {
  ingredientIds?: string[];
  maxEgfrExclusive?: number;
  minEgfrInclusive?: number;
  minAgeInclusive?: number;
  maxAgeExclusive?: number;
  conditionNameIncludes?: string[];
  severity?: ClinicalSeverity;
};

export type ApprovedSafetyRule = {
  id: string;
  ingredientId: string | null;
  productId: string | null;
  ruleType: string;
  conditionCode: string | null;
  title: ClinicalText;
  detail: ClinicalText;
  recommendation: ClinicalText;
  applicability: ApprovedSafetyRuleApplicability | null;
  reviewedAt: string;
  evidence: MedicationSafetyEvidence[];
};

export type ApprovedMedicationKnowledge = {
  loaded: boolean;
  interactions: ApprovedInteractionRule[];
  safetyRules: ApprovedSafetyRule[];
  ingredientIdByAlias: Record<string, string[]>;
  ingredientNameById: Record<string, string>;
  approvedIngredientCount: number;
  approvedProductCount: number;
  approvedBrandCount: number;
  approvedEvidenceCount: number;
  approvedInteractionCount: number;
  approvedSafetyRuleCount: number;
  pendingInteractionCandidateCount: number;
  pendingSafetyRuleCandidateCount: number;
  excludedInteractionCount: number;
  excludedSafetyRuleCount: number;
  warnings: ClinicalText[];
};

export type MedicationSafetyCheck = {
  key: string;
  type: 'ALLERGY' | 'DUPLICATE' | 'INTERACTION' | 'RENAL' | 'SAFETY_RULE';
  severity: ClinicalSeverity;
  title: ClinicalText;
  detail: ClinicalText;
  recommendation: ClinicalText;
  source: ClinicalText;
  sourceUrl?: string;
  medications: string[];
  knowledge?: MedicationSafetyKnowledgeMeta;
};

export type MedicationSafetyReport = {
  checks: MedicationSafetyCheck[];
  activeTherapies: number;
  allergyMatches: number;
  duplicateGroups: number;
  interactionMatches: number;
  safetyRuleMatches: number;
  renalFlags: number;
  egfr: { value: number; stage: string; date: string | null } | null;
  coverage: {
    interactionRuleCount: number;
    approvedSafetyRuleCount: number;
    approvedEvidenceCount: number;
    approvedCatalogIngredientCount: number;
    approvedCatalogProductCount: number;
    pendingCandidateCount: number;
    excludedUnapprovedRuleCount: number;
    knowledgeLoaded: boolean;
    insufficientCoverage: true;
    comprehensive: false;
    label: ClinicalText;
    disclaimer: ClinicalText;
    warnings: ClinicalText[];
  };
};

export type ClinicalAlertCategory = 'ALLERGY' | 'DUPLICATE' | 'INTERACTION' | 'RENAL' | 'SAFETY_RULE' | 'LAB' | 'GAP' | 'RISK';

export type ClinicalAlert = {
  key: string;
  category: ClinicalAlertCategory;
  severity: ClinicalSeverity;
  title: ClinicalText;
  detail: ClinicalText;
  recommendation: ClinicalText;
  source?: ClinicalText;
  sourceUrl?: string;
  entity?: { type: string; id: string };
};

export type ClinicalIntelligence = {
  generatedAt: string;
  patient: {
    age: number | null;
    gender: string | null;
    bloodType: string | null;
  };
  medicationSafety: MedicationSafetyReport;
  labs: LabIntelligenceSummary;
  alerts: ClinicalAlert[];
  egfr: { value: number; stage: string; date: string | null; interpretation: ClinicalText } | null;
  counts: {
    activeMedications: number;
    activeConditions: number;
    allergies: number;
    abnormalLabs: number;
    criticalLabs: number;
    signedEncounters: number;
  };
};
