# Clinical Import Report

Parsed, staged, inserted, updated, skipped, failed, and review-pending counts

_Generated: 2026-12-18T00:07:22.490Z_


## Batch results

| Source | Version | Status | Read | Created | Updated | Skipped | Failed | Completed |
|---|---|---|---|---:|---:|---:|---:|---:|---|
| RxNorm Current Prescribable Content | CPSC 2026-12-07 | COMPLETED_WITH_ERRORS | 120,127 | 120,127 | 0 | 0 | 0 | 2026-12-17T08:09:23.668Z |
| RxNorm Current Prescribable Content | CPSC 2026-12-07 | COMPLETED_WITH_ERRORS | 122,487 | 12,193 | 1,170 | 109,124 | 0 | 2026-12-17T08:35:53.538Z |
| openFDA Drugs@FDA | openFDA Drugs@FDA supplied snapshot 2026-12-17 | COMPLETED_WITH_ERRORS | 29,518 | 203,196 | 0 | 0 | 0 | 2026-12-17T09:08:17.488Z |
| RxNorm Current Prescribable Content | CPSC 2026-12-07 | COMPLETED | 9,595 | 9,595 | 0 | 0 | 0 | 2026-12-17T09:14:28.450Z |
| openFDA NDC Directory | openFDA NDC supplied snapshot 2026-12-17 | COMPLETED_WITH_ERRORS | 138,961 | 538,894 | 0 | 7,654 | 0 | 2026-12-17T23:01:03.255Z |
| openFDA Drug Labeling | openFDA drug-label supplied snapshot 2026-12-17 (14 partitions) | COMPLETED | 266,000 | 916 | 0 | 265,860 | 0 | 2026-12-17T23:32:41.995Z |
| DDInter drug-drug interaction dataset | DDInter supplied CSV snapshot 2026-12-17 | COMPLETED | 222,383 | 0 | 0 | 62,148 | 0 | 2026-12-17T23:36:08.563Z |
| WHO ATC/DDD 2026 new codes and alterations workbook | 2026 update workbook | COMPLETED | 502 | 502 | 0 | 0 | 0 | 2026-12-17T23:38:33.232Z |
| WHO ATC/DDD classification and assignment guidelines 2026 | 2026 edition | COMPLETED | 257 | 512 | 0 | 0 | 0 | 2026-12-17T23:39:57.194Z |
| Yemen National Essential Medicines List 2019 | 2019 supplied document | COMPLETED | 39 | 78 | 0 | 0 | 0 | 2026-12-17T23:40:20.635Z |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | 3rd edition 2024 | COMPLETED | 354 | 708 | 0 | 0 | 0 | 2026-12-17T23:41:06.821Z |
| Yemen Essential Medicines List, 7th edition | 7th edition (supplied 2023 filename; cover date 2022) | COMPLETED | 32 | 59 | 0 | 0 | 0 | 2026-12-17T23:41:32.323Z |
| Yemeni National Medicine Policy 2024-2033 | 2024-2033 (from document title page) | COMPLETED | 33 | 63 | 0 | 0 | 0 | 2026-12-17T23:42:05.603Z |

## Parsed counts recorded by batch summaries

These are source-level parsed counts recorded by the importer; they are separate from actual inserted rows and can include records intentionally not persisted.

