import { stat } from 'node:fs/promises';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { importRxNorm } from './import-rxnorm.mjs';
import { importDrugsFda } from './import-drugsfda.mjs';
import { importNdc } from './import-ndc.mjs';
import { importLabels } from './import-labels.mjs';
import { importDdinter } from './import-ddinter.mjs';
import { importWhoAtc } from './import-who-atc.mjs';
import { importPdfSource } from './import-pdfs.mjs';
import { generateReports } from './report.mjs';
import { clinicalPrismaOptions } from './db-connection.mjs';
import {
  PDF_DEFINITIONS,
  SOURCE_DEFINITIONS,
  SOURCE_ORDER,
  discoverSourceFiles,
} from './source-definitions.mjs';

const SOURCE_IMPORTERS = {
  rxnorm: importRxNorm,
  drugsfda: importDrugsFda,
  ndc: importNdc,
  labels: importLabels,
  ddinter: importDdinter,
  'who-atc': importWhoAtc,
};

const USAGE = `
NABD clinical knowledge importer CLI

Usage:
  node scripts/clinical-knowledge/cli.mjs import --dry-run [--source <source>|--all]
  node scripts/clinical-knowledge/cli.mjs import --source <source[,source...]> [--resume|--retry]
  node scripts/clinical-knowledge/cli.mjs import --all [--resume|--retry]
  node scripts/clinical-knowledge/cli.mjs import --report-only
  node scripts/clinical-knowledge/cli.mjs report

Options:
  --source <key>   Import selected source(s). Aliases: pdfs, yemen-docs, all
  --all            Import every source in dependency order
  --dry-run        Validate source selection and list files without writing to the database
  --resume         Resume an existing incomplete import batch
  --retry          Retry an existing failed/incomplete import batch
  --report-only    Generate reports from the current database without importing

Available sources:
  ${SOURCE_ORDER.join(', ')}
`;

export function parseCliArgs(argv) {
  const args = [...argv];
  let command = 'import';
  if (args[0] && !args[0].startsWith('--')) {
    command = args.shift();
  }
  const options = {
    command,
    sourceArgs: [],
    all: false,
    dryRun: false,
    reportOnly: false,
    resume: false,
    retry: false,
    help: false,
  };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--all') options.all = true;
    else if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--report-only') options.reportOnly = true;
    else if (arg === '--resume') options.resume = true;
    else if (arg === '--retry') options.retry = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--source') {
      const value = args[index + 1];
      if (!value || value.startsWith('--')) throw new Error('--source requires a source key');
      options.sourceArgs.push(...value.split(',').map((item) => item.trim()).filter(Boolean));
      index += 1;
    } else if (arg.startsWith('--source=')) {
      options.sourceArgs.push(...arg.slice('--source='.length).split(',').map((item) => item.trim()).filter(Boolean));
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (options.resume && options.retry) throw new Error('Use either --resume or --retry, not both.');
  return options;
}

export function expandSourceSelection(options, { includeAll = true } = {}) {
  const selected = new Set();
  if (includeAll && options.all) {
    for (const key of SOURCE_ORDER) selected.add(key);
  }
  for (const raw of options.sourceArgs ?? []) {
    const key = raw.toLowerCase();
    if (key === 'all') {
      for (const sourceKey of SOURCE_ORDER) selected.add(sourceKey);
    } else if (key === 'pdfs') {
      for (const definition of PDF_DEFINITIONS) selected.add(definition.sourceKey);
    } else if (key === 'yemen-docs') {
      for (const definition of PDF_DEFINITIONS) {
        if (!definition.sourceKey.startsWith('who-')) selected.add(definition.sourceKey);
      }
    } else if (SOURCE_ORDER.includes(key)) {
      selected.add(key);
    } else {
      throw new Error(`Unknown source "${raw}". Available sources: ${SOURCE_ORDER.join(', ')}, pdfs, yemen-docs, all`);
    }
  }
  return SOURCE_ORDER.filter((key) => selected.has(key));
}

function sourceFilesFor(key, files) {
  switch (key) {
    case 'rxnorm': return [files.rxnorm];
    case 'drugsfda': return [files.drugsfda];
    case 'ndc': return [files.ndc];
    case 'labels': return files.labels;
    case 'ddinter': return files.ddinter;
    case 'who-atc': return [files.atcWorkbook];
    default: {
      const pdfDefinition = PDF_DEFINITIONS.find((item) => item.sourceKey === key);
      if (!pdfDefinition) throw new Error(`No file mapping for source ${key}`);
      return [files[pdfDefinition.fileKey]];
    }
  }
}

