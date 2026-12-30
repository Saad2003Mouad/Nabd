import { Prisma, prisma } from '@nabd/db';
import { licenseAllowsOperationalUse, licenseRestrictionText } from './knowledge-review';

export type ReferenceDocumentSummary = {
  id: string;
  title: string;
  documentType: string;
  language: string | null;
  countryCode: string | null;
  sourceKey: string;
  sourceName: string;
  publisher: string | null;
  sourceVersion: string | null;
  licenseIdentifier: string | null;
  licenseUseType: string;
  commercialUse: string;
  operationalUseAllowed: boolean;
  restrictionReason: string;
  storageProvider: string | null;
  objectStorageKey: string | null;
  sourceUrl: string | null;
  recordCount: number;
  ocrPendingCount: number;
};

export type ReferenceSearchHit = {
  sectionId: string;
  sectionCode: string;
  sectionTitle: string | null;
  snippet: string;
  pageNumber: number | null;
  paragraphIndex: number | null;
  sourceLocator: string | null;
  language: string | null;
  rtl: boolean;
  isRawFallback: boolean;
  documentId: string;
  documentTitle: string;
  documentType: string;
  sourceName: string;
  sourceVersion: string | null;
  sourceUrl: string | null;
  licenseIdentifier: string | null;
  rank: number;
};

export type ReferenceSearchResponse = {
  query: string;
  hits: ReferenceSearchHit[];
  operationalDocumentCount: number;
  blockedDocumentCount: number;
  ocrPendingCount: number;
  notice: string;
};

/**
 * Resolve the effective license on a ClinicalSourceDocument, preferring document
 * license then source version license.
 */
function effectiveLicense(doc: any) {
  return doc?.license ?? doc?.sourceVersion?.license ?? null;
}

/**
 * List reference documents separated into operationally searchable vs
 * license-blocked metadata so clinicians and compliance see both availability
 * and exact licence restrictions.
 */
export async function listReferenceDocuments(db: any = prisma): Promise<{
  operational: ReferenceDocumentSummary[];
  blocked: ReferenceDocumentSummary[];
}> {
  if (!db?.clinicalSourceDocument?.findMany) {
    return { operational: [], blocked: [] };
  }
  const docs = await db.clinicalSourceDocument.findMany({
    orderBy: [{ createdAt: 'desc' }],
    select: {
      id: true,
      title: true,
      documentType: true,
      language: true,
      countryCode: true,
      storageProvider: true,
      objectStorageKey: true,
      sourceUrl: true,
      source: { select: { key: true, name: true, publisher: true } },
      sourceVersion: { select: { version: true, license: { select: { identifier: true, useType: true, commercialUse: true, redistribution: true, operationalUseAllowed: true, restrictionReason: true } } } },
      license: { select: { identifier: true, useType: true, commercialUse: true, redistribution: true, operationalUseAllowed: true, restrictionReason: true } },
    },
  });

  const statsRows = typeof db.$queryRaw === 'function'
    ? ((await db.$queryRaw(Prisma.sql`
        SELECT
          "sourceDocumentId",
          COUNT(*)::int AS "recordCount",
          COUNT(*) FILTER (WHERE "ocrNeeded" = true)::int AS "ocrPendingCount"
        FROM "ClinicalSourceRecord"
        GROUP BY "sourceDocumentId"
      `).catch(() => [])) as Array<{ sourceDocumentId: string; recordCount: number; ocrPendingCount: number }>)
    : [];

  const statsByDoc = new Map<string, { recordCount: number; ocrPendingCount: number }>();
  for (const row of statsRows ?? []) {
    statsByDoc.set(String(row.sourceDocumentId), {
      recordCount: Number(row.recordCount ?? 0),
      ocrPendingCount: Number(row.ocrPendingCount ?? 0),
    });
  }

  const operational: ReferenceDocumentSummary[] = [];
  const blocked: ReferenceDocumentSummary[] = [];
  for (const doc of docs ?? []) {
    const license = effectiveLicense(doc);
    const allowed = licenseAllowsOperationalUse(license);
    const stats = statsByDoc.get(doc.id);
    const summary: ReferenceDocumentSummary = {
      id: doc.id,
      title: doc.title,
      documentType: doc.documentType,
      language: doc.language ?? null,
      countryCode: doc.countryCode ?? null,
      sourceKey: doc.source?.key ?? 'unknown',
      sourceName: doc.source?.name ?? 'Unknown source',
      publisher: doc.source?.publisher ?? null,
      sourceVersion: doc.sourceVersion?.version ?? null,
      licenseIdentifier: license?.identifier ?? null,
      licenseUseType: license?.useType ?? 'UNKNOWN',
      commercialUse: license?.commercialUse ?? 'UNKNOWN',
      operationalUseAllowed: allowed,
      restrictionReason: licenseRestrictionText(license),
      storageProvider: doc.storageProvider ?? null,
      objectStorageKey: doc.objectStorageKey ?? null,
      sourceUrl: doc.sourceUrl ?? null,
      recordCount: stats?.recordCount ?? Number(doc._count?.records ?? 0),
      ocrPendingCount: stats?.ocrPendingCount ?? 0,
    };
    if (allowed) operational.push(summary);
    else blocked.push(summary);
  }
  return { operational, blocked };
}

/**
 * Full-text search across ClinicalSourceDocumentSection, strictly enforcing
 * operationalUseAllowed AND license term checks BEFORE returning content
 * snippets for Doctor AI RAG or clinical lookup.
 */