| Batch | Source | Parsed counts |
|---|---|---|
| batch_5d208dff702d279727da23b7 | RxNorm Current Prescribable Content | RXNREL=2,600,682; RXNSAT=3,391,518; RXNCONSO=248,232; rxnormConsoRows=82,013 |
| batch_3eb0cd83595cca918fb25e44 | RxNorm Current Prescribable Content | RXNREL=2,600,682; RXNSAT=3,391,518; RXNCONSO=248,232; rxnormConsoRows=82,013 |
| batch_f51d1d500f1cfaf2fb14ea39 | openFDA Drugs@FDA | malformed=0; rawRecords=29,518; rawProducts=20,669 |
| batch_932da769b86403a47ba30076 | RxNorm Current Prescribable Content | relLines=2,600,682; consoLines=248,232; productConcepts=33,294; brandedProductConcepts=14,839; tradenameFallbackEdges=14,839; brandedProductsWithFallback=14,839 |
| batch_723e7b50fe4d33b27c26e3ca | openFDA NDC Directory | malformed=0; rawRecords=138,961; rawProducts=49,961 |
| batch_44071ffb8977222d90ce33a7 | openFDA Drug Labeling | partitions=14; rawRecords=266,000 |
| batch_c031c727d238ac631fb1adf1 | DDInter drug-drug interaction dataset | files=8; rawRows=222,383; uniquePairs=160,235; duplicateRows=62,148; malformedRows=0; oneSideMatchedPairs=32,942; sourceDrugNameConflicts=0; bothIngredientMatchedPairs=124,736; unresolvedBothIngredientsPairs=2,557 |
| batch_23bce1b724345fbdefcc6465 | WHO ATC/DDD 2026 new codes and alterations workbook | sheets=7; dataRows=251; updateSheetRows=155; sheet1NewAtcRows=96 |
| batch_33744c5612cac52565639845 | WHO ATC/DDD classification and assignment guidelines 2026 | pages=257; fileName=2026 Guidelines for ATC classification and DDD assignment.pdf; emptyPages=2; nonEmptyPages=255; extractionErrors=0; extractedCharacters=387,809 |
| batch_e5aeb153c3b42940ee08aaeb | Yemen National Essential Medicines List 2019 | pages=39; fileName=National Essential Medicines List 2019 (English).pdf; emptyPages=0; nonEmptyPages=39; extractionErrors=0; extractedCharacters=53,720 |
| batch_e0d4af4f906bc8a5ab77e956 | Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | pages=354; fileName=إرشادات العلاج في اليمن - الطبعة الثالثة - 2024 Yemen-Treatment-Guidlines-3rd-Ed-2024.pdf; emptyPages=0; nonEmptyPages=354; extractionErrors=0; extractedCharacters=638,803 |
| batch_51854180540aeacb58849331 | Yemen Essential Medicines List, 7th edition | pages=32; fileName=قائمة الأدوية الأساسية في اليمن من 7 إلى 12 فبراير 2023 List Of Essential Medicines In Yemen 7th 12 Feb 2023.pdf; emptyPages=5; nonEmptyPages=27; extractionErrors=0; extractedCharacters=52,130 |
| batch_808347d19259aab4d40914ed | Yemeni National Medicine Policy 2024-2033 | pages=33; fileName=السياسة الدوائية في اليمن.pdf; emptyPages=3; nonEmptyPages=30; extractionErrors=0; extractedCharacters=40,817 |

## Per-source provenance counts (live tables)

| Source | Documents | Source identifiers | Source records | Document sections | Staged rows | Batch status |
|---|---:|---:|---:|---:|---:|---|
| RxNorm Current Prescribable Content | 1 | 43,350 | 0 | 0 | 0 | COMPLETED_WITH_ERRORS, COMPLETED_WITH_ERRORS, COMPLETED |
| openFDA Drugs@FDA | 1 | 52,123 | 29,518 | 0 | 0 | COMPLETED_WITH_ERRORS |
| openFDA NDC Directory | 1 | 136,533 | 0 | 0 | 0 | COMPLETED_WITH_ERRORS |
| openFDA Drug Labeling | 14 | 0 | 140 | 776 | 0 | COMPLETED |
| DDInter drug-drug interaction dataset | 1 | 0 | 0 | 0 | 0 | COMPLETED |
| WHO ATC/DDD 2026 new codes and alterations workbook | 1 | 0 | 251 | 0 | 155 | COMPLETED |
| WHO ATC/DDD classification and assignment guidelines 2026 | 1 | 0 | 257 | 255 | 0 | COMPLETED |
| Yemen National Essential Medicines List 2019 | 1 | 0 | 39 | 39 | 0 | COMPLETED |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | 1 | 0 | 354 | 354 | 0 | COMPLETED |
| Yemen Essential Medicines List, 7th edition | 1 | 0 | 32 | 27 | 0 | COMPLETED |
| Yemeni National Medicine Policy 2024-2033 | 1 | 0 | 33 | 30 | 0 | COMPLETED |

