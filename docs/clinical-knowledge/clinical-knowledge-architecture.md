# Clinical Knowledge Architecture

Scientific drug knowledge foundation, import pipeline, provenance, and review boundaries

_Generated: 2026-12-18T00:07:22.496Z_


## Purpose and scope

NABD's clinical drug knowledge base is a **scientific clinical knowledge** foundation. It is not a pharmacy inventory, pricing, market-availability, distribution, or commercial catalog system. The Yemen commercial-market scope was explicitly cancelled.

## Data model layers

1. **Source registry**: `MedicalSource`, `MedicalSourceVersion`, `MedicalSourceLicense` record publisher, version, checksum, verification status, and licensing.
2. **Source-native provenance**: `ClinicalSourceDocument`, `ClinicalSourceRecord`, and `ClinicalSourceDocumentSection` retain page/row/section text and locators independently from canonical entities.
3. **Canonical clinical entities**: `ActiveIngredient`, `ActiveIngredientSynonym`, `DrugBrand`, `DrugManufacturer`, `DrugDosageForm`, `DrugRoute`, `DrugProduct`, `DrugProductIngredient`, `DrugClassification`, `ClinicalGuideline`, `ClinicalGuidelineVersion`.
4. **Import control**: `ClinicalImportBatch`, `ClinicalImportError`, and `ClinicalImportStagedRecord` provide resumable checkpoints, error inspection, and license-restricted staging.
5. **Review boundary**: imported knowledge remains `IMPORTED` or `PENDING_REVIEW`; no automatic `APPROVED` promotion.

## Import pipeline

- Source discovery and checksums in `scripts/clinical-knowledge/source-definitions.mjs`.
- Streaming parsers for RRF, CSV, JSON, XLSX, and ZIP in `parsers.mjs` and `archive.mjs`.
- Shared deterministic IDs, unit/route normalization, strength parsing, batches, checkpoints, and errors in `pipeline.mjs`.
- Source-specific importers:
  - `import-rxnorm.mjs`
  - `import-drugsfda.mjs`
  - `import-ndc.mjs`
  - `import-labels.mjs`
  - `import-ddinter.mjs`
  - `import-who-atc.mjs`
  - `import-pdfs.mjs`
- CLI: `scripts/clinical-knowledge/cli.mjs` supports `--dry-run`, `--source`, `--all`, `--resume`, `--retry`, and `--report-only`.

## License boundaries

- DDInter is license-restricted metadata-index staging only and never promoted to `DrugInteraction`; no individual DDInter staging rows are written, preserving headroom.
- WHO ATC/DDD is non-commercial/restricted; no inferred hierarchy.
- Yemen documents are `NEEDS_REVIEW` for reuse.
- openFDA/RxNorm attribution retained; US records are not Yemen evidence.

## Live database snapshot

- Database size: **414 MB** (434,222,771 bytes); headroom to 500 MB quota: **85.9 MB** (required buffer ≥70 MB; effective ceiling ~430 MB).
- Sources: 11; versions: 11; licenses: 11.
- Source documents: 24; source records: 30,624; sections: 1,481 (2.57 MB text).
- Active ingredients: 11,088; synonyms: 8,487; brands: 46,439; products: 221,950; product-ingredient links: 324,240.
- ATC classifications: 96; guidelines: 2; guideline versions: 2.
- Drug interactions: 0; safety rules: 0; staged records: 155.

## Operational guarantees

- Imports are repeatable and resumable through deterministic IDs and checkpoints.
- No destructive database reset, no second database, and no seed/cleanup were used.
- Large source archives remain outside GitHub; only code, reports, and metadata are committed.
- Clinical use requires explicit human review and approval.
