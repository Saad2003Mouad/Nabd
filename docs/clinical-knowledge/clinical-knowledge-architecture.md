# Clinical Knowledge Architecture

Scientific drug knowledge foundation, import pipeline, provenance, review workflow, calculation registry, and storage boundaries

_Generated: 2026-12-20T22:36:58.915Z_


## Purpose and scope

NABD's clinical drug knowledge base is a **scientific clinical knowledge** foundation. It is not a pharmacy inventory, pricing, market-availability, distribution, or commercial catalog system. The Yemen commercial-market scope was explicitly cancelled.

## Data model layers

1. **Source registry**: `MedicalSource`, `MedicalSourceVersion`, `MedicalSourceLicense` record publisher, version, checksum, verification status, and licensing (including explicit `operationalUseAllowed`).
2. **Source-native provenance**: `ClinicalSourceDocument`, `ClinicalSourceRecord`, and `ClinicalSourceDocumentSection` retain page/row/section text and locators independently from canonical entities, with processing status, OCR flags, RTL flags, priority, and extraction reasons.
3. **Canonical clinical entities**: `ActiveIngredient`, `ActiveIngredientSynonym`, `DrugBrand`, `DrugManufacturer`, `DrugDosageForm`, `DrugRoute`, `DrugProduct`, `DrugProductIngredient` (with distinct strength/concentration/dose/total quantity kinds, parsed value/unit, raw text and parse reason), `DrugProductRoute` (multiple routes), `DrugClassification`, `ClinicalGuideline`, `ClinicalGuidelineVersion`, `GuidelineRecommendation`.
4. **Cross-source identity**: `SourceRecordIdentifier` preserves source-native IDs; `ClinicalCrosswalkCandidate` records candidate source/target links with classification (Exact Match, Verified Alias Match, Ambiguous Match, Unmatched, Requires Review), confidence, reason, evidence source, and candidates. Ambiguous links are never auto-applied.
5. **Evidence and review**: `ClinicalEvidenceRecord`, `ClinicalEvidenceLink`, `DrugInteractionEvidence`, `DrugSafetyRuleEvidence`, `GuidelineRecommendationEvidence`, `CalculatorVersionEvidence`, `ClinicalInteractionRule`, `ClinicalReviewHistory` (SHA-256 hash-chained canonical audit trail), `KnowledgeReviewRequest`. Approval is human-only and gated.
6. **Import control**: `ClinicalImportBatch` (with latest-batch mirror fields on `MedicalSourceVersion`, retry/resume checkpoints, failure history), `ClinicalImportError`, and `ClinicalImportStagedRecord` provide resumable checkpoints, error inspection, and license-restricted staging.
7. **Calculators**: `ClinicalCalculator`, `ClinicalCalculatorVersion` (PENDING_REVIEW until human approval), `CalculatorInputDefinition`, `CalculatorOutputDefinition`, `CalculatorBand`, `CalculatorTestCase`, `CalculatorVersionEvidence`, `ClinicalCalculation` (persists `knowledgeVersionId`).
8. **Files**: `FileObject` with patient/organization/message links and bucket/key metadata; access controlled by NABD sessions.

## Import pipeline

- Source discovery and checksums in `scripts/clinical-knowledge/source-definitions.mjs`; connection hardening in `db-connection.mjs`.
- Streaming parsers for RRF, CSV, JSON, XLSX, and ZIP in `parsers.mjs` and `archive.mjs`.
- Shared deterministic IDs, unit/route normalization, multi-route resolution, strength parsing (decimal comma fix, distinct kinds, failure reasons), batches, checkpoints, retry/resume, and latest-batch version mirror in `pipeline.mjs`.
- Source-specific importers:
  - `import-rxnorm.mjs`
  - `import-drugsfda.mjs`
  - `import-ndc.mjs`
  - `import-labels.mjs` (resumable prioritized extraction, structured label sections with evidence reason, raw fallback)
  - `import-ddinter.mjs` (metadata-index only, no staging rows, never promotes to DrugInteraction)
  - `import-who-atc.mjs` (update-only workbook, `parentId = null`)
  - `import-pdfs.mjs` (page-level text, OCR flags, RTL/paragraph metadata, explicit facts/recommendations, bulk updates)
- CLI: `scripts/clinical-knowledge/cli.mjs` supports `--dry-run`, `--source`, `--all`, `--resume`, `--retry`, and `--report-only`.
- `scripts/clinical-knowledge/sync-source-versions.mjs --apply` backfills version mirror fields from actual latest batches.

## Review workflow and gates

