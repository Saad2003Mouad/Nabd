import path from 'node:path';
import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(scriptDir, '..', '..');
export const dataRoot = path.resolve(repoRoot, '..', 'Clinical Knowledge');
export const reportDir = path.join(repoRoot, 'docs', 'clinical-knowledge');
export const IMPORTER_VERSION = 'nabd-clinical-importer-1.0.0';

// The supplied label snapshot is several gigabytes when decompressed. We retain a
// complete metadata index for every label, and import full section text for a
// deterministic, bounded sample per source partition. This is a storage-bound
// choice, not a clinical approval or a statement that other label text is absent.
export const LABEL_TEXT_SAMPLE_PER_PART = 10;

export function listPdfNames(names) {
  return names.filter((name) => name.toLowerCase().endsWith('.pdf')).sort((a, b) => a.localeCompare(b));
}

export async function discoverSourceFiles() {
  const names = await readdir(dataRoot);
  const byName = (predicate, label) => {
    const matches = names.filter(predicate);
    if (matches.length !== 1) throw new Error(`Expected exactly one ${label} in ${dataRoot}, found ${matches.length}`);
    return path.join(dataRoot, matches[0]);
  };
  const labels = names
    .filter((name) => /^drug-label-\d{4}-of-0014\.json\.zip$/i.test(name))
    .sort()
    .map((name) => path.join(dataRoot, name));
  const ddinter = names
    .filter((name) => /^ddinter_downloads_code_(?:A|B|D|H|L|P|R|V)\.csv$/i.test(name))
    .sort()
    .map((name) => path.join(dataRoot, name));
  const pdfs = listPdfNames(names).map((name) => path.join(dataRoot, name));
  const findPdf = (predicate, label) => {
    const matches = pdfs.filter((file) => predicate(path.basename(file).toLowerCase()));
    if (matches.length !== 1) throw new Error(`Expected exactly one ${label} PDF, found ${matches.length}`);
    return matches[0];
  };
  if (labels.length !== 14) throw new Error(`Expected 14 openFDA drug-label partitions, found ${labels.length}`);
  if (ddinter.length !== 8) throw new Error(`Expected 8 DDInter CSV groups, found ${ddinter.length}`);

  return {
    rxnorm: byName((name) => /^RxNorm_full_prescribe_12072026\.zip$/i.test(name), 'RxNorm CPSC archive'),
    drugsfda: byName((name) => /^drug-drugsfda-0001-of-0001\.json\.zip$/i.test(name), 'openFDA Drugs@FDA archive'),
    ndc: byName((name) => /^drug-ndc-0001-of-0001\.json\.zip$/i.test(name), 'openFDA NDC archive'),
    labels,
    ddinter,
    atcWorkbook: byName((name) => /^ATC_DDD_new and alterations 2026_final\.xlsx$/i.test(name), 'WHO ATC/DDD 2026 workbook'),
    atcGuidelines: findPdf((name) => name.includes('2026 guidelines for atc classification'), 'WHO ATC/DDD 2026 guidelines'),
    yemenNEML2019: findPdf((name) => name.includes('national essential medicines list 2019'), 'Yemen NEML 2019'),
    yemenGuidelines2024: findPdf((name) => name.includes('treatment') && name.includes('2024'), 'Yemen Treatment Guidelines 2024'),
    yemenNEML2023: findPdf((name) => name.includes('2023') && (name.includes('essential') || name.includes('الأدوية')), 'Yemen essential medicines list 2023'),
    yemenPolicy: findPdf((name) => name.includes('السياسة الدوائية'), 'Yemen national medicine policy'),
  };
}

const WHOCC_LICENSE = {
  identifier: 'WHOCC-ATC-DDD-2026',
  name: 'WHO Collaborating Centre ATC/DDD 2026 copyright terms',
  termsUrl: 'https://atcddd.fhi.no/',
  useType: 'NON_COMMERCIAL',
  commercialUse: 'PROHIBITED',
  redistribution: 'CONDITIONAL',
  attributionRequired: true,
  shareAlike: false,
  notes:
    'The supplied 2026 ATC/DDD publication states that use of all or parts requires reference to the WHO Collaborating Centre for Drug Statistics Methodology, commercial copying/distribution is not allowed, and changing or manipulating the material is not allowed. It is not a WHO publication.',
};

