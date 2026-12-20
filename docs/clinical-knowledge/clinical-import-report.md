# Clinical Import Report

Parsed, staged, inserted, updated, skipped, failed, and review-pending counts

_Generated: 2026-12-20T22:36:58.888Z_


## Latest batch per source (source of truth)

| Source | Version | Batch | Latest batch status | Read | Created | Updated | Skipped | Failed | Errors / Warnings | Finished | Version mirror status |
|---|---|---|---|---|---:|---:|---:|---:|---:|---|---|
| RxNorm Current Prescribable Content | CPSC 2026-12-07 | batch_932da769b86403a47ba30076 | مكتمل | 9,595 | 9,595 | 0 | 0 | 0 | 0 / 0 | 2026-12-17T09:14:28.450Z | COMPLETED |
| openFDA Drugs@FDA | openFDA Drugs@FDA supplied snapshot 2026-12-17 | batch_f51d1d500f1cfaf2fb14ea39 | مكتمل مع تحذيرات/أخطاء | 29,518 | 203,196 | 0 | 0 | 0 | 0 / 1 | 2026-12-17T09:08:17.488Z | COMPLETED_WITH_ERRORS |
| openFDA NDC Directory | openFDA NDC supplied snapshot 2026-12-17 | batch_723e7b50fe4d33b27c26e3ca | مكتمل مع تحذيرات/أخطاء | 138,961 | 538,894 | 0 | 7,654 | 0 | 0 / 1 | 2026-12-17T23:01:03.255Z | COMPLETED_WITH_ERRORS |
| openFDA Drug Labeling | openFDA drug-label supplied snapshot 2026-12-17 (14 partitions) | batch_44071ffb8977222d90ce33a7 | مكتمل | 266,000 | 916 | 0 | 265,860 | 0 | 0 / 0 | 2026-12-17T23:32:41.995Z | COMPLETED |
| DDInter drug-drug interaction dataset | DDInter supplied CSV snapshot 2026-12-17 | batch_c031c727d238ac631fb1adf1 | مكتمل | 222,383 | 0 | 0 | 62,148 | 0 | 0 / 0 | 2026-12-17T23:36:08.563Z | COMPLETED |
| WHO ATC/DDD 2026 new codes and alterations workbook | 2026 update workbook | batch_23bce1b724345fbdefcc6465 | مكتمل | 502 | 502 | 0 | 0 | 0 | 0 / 0 | 2026-12-17T23:38:33.232Z | COMPLETED |
| WHO ATC/DDD classification and assignment guidelines 2026 | 2026 edition | batch_33744c5612cac52565639845 | مكتمل | 257 | 0 | 512 | 0 | 0 | 0 / 1 | 2026-12-20T22:08:39.026Z | COMPLETED |
| Yemen National Essential Medicines List 2019 | 2019 supplied document | batch_e5aeb153c3b42940ee08aaeb | مكتمل | 39 | 0 | 78 | 0 | 0 | 0 / 1 | 2026-12-20T22:09:07.188Z | COMPLETED |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | 3rd edition 2024 | batch_e0d4af4f906bc8a5ab77e956 | مكتمل | 354 | 0 | 708 | 0 | 0 | 0 / 1 | 2026-12-20T22:12:44.737Z | COMPLETED |
| Yemen Essential Medicines List, 7th edition | 7th edition (supplied 2023 filename; cover date 2022) | batch_51854180540aeacb58849331 | مكتمل | 32 | 0 | 59 | 0 | 0 | 0 / 2 | 2026-12-20T22:13:14.865Z | COMPLETED |
| Yemeni National Medicine Policy 2024-2033 | 2024-2033 (from document title page) | batch_808347d19259aab4d40914ed | مكتمل | 33 | 0 | 63 | 0 | 0 | 0 / 2 | 2026-12-20T22:13:34.251Z | COMPLETED |

- Sources whose latest batch is completed/completed-with-errors: **11 / 11**.
- Sources latest batch `COMPLETED_WITH_ERRORS`: **2** (openFDA Drugs@FDA؛ openFDA NDC Directory).
- Sources latest batch not completed: **0** (لا يوجد).
- `COMPLETED_WITH_ERRORS` batches are reprocessable with `--retry` (resets checkpoints and counters, keeps the idempotency key and archives prior failure in `failureHistory`); `--resume` continues from checkpoints.

## All batch history