- Entity types covered: `ActiveIngredient`, `DrugProduct`, `DrugBrand`, `DrugInteraction`, `DrugSafetyRule`, `ClinicalCalculatorVersion`, `GuidelineRecommendation`, `ClinicalEvidenceRecord`.
- Decisions: `SUBMITTED`, `APPROVED`, `REJECTED`, `EXPIRED` (plus requested changes/superseded).
- Reviewer must exist and be active; reasons are mandatory for approve/reject/expire; evidence approval requires a source version and an operationally allowed licence; other entity approval requires at least one `APPROVED` `SUPPORTS` evidence backed by a source version and allowed licence.
- Every decision writes a hash-chained `ClinicalReviewHistory` row (canonical JSON SHA-256, previous hash link) inside the same transaction and preserves evidence links.
- Platform review API: `/api/v1/admin/knowledge/review` (GET provenance/chain/pending queue; POST submit/approve/reject/expire), restricted to `SUPER_ADMIN`/`COMPLIANCE`, audited, no auto-approval.
- Core logic: `packages/core/src/clinical/knowledge-review.ts`.

## Medication Safety integration (approved-only)

- `packages/core/src/clinical/medication-safety-knowledge.ts` loads approved catalog/interaction/safety knowledge; `loadApprovedMedicationKnowledge(prisma)` is injected in patient medication-check, clinical intelligence, and doctor prescription routes; UI `medication-safety-check.tsx` displays reason/severity/source/review/approval and coverage warnings.
- Only approved rules with approved evidence backed by a source version and operationally allowed licence run; unapproved rules/candidates are excluded and counted.
- Insufficient coverage is always reported explicitly; absence of an alert is never presented as proof of safety; no auto-modification of prescriptions; AI is never an authority.
- Live approved rules available: interactions = **0**, safety rules = **0**.

## Calculator registry

- `scripts/clinical-knowledge/seed-calculators.ts` seeds the 22 existing calculators without changing formulas/results: 22 calculators, 22 versions (22 pending review, 0 approved), 23 evidence links (reference stubs), 44 test cases, all idempotent by spec hash.
- Calculation API resolves the matching `ClinicalCalculatorVersion` by code+version and persists `knowledgeVersionId` with patient context under existing access controls; calculators never create prescriptions.

## License boundaries

- DDInter is license-restricted metadata-index staging only and never promoted to `DrugInteraction`; no individual DDInter staging rows are written.
- WHO ATC/DDD is non-commercial/restricted; no inferred hierarchy.
- Yemen documents are `NEEDS_REVIEW` for reuse.
- openFDA/RxNorm attribution retained; US records are not Yemen evidence.
- All **11** licences currently have `operationalUseAllowed = false`.

## Supabase Storage verification status

- Provider configured: `disabled`; live API configured: لا; live round-trip verified: لا; overall ok: لا.
- Checks: passed **11**, failed **2**, skipped **12**.
- DB catalog checks: 10 passed; buckets verified private except `public-media` (raster-only image MIME); `storage.objects` RLS enabled = نعم; policies = 0; rollback-only `FileObject` write check = نعم.
- `FileObject` live rows: 0.
- Live API steps skipped: `buckets.apiList`، `object.upload`، `object.headInfo`، `object.download`، `object.signedUrlDownload`، `access.privateBucketPublicUrlDenied`، `access.publishableKeyDownloadDenied`، `access.publishableKeySignDenied`، `access.publishableKeyUploadDenied`، `access.allowlistRejectsUnknownBucket`، `access.keyRejectsTraversal`، `object.delete`.
- Blocking reason: NABD_STORAGE_PROVIDER is "disabled" (provider disabled); server-only key is not active.. Operator must enable `NABD_STORAGE_PROVIDER=supabase` and provide a server-only `NABD_SUPABASE_SECRET_KEY`; no key was fabricated or exposed.
- Verification artifact: `docs/clinical-knowledge/supabase-storage-verification.json`; command: `npm run clinical:storage:verify`.
- Storage authorization relies on NABD session/patient/organization membership checks (never `auth.uid()`), validates MIME/size/content/magic bytes/path traversal, keeps service-role key server-only, and tests use a synthetic 70-byte probe without patient data.

## Live database snapshot

- Database size: **420 MB** (440,112,819 bytes); headroom to 500 MB quota: **80.3 MB**.
- Sources: 11; versions: 11; licences: 11.
- Source documents: 24; source records: 30,624; sections: 1,481 (2.57 MB text).
- Active ingredients: 11,088; synonyms: 8,487; brands: 46,439; products: 221,950; product-ingredient links: 324,240; route links: 0.
- ATC classifications: 96; guidelines: 2; guideline versions: 2; recommendations: 529.
- Evidence records: 23 (linked to source: 0); evidence links: 0; review history: 0.
- Drug interactions: 0; safety rules: 0; staged records: 155.

## Operational guarantees

- Imports are repeatable and resumable through deterministic IDs and checkpoints; latest batch drives source status.
- No destructive database reset, no second database, no seed cleanup, and no archive upload to GitHub.
- Clinical use requires explicit human review and approval with evidence and licence gates.