const OPENFDA_LICENSE = {
  identifier: 'OPENFDA-PUBLIC-DOMAIN',
  name: 'openFDA public data terms (with attribution)',
  termsUrl: 'https://open.fda.gov/license/',
  useType: 'PUBLIC_DOMAIN',
  commercialUse: 'ALLOWED',
  redistribution: 'ALLOWED',
  attributionRequired: true,
  shareAlike: false,
  notes:
    'openFDA states that its data is generally public domain/CC0 unless third-party content is identified. Keep FDA/openFDA attribution and do not treat US records as Yemen registration, availability, price, or distribution evidence.',
};

const RXNORM_LICENSE = {
  identifier: 'NLM-RXNORM-TERMS',
  name: 'NLM RxNorm Terms of Service',
  termsUrl: 'https://www.nlm.nih.gov/research/umls/rxnorm/docs/termsofservice.html',
  useType: 'PUBLIC_DOMAIN',
  commercialUse: 'ALLOWED',
  redistribution: 'ALLOWED',
  attributionRequired: true,
  shareAlike: false,
  notes:
    'NLM RxNorm is a US-oriented terminology subset. Attribution is requested. It is not a Yemen registration, local brand, availability, or price source.',
};

const DDINTER_LICENSE = {
  identifier: 'CC-BY-NC-SA-4.0',
  name: 'Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International',
  termsUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
  useType: 'NON_COMMERCIAL',
  commercialUse: 'PROHIBITED',
  redistribution: 'CONDITIONAL',
  attributionRequired: true,
  shareAlike: true,
  notes:
    'DDInter is non-commercial, attribution and share-alike required. Records are retained only in license-restricted staging for review. They are not promoted to DrugInteraction, Medication Safety, CDS, or a commercial catalog.',
};

const YEMEN_LICENSE = {
  identifier: 'YEMEN-MOH-UNKNOWN-REUSE',
  name: 'Yemen Ministry of Public Health source; reuse terms not stated in supplied file',
  termsUrl: null,
  useType: 'UNKNOWN',
  commercialUse: 'NEEDS_REVIEW',
  redistribution: 'NEEDS_REVIEW',
  attributionRequired: null,
  shareAlike: null,
  notes:
    'No explicit reuse licence was found in the supplied PDF. Keep the document and extracted page text internal for clinical review; do not redistribute or present as an approved national formulary until reuse and clinical review are confirmed.',
};