| Source | Version | Status | Read | Created | Updated | Skipped | Failed | Errors / Warnings | Completed |
|---|---|---|---|---:|---:|---:|---:|---:|---|---|
| RxNorm Current Prescribable Content | CPSC 2026-12-07 | مكتمل مع تحذيرات/أخطاء | 120,127 | 120,127 | 0 | 0 | 0 | 0 / 1 | 2026-12-17T08:09:23.668Z |
| RxNorm Current Prescribable Content | CPSC 2026-12-07 | مكتمل مع تحذيرات/أخطاء | 122,487 | 12,193 | 1,170 | 109,124 | 0 | 0 / 1 | 2026-12-17T08:35:53.538Z |
| openFDA Drugs@FDA | openFDA Drugs@FDA supplied snapshot 2026-12-17 | مكتمل مع تحذيرات/أخطاء | 29,518 | 203,196 | 0 | 0 | 0 | 0 / 1 | 2026-12-17T09:08:17.488Z |
| RxNorm Current Prescribable Content | CPSC 2026-12-07 | مكتمل | 9,595 | 9,595 | 0 | 0 | 0 | 0 / 0 | 2026-12-17T09:14:28.450Z |
| openFDA NDC Directory | openFDA NDC supplied snapshot 2026-12-17 | مكتمل مع تحذيرات/أخطاء | 138,961 | 538,894 | 0 | 7,654 | 0 | 0 / 1 | 2026-12-17T23:01:03.255Z |
| openFDA Drug Labeling | openFDA drug-label supplied snapshot 2026-12-17 (14 partitions) | مكتمل | 266,000 | 916 | 0 | 265,860 | 0 | 0 / 0 | 2026-12-17T23:32:41.995Z |
| DDInter drug-drug interaction dataset | DDInter supplied CSV snapshot 2026-12-17 | مكتمل | 222,383 | 0 | 0 | 62,148 | 0 | 0 / 0 | 2026-12-17T23:36:08.563Z |
| WHO ATC/DDD 2026 new codes and alterations workbook | 2026 update workbook | مكتمل | 502 | 502 | 0 | 0 | 0 | 0 / 0 | 2026-12-17T23:38:33.232Z |
| WHO ATC/DDD classification and assignment guidelines 2026 | 2026 edition | مكتمل | 257 | 0 | 512 | 0 | 0 | 0 / 1 | 2026-12-20T22:08:39.026Z |
| Yemen National Essential Medicines List 2019 | 2019 supplied document | مكتمل | 39 | 0 | 78 | 0 | 0 | 0 / 1 | 2026-12-20T22:09:07.188Z |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | 3rd edition 2024 | مكتمل | 354 | 0 | 708 | 0 | 0 | 0 / 1 | 2026-12-20T22:12:44.737Z |
| Yemen Essential Medicines List, 7th edition | 7th edition (supplied 2023 filename; cover date 2022) | مكتمل | 32 | 0 | 59 | 0 | 0 | 0 / 2 | 2026-12-20T22:13:14.865Z |
| Yemeni National Medicine Policy 2024-2033 | 2024-2033 (from document title page) | مكتمل | 33 | 0 | 63 | 0 | 0 | 0 / 2 | 2026-12-20T22:13:34.251Z |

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
| batch_33744c5612cac52565639845 | WHO ATC/DDD classification and assignment guidelines 2026 | pages=257; fileName=2026 Guidelines for ATC classification and DDD assignment.pdf; rtlPages=0; emptyPages=2; nonEmptyPages=255; ocrNeededPages=2; extractionErrors=0; extractedCharacters=387,809; explicitFactsExtracted=223; explicitRecommendationsDetected=125 |
| batch_e5aeb153c3b42940ee08aaeb | Yemen National Essential Medicines List 2019 | pages=39; fileName=National Essential Medicines List 2019 (English).pdf; rtlPages=4; emptyPages=0; nonEmptyPages=39; ocrNeededPages=0; extractionErrors=0; extractedCharacters=53,720; explicitFactsExtracted=451; explicitRecommendationsDetected=3 |
| batch_e0d4af4f906bc8a5ab77e956 | Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | pages=354; fileName=إرشادات العلاج في اليمن - الطبعة الثالثة - 2024 Yemen-Treatment-Guidlines-3rd-Ed-2024.pdf; rtlPages=3; emptyPages=0; nonEmptyPages=354; ocrNeededPages=0; extractionErrors=0; extractedCharacters=638,803; explicitFactsExtracted=1,323; explicitRecommendationsDetected=404 |
| batch_51854180540aeacb58849331 | Yemen Essential Medicines List, 7th edition | pages=32; fileName=قائمة الأدوية الأساسية في اليمن من 7 إلى 12 فبراير 2023 List Of Essential Medicines In Yemen 7th 12 Feb 2023.pdf; rtlPages=7; emptyPages=5; nonEmptyPages=27; ocrNeededPages=8; extractionErrors=0; extractedCharacters=52,130; explicitFactsExtracted=421; explicitRecommendationsDetected=0 |
| batch_808347d19259aab4d40914ed | Yemeni National Medicine Policy 2024-2033 | pages=33; fileName=السياسة الدوائية في اليمن.pdf; rtlPages=30; emptyPages=3; nonEmptyPages=30; ocrNeededPages=33; extractionErrors=0; extractedCharacters=40,817; explicitFactsExtracted=2; explicitRecommendationsDetected=2 |

## Per-source provenance counts (live tables)

