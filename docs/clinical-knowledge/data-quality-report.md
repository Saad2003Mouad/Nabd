# Data Quality Report

Completeness, unresolved mappings, deduplication, review state, and storage quality

_Generated: 2026-12-18T00:07:22.494Z_


## Product completeness

| Metric | Count |
|---|---:|
| DrugProduct total | 221,950 |
| Products with at least one ingredient | 219,389 |
| Products without any ingredient relation | 2,561 |
| Products with a route | 182,698 |
| Products without a route | 39,252 |
| Products with a dosage form | 208,921 |
| Products without a dosage form | 13,029 |
| Products linked to a brand | 182,671 |
| Products linked to a manufacturer | 188,656 |
| Product-ingredient links | 324,240 |
| Links with parsed strength | 203,482 |
| Links without parsed strength | 120,758 |
| DrugClassification rows with parent linked | 0 |

### Products without any ingredient relation, by source

| Source | Count |
|---|---:|
| openFDA Drugs@FDA | 1 |
| openFDA NDC Directory | 2,560 |

### Product-ingredient links without parsed strength, by source

| Source | Count |
|---|---:|
| openFDA Drugs@FDA | 20,160 |
| openFDA NDC Directory | 81,018 |
| RxNorm Current Prescribable Content | 19,580 |

## Products by kind

| Kind | Count |
|---|---:|
| GENERIC | 129,736 |
| BRAND | 87,133 |
| COMBINATION | 4,230 |
| BIOLOGIC | 851 |

## ATC classification hierarchy check

| System | Total | Parent null | Parent linked |
|---|---:|---:|---:|
| ATC | 96 | 96 | 0 |

- The supplied WHO 2026 workbook is an update-only file. No parent ATC code was inferred; all imported ATC rows therefore have `parentId = null`.
- WHO update-only workbook staging rows: **155**.

## Source records and review state

| Review status | ClinicalSourceRecord rows |
|---|---:|
| IMPORTED | 29,754 |
| PENDING_REVIEW | 870 |

- No clinical row is auto-approved. Product/ingredient review state (live): DrugProduct IMPORTED=221,950; ActiveIngredient IMPORTED=11,088.
- Label rows metadata-indexed in **14** partition document metadata (live per-partition JSON index length): **266,000**; partition metadata bytes: **13,226,467**; sampled label source records stored: **140**; sampled safety sections stored: **776**. Every supplied label row has a compact identity entry in its partition document metadata (`labelIndexSchema`); only a deterministic bounded sample per partition is stored as `ClinicalSourceRecord` with selected safety section text.
- DDInter preserved candidates: **124,736 matched and 35,499 unmatched candidate pair(s) retained only in license-restricted `ClinicalSourceDocument.metadata` indexes (`matchedPairIndex` + `unmatchedPairIndex`, 968,183 metadata bytes; 1,540 ingredient dictionary IDs, 1,939 drug directory entries); 0 row(s) in `ClinicalImportStagedRecord`; 160,235 unique candidate pairs preserved; promoted to `DrugInteraction`: 0**; `DrugInteraction` rows: **0**.
- PDF pages recorded: **715**; empty pages recorded without invented text: **10**; PDF extraction errors: **0**.
- Import batch errors/warnings recorded: **8**; see the import report for severity/code breakdown and source-specific reasons.

## Source record and section storage

| Section code | Rows | Text bytes |
|---|---:|---:|
| PAGE_TEXT | 705 | 1,173,279 |
| indications_and_usage | 137 | 85,596 |
| dosage_and_administration | 136 | 202,199 |
| warnings | 110 | 95,105 |
| adverse_reactions | 42 | 256,389 |
| contraindications | 42 | 21,696 |
| overdosage | 36 | 55,581 |
| pregnancy | 35 | 79,941 |
| drug_interactions | 35 | 104,096 |
| pediatric_use | 33 | 28,465 |
| warnings_and_cautions | 30 | 202,198 |
| geriatric_use | 28 | 22,812 |
| use_in_specific_populations | 28 | 161,197 |
| dosage_forms_and_strengths | 26 | 10,618 |
| nursing_mothers | 25 | 10,258 |
| precautions | 16 | 148,934 |
| boxed_warning | 11 | 24,623 |
| drug_abuse_and_dependence | 4 | 11,913 |
| drug_and_or_laboratory_test_interactions | 2 | 353 |

- Total document section text stored: **2.57 MB**.
- Label text policy: all supplied label rows are metadata-indexed in their partition document metadata; full `ClinicalSourceRecord` rows and selected safety section text are stored only for a deterministic bounded sample per partition to stay within storage limits.
- PDF pages are stored one record per page; empty/image-only pages are retained as records without invented text.

## Deduplication and identifiers

- Deterministic IDs and database unique constraints are used for repeatable imports.
- Duplicate ingredients within a single product are collapsed rather than duplicated.
- Unordered DDInter pairs are collapsed by normalized pair identity; the original row/duplicate counts remain in the batch summary.
- Source identifiers are preserved separately from canonical clinical entities for provenance; source-to-entity links are counted from live `SourceRecordIdentifier` rows rather than inferred.

## Known limitations and review requirements

- **Products without ingredient relation**: 2,561 products (see per-source table above) have no resolved ingredient relation; they remain `IMPORTED` and no ingredient or strength was guessed.
- **Missing strength**: 120,758 product-ingredient links have no parsed strength (source strengths may be missing, unparseable, or out of accepted range); raw source values remain available in source metadata where stored, and no strength was inferred.
- **openFDA**: US records do not establish Yemen registration, availability, price, or distribution; label text is US labeling, not Yemen-specific guidance. NDC packaging entries are counted but intentionally not stored because commercial packaging management is out of scope; NDC rxcui crosswalks are not promoted into source identifiers.
- **DDInter**: all candidates remain license-restricted; no interaction severity is promoted into clinical decision support. Matched and unmatched candidate pairs remain inspectable in compact document metadata indexes (`matchedPairIndex` / `unmatchedPairIndex`, with `drugDirectory` marking missing ingredient matches as null) rather than individual row staging, to preserve database headroom; all remain review-only.
- **WHO ATC**: the supplied workbook is an update file, not a complete hierarchy; parent ATC codes were not inferred.
- **PDFs**: Arabic RTL/ligature extraction may be imperfect; every page remains `PENDING_REVIEW` and no clinical rule is auto-derived. Yemen documents also have `NEEDS_REVIEW` reuse rights.
- No row was auto-approved; review statuses must be resolved by qualified human reviewers.