export const SOURCE_DEFINITIONS = {
  rxnorm: {
    key: 'rxnorm_cpsc_2026',
    name: 'RxNorm Current Prescribable Content',
    publisher: 'U.S. National Library of Medicine',
    kind: 'TERMINOLOGY',
    description: 'RxNorm concepts, names, ingredients, branded/generic drug products, dose forms and relationships.',
    homepageUrl: 'https://www.nlm.nih.gov/research/umls/rxnorm/',
    countryCode: 'US',
    verificationStatus: 'VERIFIED',
    version: 'CPSC 2026-12-07',
    releaseDate: new Date('2026-12-07T00:00:00.000Z'),
    sourceUrl: 'https://www.nlm.nih.gov/research/umls/rxnorm/',
    license: RXNORM_LICENSE,
  },
  drugsfda: {
    key: 'openfda_drugsfda',
    name: 'openFDA Drugs@FDA',
    publisher: 'U.S. Food and Drug Administration',
    kind: 'REGULATORY_DATABASE',
    description: 'FDA drug application, sponsor and product records used for scientific product identification.',
    homepageUrl: 'https://open.fda.gov/apis/drug/drugsfda/',
    countryCode: 'US',
    verificationStatus: 'VERIFIED',
    version: 'openFDA Drugs@FDA supplied snapshot 2026-12-17',
    releaseDate: null,
    sourceUrl: 'https://open.fda.gov/apis/drug/drugsfda/',
    license: OPENFDA_LICENSE,
  },
  ndc: {
    key: 'openfda_ndc',
    name: 'openFDA NDC Directory',
    publisher: 'U.S. Food and Drug Administration',
    kind: 'REGULATORY_DATABASE',
    description: 'US National Drug Code product identifiers, active ingredients, strengths, dosage forms, routes and packaging identity.',
    homepageUrl: 'https://open.fda.gov/apis/drug/ndc/',
    countryCode: 'US',
    verificationStatus: 'VERIFIED',
    version: 'openFDA NDC supplied snapshot 2026-12-17',
    releaseDate: null,
    sourceUrl: 'https://open.fda.gov/apis/drug/ndc/',
    license: OPENFDA_LICENSE,
  },
  labels: {
    key: 'openfda_drug_labels',
    name: 'openFDA Drug Labeling',
    publisher: 'U.S. Food and Drug Administration',
    kind: 'REGULATORY_DATABASE',
    description: 'US structured product labeling (SPL) with indications, dosing, contraindications, warnings, adverse reactions, interactions, pregnancy and pediatric information.',
    homepageUrl: 'https://open.fda.gov/apis/drug/label/',
    countryCode: 'US',
    verificationStatus: 'VERIFIED',
    version: 'openFDA drug-label supplied snapshot 2026-12-17 (14 partitions)',
    releaseDate: null,
    sourceUrl: 'https://open.fda.gov/apis/drug/label/',
    license: OPENFDA_LICENSE,
  },
  ddinter: {
    key: 'ddinter',
    name: 'DDInter drug-drug interaction dataset',
    publisher: 'DDInter',
    kind: 'RESEARCH_DATASET',
    description: 'Drug-drug interaction candidate records supplied as eight therapeutic-group CSV files.',
    homepageUrl: 'https://ddinter.scbdd.com/',
    countryCode: null,
    verificationStatus: 'RESTRICTED',
    version: 'DDInter supplied CSV snapshot 2026-12-17',
    releaseDate: null,
    sourceUrl: 'https://ddinter.scbdd.com/',
    license: DDINTER_LICENSE,
  },
  'who-atc': {
    key: 'who_atc_ddd_2026',
    name: 'WHO ATC/DDD 2026 new codes and alterations workbook',
    publisher: 'WHO Collaborating Centre for Drug Statistics Methodology',
    kind: 'TERMINOLOGY',
    description: 'ATC/DDD 2026 update workbook. It contains new codes and alterations, not a complete ATC hierarchy.',
    homepageUrl: 'https://atcddd.fhi.no/',
    countryCode: null,
    verificationStatus: 'RESTRICTED',
    version: '2026 update workbook',
    releaseDate: new Date('2026-01-01T00:00:00.000Z'),
    sourceUrl: 'https://atcddd.fhi.no/',
    license: WHOCC_LICENSE,
  },
  'who-atc-guidelines': {
    key: 'who_atc_ddd_guidelines_2026',
    name: 'WHO ATC/DDD classification and assignment guidelines 2026',
    publisher: 'WHO Collaborating Centre for Drug Statistics Methodology',
    kind: 'GUIDELINE',
    description: 'Guidance for ATC classification and DDD assignment, 2026 edition.',
    homepageUrl: 'https://atcddd.fhi.no/',
    countryCode: null,
    verificationStatus: 'RESTRICTED',
    version: '2026 edition',
    releaseDate: null,
    sourceUrl: 'https://atcddd.fhi.no/',
    license: WHOCC_LICENSE,
  },
  'yemen-neml-2019': {
    key: 'yemen_neml_2019',
    name: 'Yemen National Essential Medicines List 2019',
    publisher: 'Yemen Ministry of Public Health and Population',
    kind: 'NATIONAL_FORMULARY',
    description: 'Supplied Yemen national essential medicines list (2019).',
    homepageUrl: null,
    countryCode: 'YE',
    verificationStatus: 'NEEDS_REVIEW',
    version: '2019 supplied document',
    releaseDate: null,
    sourceUrl: null,
    license: YEMEN_LICENSE,
  },
  'yemen-guidelines-2024': {
    key: 'yemen_treatment_guidelines_2024',
    name: 'Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024',
    publisher: 'Yemen Ministry of Public Health and Population',
    kind: 'GUIDELINE',
    description: 'Yemen treatment guidelines and essential medicines list, 3rd edition 2024.',
    homepageUrl: null,
    countryCode: 'YE',
    verificationStatus: 'NEEDS_REVIEW',
    version: '3rd edition 2024',
    releaseDate: null,
    sourceUrl: null,
    license: YEMEN_LICENSE,
  },
  'yemen-neml-2023': {
    key: 'yemen_neml_2023',
    name: 'Yemen Essential Medicines List, 7th edition',
    publisher: 'Yemen Ministry of Public Health and Population',
    kind: 'NATIONAL_FORMULARY',
    description: 'Supplied Yemen essential medicines list. The filename says 2023 while the visible first page says 7th edition, 6-5 October 2022; the discrepancy is retained for review.',
    homepageUrl: null,
    countryCode: 'YE',
    verificationStatus: 'NEEDS_REVIEW',
    version: '7th edition (supplied 2023 filename; cover date 2022)',
    releaseDate: null,
    sourceUrl: null,
    license: YEMEN_LICENSE,
  },
  'yemen-policy': {
    key: 'yemen_medicine_policy_2024_2033',
    name: 'Yemeni National Medicine Policy 2024-2033',
    publisher: 'Yemen Ministry of Public Health and Population',
    kind: 'OTHER',
    description: 'Supplied Yemeni national medicine policy document.',
    homepageUrl: null,
    countryCode: 'YE',
    verificationStatus: 'NEEDS_REVIEW',
    version: '2024-2033 (from document title page)',
    releaseDate: null,
    sourceUrl: null,
    license: YEMEN_LICENSE,
  },
};