| Source | Documents | Source identifiers | Source records | Document sections | Staged rows | Latest batch status |
|---|---:|---:|---:|---:|---:|---|
| RxNorm Current Prescribable Content | 1 | 43,350 | 0 | 0 | 0 | مكتمل |
| openFDA Drugs@FDA | 1 | 52,123 | 29,518 | 0 | 0 | مكتمل مع تحذيرات/أخطاء |
| openFDA NDC Directory | 1 | 136,533 | 0 | 0 | 0 | مكتمل مع تحذيرات/أخطاء |
| openFDA Drug Labeling | 14 | 0 | 140 | 776 | 0 | مكتمل |
| DDInter drug-drug interaction dataset | 1 | 0 | 0 | 0 | 0 | مكتمل |
| WHO ATC/DDD 2026 new codes and alterations workbook | 1 | 0 | 251 | 0 | 155 | مكتمل |
| WHO ATC/DDD classification and assignment guidelines 2026 | 1 | 0 | 257 | 255 | 0 | مكتمل |
| Yemen National Essential Medicines List 2019 | 1 | 0 | 39 | 39 | 0 | مكتمل |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | 1 | 0 | 354 | 354 | 0 | مكتمل |
| Yemen Essential Medicines List, 7th edition | 1 | 0 | 32 | 27 | 0 | مكتمل |
| Yemeni National Medicine Policy 2024-2033 | 1 | 0 | 33 | 30 | 0 | مكتمل |

## Metadata-indexed rows and bounded storage

- **Labels**: **14** partition documents; **266,000** label rows metadata-indexed in `ClinicalSourceDocument.metadata` (`labelIndex`); **13,226,467** metadata bytes; sampled `ClinicalSourceRecord` rows stored: **140** (processed with structured section flags: **0**); sampled safety sections stored: **776**. Unsampled label text is not stored.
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

### Other entities

- DrugBrand: IMPORTED=46,439
- DrugInteraction: لا يوجد
- DrugSafetyRule: لا يوجد
- ClinicalEvidenceRecord: IMPORTED=23
- GuidelineRecommendation: PENDING_REVIEW=529
- ClinicalCalculatorVersion: PENDING_REVIEW=22
- ClinicalGuidelineVersion: PENDING_REVIEW=2

## Staging records

| Entity type | Status | Count |
|---|---|---:|
| WHO_ATC_WORKBOOK_ROW | STAGED | 155 |

### Staged rows by match classification

| Classification | Rows |
|---|---:|
| UNCLASSIFIED | 155 |

## Strength parsing and routes (live)

### Product-ingredient links by strength kind

| Strength kind | Links |
|---|---:|
| UNKNOWN | 324,240 |

### Products with parsed strength by kind

| Kind | Products | Links |
|---|---:|---:|
| UNKNOWN | 162,126 | 203,482 |

### Missing-strength parse reasons

| Reason | Links |
|---|---:|
| (none) | 120,758 |

### Routes

- Products with at least one route link in `DrugProductRoute`: **0**; total route links: **0**; products with multiple routes: **0**.
- Products with primary `routeId` set: **182,698**; without primary route: **39,252**.
- Decimal comma fix verified: `1,5 mg` parses as 1.5 mg (tested), not 15 mg.

## Import errors and warnings

| Severity | Code | Count |
|---|---|---:|
| WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 4 |
| WARNING | FDA_PRODUCT_WITHOUT_ACTIVE_INGREDIENT | 1 |
| WARNING | NDC_PRODUCT_WITHOUT_ACTIVE_INGREDIENT | 1 |
| WARNING | PDF_OCR_NEEDED | 3 |
| WARNING | RXNorm_PRODUCT_WITHOUT_INGREDIENT | 2 |

### Errors and warnings by source

| Source | Severity | Code | Count |
|---|---|---|---:|
| openFDA Drugs@FDA | WARNING | FDA_PRODUCT_WITHOUT_ACTIVE_INGREDIENT | 1 |
| openFDA NDC Directory | WARNING | NDC_PRODUCT_WITHOUT_ACTIVE_INGREDIENT | 1 |
| RxNorm Current Prescribable Content | WARNING | RXNorm_PRODUCT_WITHOUT_INGREDIENT | 2 |
| WHO ATC/DDD classification and assignment guidelines 2026 | WARNING | PDF_OCR_NEEDED | 1 |
| Yemeni National Medicine Policy 2024-2033 | WARNING | PDF_OCR_NEEDED | 1 |
| Yemeni National Medicine Policy 2024-2033 | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |
| Yemen National Essential Medicines List 2019 | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |
| Yemen Essential Medicines List, 7th edition | WARNING | PDF_OCR_NEEDED | 1 |
| Yemen Essential Medicines List, 7th edition | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |

## Interpretation

- `Read` and `Created`/`Updated`/`Skipped`/`Failed` are actual database write results from the latest batch, not estimates. Parsed source totals are shown separately above.
- `Skipped` includes rows already present or deduplicated by deterministic IDs and unique constraints; skipped records are not promoted into canonical clinical knowledge.
- Staged rows are split by status (for example STAGED vs UNMATCHED) in the staging table; they are review queues, not approved clinical facts.
- Pending-review source records are counted separately by review status above and remain `PENDING_REVIEW`.
- `Failed` counts record-level failures recorded by the importers; batch status `COMPLETED_WITH_ERRORS` means the source was processed but requires review of the listed warnings/errors.
- DDInter candidates are retained in license-restricted document metadata indexes; zero individual `ClinicalImportStagedRecord` rows are written for DDInter; `DrugInteraction` remains at **0**.
