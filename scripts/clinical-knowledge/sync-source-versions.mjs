/**
 * Backfill/sync `MedicalSourceVersion` latest-batch mirror fields from the
 * actual `ClinicalImportBatch` rows.
 *
 * Older imports recorded batches before the source-version mirror fields were
 * introduced (`lastImportBatchId`, `lastImportStatus`, `lastImportFinishedAt`,
 * and the batch-derived `status`). This additive maintenance command copies
 * the latest batch result onto each version so stale success can never be
 * shown. It is idempotent and does not modify batches, records, or review
 * state.
 *
 * Usage:
 *   node scripts/clinical-knowledge/sync-source-versions.mjs           (dry run)
 *   node scripts/clinical-knowledge/sync-source-versions.mjs --apply   (persist)
 */
import { PrismaClient } from '@prisma/client';
import { clinicalPrismaOptions } from './db-connection.mjs';

export function versionStatusForBatch(status) {
  return status === 'COMPLETED' || status === 'COMPLETED_WITH_ERRORS' ? 'IMPORTED' : 'AVAILABLE';
}

export async function syncSourceVersions(prisma, { apply = false, logger = console.log } = {}) {
  const versions = await prisma.medicalSourceVersion.findMany({
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      version: true,
      status: true,
      lastImportBatchId: true,
      lastImportStatus: true,
      lastImportFinishedAt: true,
      source: { select: { key: true, name: true } },
    },
  });

  const summary = {
    mode: apply ? 'apply' : 'dry-run',
    versions: versions.length,
    withBatches: 0,
    updated: 0,
    unchanged: 0,
    missingBatch: 0,
    items: [],
  };

  for (const version of versions) {
    const latestBatch = await prisma.clinicalImportBatch.findFirst({
      where: { sourceVersionId: version.id },
      orderBy: [{ queuedAt: 'desc' }, { id: 'desc' }],
      select: { id: true, status: true, completedAt: true, queuedAt: true },
    });
    if (!latestBatch) {
      summary.missingBatch += 1;
      continue;
    }
    summary.withBatches += 1;
    const nextStatus = versionStatusForBatch(latestBatch.status);
    const nextFinishedAt = latestBatch.completedAt ?? null;
    const changed = version.lastImportBatchId !== latestBatch.id
      || version.lastImportStatus !== latestBatch.status
      || (version.lastImportFinishedAt?.getTime() ?? null) !== (nextFinishedAt?.getTime() ?? null)
      || version.status !== nextStatus;
    const item = {
      sourceKey: version.source?.key ?? null,
      version: version.version,
      latestBatchId: latestBatch.id,
      latestBatchStatus: latestBatch.status,
      from: {
        status: version.status,
        lastImportBatchId: version.lastImportBatchId,
        lastImportStatus: version.lastImportStatus,
        lastImportFinishedAt: version.lastImportFinishedAt,
      },
      to: {
        status: nextStatus,
        lastImportBatchId: latestBatch.id,
        lastImportStatus: latestBatch.status,
        lastImportFinishedAt: nextFinishedAt,
      },
      changed,
    };
    summary.items.push(item);
    if (!changed) {
      summary.unchanged += 1;
      continue;
    }
    if (apply) {
      await prisma.medicalSourceVersion.update({
        where: { id: version.id },
        data: {
          status: nextStatus,
          lastImportBatchId: latestBatch.id,
          lastImportStatus: latestBatch.status,
          lastImportFinishedAt: nextFinishedAt,
        },
      });
      summary.updated += 1;
      logger(`synced ${item.sourceKey} (${item.version}) -> ${latestBatch.status} (${item.to.status})`);
    }
  }
  return summary;
}

async function main() {
  const apply = process.argv.includes('--apply');
  const prisma = new PrismaClient(clinicalPrismaOptions());
  try {
    const summary = await syncSourceVersions(prisma, { apply });
    console.log(JSON.stringify({ ...summary, items: undefined }, null, 2));
    if (!apply) console.log('Dry run only. Re-run with --apply to sync source version mirror fields.');
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('scripts/clinical-knowledge/sync-source-versions.mjs')) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.stack : error);
    process.exitCode = 1;
  });
}