## Metadata-indexed rows and bounded storage

- **Labels**: **14** partition documents; **266,000** label rows metadata-indexed in `ClinicalSourceDocument.metadata` (`labelIndex`); **13,226,467** metadata bytes; sampled `ClinicalSourceRecord` rows stored: **140**; sampled safety sections stored: **776**. Unsampled label text is not stored.
- **DDInter**: **160,235** unique candidate pairs preserved in license-restricted document metadata indexes (**124,736** matched, **35,499** unmatched); **968,183** metadata bytes; `ClinicalImportStagedRecord` rows written: **0**; promoted `DrugInteraction` rows: **0**.

## Review status distribution

### DrugProduct

- `IMPORTED`: 221,950

### ActiveIngredient

- `IMPORTED`: 11,088

### ClinicalSourceRecord

- `FDA_DRUG_APPLICATION` / `IMPORTED`: 29,518
- `OPENFDA_DRUG_LABEL` / `IMPORTED`: 140
- `PDF_PAGE` / `PENDING_REVIEW`: 715
- `WHO_ATC_WORKBOOK_ROW` / `IMPORTED`: 96
- `WHO_ATC_WORKBOOK_ROW` / `PENDING_REVIEW`: 155

## Staging records

| Entity type | Status | Count |
|---|---|---:|
| WHO_ATC_WORKBOOK_ROW | STAGED | 155 |

## Import errors and warnings

| Severity | Code | Count |
|---|---|---:|
| WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 4 |
| WARNING | FDA_PRODUCT_WITHOUT_ACTIVE_INGREDIENT | 1 |
| WARNING | NDC_PRODUCT_WITHOUT_ACTIVE_INGREDIENT | 1 |
| WARNING | RXNorm_PRODUCT_WITHOUT_INGREDIENT | 2 |

### Errors and warnings by source

| Source | Severity | Code | Count |
|---|---|---|---:|
| openFDA Drugs@FDA | WARNING | FDA_PRODUCT_WITHOUT_ACTIVE_INGREDIENT | 1 |
| openFDA NDC Directory | WARNING | NDC_PRODUCT_WITHOUT_ACTIVE_INGREDIENT | 1 |
| RxNorm Current Prescribable Content | WARNING | RXNorm_PRODUCT_WITHOUT_INGREDIENT | 2 |
| Yemeni National Medicine Policy 2024-2033 | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |
| Yemen National Essential Medicines List 2019 | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |
| Yemen Essential Medicines List, 7th edition | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |

## Interpretation

- `Read` and `Created`/`Updated`/`Skipped`/`Failed` are actual database write results from the import batch, not estimates. Parsed source totals are shown separately above.
- `Skipped` includes rows already present or deduplicated by deterministic IDs and unique constraints; skipped records are not promoted into canonical clinical knowledge.
- Staged rows are split by status (for example STAGED vs UNMATCHED) in the staging table; they are review queues, not approved clinical facts.
- Pending-review source records are counted separately by review status above and remain `PENDING_REVIEW`.
- `Failed` counts record-level failures recorded by the importers; batch status `COMPLETED_WITH_ERRORS` means the source was processed but requires review of the listed warnings/errors.
- `PENDING_REVIEW` rows are intentionally not approved and must not be used for clinical decisions until reviewed.
- DDInter candidates are retained in the license-restricted document metadata indexes (matched and unmatched); zero individual `ClinicalImportStagedRecord` rows are written for DDInter; `DrugInteraction` remains at **0**.