export async function buildDryRunPlan(selectedSources) {
  const files = await discoverSourceFiles();
  const sources = [];
  for (const key of selectedSources) {
    const definition = SOURCE_DEFINITIONS[key];
    const sourceFiles = sourceFilesFor(key, files);
    const fileEntries = [];
    for (const file of sourceFiles) {
      const info = await stat(file);
      fileEntries.push({ fileName: path.basename(file), sizeBytes: info.size });
    }
    sources.push({
      sourceKey: key,
      sourceName: definition.name,
      version: definition.version,
      license: {
        identifier: definition.license.identifier,
        useType: definition.license.useType,
        commercialUse: definition.license.commercialUse,
        redistribution: definition.license.redistribution,
        shareAlike: definition.license.shareAlike ?? false,
      },
      files: fileEntries,
    });
  }
  return {
    mode: 'dry-run',
    databaseWrites: false,
    generatedAt: new Date().toISOString(),
    selectedSources,
    sources,
    notes: [
      'Dry run only; no database connection or writes were performed by the importer.',
      'Clinical tables remain unapproved until a qualified reviewer explicitly approves them.',
      'DDInter and WHO ATC/DDD records remain license-restricted; DDInter is staging-only and is never promoted to DrugInteraction.',
    ],
  };
}

async function runImport(prisma, sourceKey, { resume, retry, logger }) {
  if (SOURCE_IMPORTERS[sourceKey]) {
    return SOURCE_IMPORTERS[sourceKey](prisma, { resume, retry, logger });
  }
  if (PDF_DEFINITIONS.some((item) => item.sourceKey === sourceKey)) {
    return importPdfSource(prisma, sourceKey, { resume, retry, logger });
  }
  throw new Error(`No importer registered for source ${sourceKey}`);
}

function reportResult(sourceKey, result) {
  if (!result) return { sourceKey, status: 'NO_RESULT' };
  const batch = result.batch;
  return {
    sourceKey,
    batchId: batch?.id ?? null,
    status: batch?.status ?? null,
    skippedBecauseCompleted: Boolean(result.skipped),
    recordsRead: batch?.recordsRead ?? null,
    recordsCreated: batch?.recordsCreated ?? null,
    recordsUpdated: batch?.recordsUpdated ?? null,
    recordsSkipped: batch?.recordsSkipped ?? null,
    recordsFailed: batch?.recordsFailed ?? null,
  };
}

export async function runCli(argv = process.argv.slice(2), { logger = console.log, prisma: injectedPrisma } = {}) {
  const options = parseCliArgs(argv);
  if (options.help) {
    logger(USAGE.trim());
    return { help: true };
  }
  if (options.command === 'report') {
    const prisma = injectedPrisma ?? new PrismaClient(clinicalPrismaOptions());
    const ownsPrisma = !injectedPrisma;
    try {
      const result = await generateReports(prisma, { logger });
      return { mode: 'report', ...result };
    } finally {
      if (ownsPrisma) await prisma.$disconnect();
    }
  }
  if (options.command !== 'import') throw new Error(`Unknown command "${options.command}"\n${USAGE}`);

  if (options.reportOnly) {
    const prisma = injectedPrisma ?? new PrismaClient(clinicalPrismaOptions());
    const ownsPrisma = !injectedPrisma;
    try {
      const result = await generateReports(prisma, { logger });
      return { mode: 'report-only', ...result };
    } finally {
      if (ownsPrisma) await prisma.$disconnect();
    }
  }

  const hasSelection = options.all || options.sourceArgs.length > 0;
  if (!hasSelection) throw new Error(`Specify --all or --source <key> (or --dry-run with a selection).\n${USAGE}`);
  const selectedSources = expandSourceSelection(options);

  if (options.dryRun) {
    const plan = await buildDryRunPlan(selectedSources);
    logger(JSON.stringify(plan, null, 2));
    return plan;
  }

  const prisma = injectedPrisma ?? new PrismaClient(clinicalPrismaOptions());
  const ownsPrisma = !injectedPrisma;
  const results = [];
  try {
    for (const sourceKey of selectedSources) {
      logger(`\n=== Importing source: ${sourceKey} ===`);
      const result = await runImport(prisma, sourceKey, {
        resume: options.resume,
        retry: options.retry,
        logger,
      });
      results.push(reportResult(sourceKey, result));
    }
    logger('\nImport run summary:');
    logger(JSON.stringify({ mode: 'import', selectedSources, results }, null, 2));
    return { mode: 'import', selectedSources, results };
  } finally {
    if (ownsPrisma) await prisma.$disconnect();
  }
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll('\\', '/')}` || process.argv[1]?.endsWith('cli.mjs')) {
  runCli().catch((error) => {
    console.error(error instanceof Error ? error.stack : error);
    process.exitCode = 1;
  });
}