export const PDF_DEFINITIONS = [
  {
    sourceKey: 'who-atc-guidelines',
    fileKey: 'atcGuidelines',
    title: 'Guidelines for ATC classification and DDD assignment 2026',
    documentType: 'ATC_DDD_GUIDELINE',
    language: 'en',
    countryCode: null,
    guidelineCode: 'WHO_ATC_DDD_GUIDELINES_2026',
    guidelineTitle: 'Guidelines for ATC classification and DDD assignment 2026',
  },
  {
    sourceKey: 'yemen-neml-2019',
    fileKey: 'yemenNEML2019',
    title: 'National Essential Medicines List 2019 (Yemen)',
    documentType: 'ESSENTIAL_MEDICINES_LIST',
    language: 'ar,en',
    countryCode: 'YE',
  },
  {
    sourceKey: 'yemen-guidelines-2024',
    fileKey: 'yemenGuidelines2024',
    title: 'Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024',
    documentType: 'TREATMENT_GUIDELINE',
    language: 'ar,en',
    countryCode: 'YE',
    guidelineCode: 'YEMEN_TREATMENT_GUIDELINES_2024',
    guidelineTitle: 'Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024',
  },
  {
    sourceKey: 'yemen-neml-2023',
    fileKey: 'yemenNEML2023',
    title: 'List of Essential Medicines in Yemen, 7th edition',
    documentType: 'ESSENTIAL_MEDICINES_LIST',
    language: 'ar,en',
    countryCode: 'YE',
  },
  {
    sourceKey: 'yemen-policy',
    fileKey: 'yemenPolicy',
    title: 'Yemeni National Medicine Policy 2024-2033',
    documentType: 'NATIONAL_POLICY',
    language: 'ar',
    countryCode: 'YE',
  },
];

export const SOURCE_ORDER = [
  'rxnorm',
  'drugsfda',
  'ndc',
  'labels',
  'ddinter',
  'who-atc',
  'who-atc-guidelines',
  'yemen-neml-2019',
  'yemen-guidelines-2024',
  'yemen-neml-2023',
  'yemen-policy',
];

export const ALL_SOURCE_ALIASES = new Set([
  ...SOURCE_ORDER,
  'all',
  'pdfs',
  'yemen-docs',
]);