export async function searchApprovedReferenceSections(
  db: any = prisma,
  query: string,
  options: { limit?: number; documentId?: string | null } = {},
): Promise<ReferenceSearchResponse> {
  const cleanQuery = String(query ?? '').trim().slice(0, 200);
  const limit = Math.min(Math.max(options.limit ?? 10, 1), 30);
  const { operational, blocked } = await listReferenceDocuments(db);
  const ocrPendingCount = [...operational, ...blocked].reduce((sum, item) => sum + item.ocrPendingCount, 0);

  if (!cleanQuery || cleanQuery.length < 2) {
    return {
      query: cleanQuery,
      hits: [],
      operationalDocumentCount: operational.length,
      blockedDocumentCount: blocked.length,
      ocrPendingCount,
      notice:
        operational.length === 0
          ? 'All cataloged medical reference sources currently have operationalUseAllowed=false pending licence verification.'
          : 'Enter at least 2 characters to search approved medical reference sections.',
    };
  }

  const allowedIds = operational
    .filter((doc) => !options.documentId || doc.id === options.documentId)
    .map((doc) => doc.id);

  if (!allowedIds.length) {
    return {
      query: cleanQuery,
      hits: [],
      operationalDocumentCount: operational.length,
      blockedDocumentCount: blocked.length,
      ocrPendingCount,
      notice:
        blocked.length > 0
          ? `Search blocked for ${blocked.length} document(s): operational use is disallowed by current licence metadata.`
          : 'No approved operational reference documents available.',
    };
  }

  if (typeof db?.$queryRaw !== 'function') {
    return {
      query: cleanQuery,
      hits: [],
      operationalDocumentCount: operational.length,
      blockedDocumentCount: blocked.length,
      ocrPendingCount,
      notice: 'Reference search requires database raw query support.',
    };
  }

  // Filter strictly to operational doc IDs; use websearch_to_tsquery('simple')
  // paired with the GIN FTS index added in migration 20261230000000.
  const runFts = async (ftsQuery: string) =>
    (await db.$queryRaw(Prisma.sql`
      SELECT
        s."id" AS "sectionId",
        s."sectionCode" AS "sectionCode",
        s."sectionTitle" AS "sectionTitle",
        LEFT(s."content", 900) AS "snippet",
        s."pageNumber" AS "pageNumber",
        s."paragraphIndex" AS "paragraphIndex",
        s."sourceLocator" AS "sourceLocator",
        s."language" AS "language",
        s."rtl" AS "rtl",
        s."isRawFallback" AS "isRawFallback",
        d."id" AS "documentId",
        d."title" AS "documentTitle",
        d."documentType" AS "documentType",
        src."name" AS "sourceName",
        sv."version" AS "sourceVersion",
        d."sourceUrl" AS "sourceUrl",
        COALESCE(dl."identifier", svl."identifier") AS "licenseIdentifier",
        ts_rank(
          to_tsvector('simple', coalesce(s."sectionTitle", '') || ' ' || coalesce(s."content", '')),
          websearch_to_tsquery('simple', ${ftsQuery})
        ) AS "rank"
      FROM "ClinicalSourceDocumentSection" s
      JOIN "ClinicalSourceRecord" r ON r."id" = s."sourceRecordId"
      JOIN "ClinicalSourceDocument" d ON d."id" = r."sourceDocumentId"
      JOIN "MedicalSource" src ON src."id" = d."sourceId"
      LEFT JOIN "MedicalSourceVersion" sv ON sv."id" = d."sourceVersionId"
      LEFT JOIN "MedicalSourceLicense" dl ON dl."id" = d."licenseId"
      LEFT JOIN "MedicalSourceLicense" svl ON svl."id" = sv."licenseId"
      WHERE d."id" IN (${Prisma.join(allowedIds)})
        AND to_tsvector('simple', coalesce(s."sectionTitle", '') || ' ' || coalesce(s."content", ''))
            @@ websearch_to_tsquery('simple', ${ftsQuery})
      ORDER BY "rank" DESC, s."pageNumber" ASC NULLS LAST, s."sectionOrder" ASC
      LIMIT ${limit}
    `)) as Array<Record<string, unknown>>;

  let rows = await runFts(cleanQuery);
  if ((!rows || rows.length === 0) && !/\bOR\b|"|^-|\s-/.test(cleanQuery)) {
    const tokens = cleanQuery.split(/\s+/).filter((token) => token.length >= 2);
    if (tokens.length > 1) {
      rows = await runFts(tokens.join(' OR '));
    }
  }

  const hits: ReferenceSearchHit[] = (rows ?? []).map((row) => ({
    sectionId: String(row.sectionId),
    sectionCode: String(row.sectionCode),
    sectionTitle: row.sectionTitle ? String(row.sectionTitle) : null,
    snippet: String(row.snippet ?? ''),
    pageNumber: typeof row.pageNumber === 'number' ? row.pageNumber : null,
    paragraphIndex: typeof row.paragraphIndex === 'number' ? row.paragraphIndex : null,
    sourceLocator: row.sourceLocator ? String(row.sourceLocator) : null,
    language: row.language ? String(row.language) : null,
    rtl: Boolean(row.rtl),
    isRawFallback: Boolean(row.isRawFallback),
    documentId: String(row.documentId),
    documentTitle: String(row.documentTitle),
    documentType: String(row.documentType),
    sourceName: String(row.sourceName),
    sourceVersion: row.sourceVersion ? String(row.sourceVersion) : null,
    sourceUrl: row.sourceUrl ? String(row.sourceUrl) : null,
    licenseIdentifier: row.licenseIdentifier ? String(row.licenseIdentifier) : null,
    rank: Number(row.rank ?? 0),
  }));

  return {
    query: cleanQuery,
    hits,
    operationalDocumentCount: operational.length,
    blockedDocumentCount: blocked.length,
    ocrPendingCount,
    notice: hits.length
      ? `${hits.length} citation(s) from verified operational documents.`
      : 'No matching sections in operationally approved documents.',
  };
}
