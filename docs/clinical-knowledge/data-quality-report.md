# Data Quality Report

Completeness, unresolved mappings, deduplication, review state, and storage quality

_Generated: 2026-12-20T22:36:58.903Z_


## Drug catalog summary

| Metric | Value |
|---|---:|
| Active ingredients | 11,088 |
| Ingredient synonyms | 8,487 |
| Drug brands | 46,439 |
| Manufacturers | 9,970 |
| Dosage forms | 307 |
| Routes | 30 |
| DrugProduct total | 221,950 |
| Products with at least one ingredient | 219,389 (98.85%) |
| Products without any ingredient relation | 2,561 |
| Products with parsed strength (at least one link) | 162,126 (73.05%) |
| Products with a primary route | 182,698 |
| Products without a primary route | 39,252 |
| Products with a dosage form | 208,921 |
| Products without a dosage form | 13,029 |
| Products linked to a brand | 182,671 |
| Products linked to a manufacturer | 188,656 |
| Product-ingredient links | 324,240 |
| Links with parsed strength | 203,482 |
| Links without parsed strength | 120,758 |
| Links with preserved raw strength text | 0 |
| Products with any source identifier | 221,950 |
| Products with identifiers from more than one source | 0 (0.00%) |
| Crosswalk candidates recorded | 0 |
| Potential duplicate products by identity | 124,323 |
| DrugProductRoute links | 0 |

## Matching quality (ambiguous, unmatched, requires review)

| Table | Classification | Rows |
|---|---|---:|
| ClinicalImportStagedRecord | UNCLASSIFIED | 155 |

- Ambiguous matches total: **0** (crosswalk=0، staging=0).
- Requires review total: **0**.
- Exact match: crosswalk=0، staging=0؛ Verified alias match: crosswalk=0، staging=0؛ Unmatched: crosswalk=0، staging=0.
- Unclassified staging rows: 155.
- Ambiguous/unmatched records are never auto-linked into `DrugProductIngredient`; candidate IDs, reason, confidence, evidence source and source-native IDs are preserved in crosswalk/staging rows.

### Crosswalk by system

| Source system | Target system | Classification | Rows |
|---|---|---|---:|
| — | — | — | 0 |

## Products by kind

| Kind | Count |
|---|---:|
| GENERIC | 129,736 |
| BRAND | 87,133 |
| COMBINATION | 4,230 |
| BIOLOGIC | 851 |

## Products without any ingredient relation, by source

| Source | Count |
|---|---:|
| openFDA Drugs@FDA | 1 |
| openFDA NDC Directory | 2,560 |

## Product-ingredient links without parsed strength, by source

| Source | Count |
|---|---:|
| openFDA Drugs@FDA | 20,160 |
| openFDA NDC Directory | 81,018 |
| RxNorm Current Prescribable Content | 19,580 |

## Strength parsing quality

### Links by strength kind

| Strength kind | Links |
|---|---:|
| UNKNOWN | 324,240 |

### Missing-strength parse reasons

| Reason | Links |
|---|---:|
| (none) | 120,758 |

## Routes and multi-route support

| Metric | Value |
|---|---:|
| Products with route links (DrugProductRoute) | 0 |
| Total DrugProductRoute links | 0 |
| Products with multiple routes | 0 |
| Max routes on a product | 0 |
| Products with primary routeId | 182,698 |
| Products without primary routeId | 39,252 |

### Top routes (by product links)

| Code | Route | Products |
|---|---|---:|
| — | — | 0 |

## Potential duplicate products (detected, not deleted)

| Metric | Value |
|---|---:|
| Product groups with duplicate normalized name | 14,349 |
| Redundant rows by same name | 132,880 |
| Groups with same name + dosage form + route + country | 17,705 |
| Potential duplicate rows by identity | 124,323 |

- Duplicates are detected by normalized name and by name + dosage form + route + country; original source rows are preserved.

## ATC classification hierarchy check

| System | Total | Parent null | Parent linked |
|---|---:|---:|---:|
| ATC | 96 | 96 | 0 |

- The supplied WHO 2026 workbook is an update-only file. No parent ATC code was inferred; parent-linked rows = **0**.
- WHO update-only workbook staging rows: **155**.

## Source records and review state

| Review status | ClinicalSourceRecord rows |
|---|---:|
| IMPORTED | 29,754 |
| PENDING_REVIEW | 870 |
| Other | 0 |

- Product/ingredient review state (live): DrugProduct IMPORTED=221,950؛ ActiveIngredient IMPORTED=11,088.
- Label rows metadata-indexed in **14** partition documents: **266,000**; metadata bytes: **13,226,467**; sampled label source records: **140** (processed: **0**); stored scientific sections: **776**.
- DDInter: 124,736 زوجاً مطابقاً و35,499 زوجاً غير مطابق محفوظة فقط في فهارس metadata المقيدة بالترخيص (matchedPairIndex + unmatchedPairIndex، 968,183 بايت؛ 1,540 معرفاً في قاموس المواد و1,939 مدخلاً في دليل الأدوية)؛ صفوف ClinicalImportStagedRecord: 0؛ أزواج فريدة محفوظة: 160,235؛ صفوف DrugInteraction المروّجة: 0.
- PDF pages recorded: **715** (page records: 715); OCR-needed pages flagged: **43**; empty pages: **10**; extraction errors: **0**.
- Evidence records: **23**; with source/source-version: **0**; evidence links: **0**.
- Import batch errors/warnings recorded: **11**.

## Label scientific sections stored (live)

| Section code | Rows | Text bytes | Raw fallback | RTL |
|---|---:|---:|---:|---:|
| indications_and_usage | 137 | 85,596 | 0 | 0 |
| dosage_and_administration | 136 | 202,199 | 0 | 0 |
| warnings | 110 | 95,105 | 0 | 0 |
| adverse_reactions | 42 | 256,389 | 0 | 0 |
| contraindications | 42 | 21,696 | 0 | 0 |
| overdosage | 36 | 55,581 | 0 | 0 |
| pregnancy | 35 | 79,941 | 0 | 0 |
| drug_interactions | 35 | 104,096 | 0 | 0 |
| pediatric_use | 33 | 28,465 | 0 | 0 |
| warnings_and_cautions | 30 | 202,198 | 0 | 0 |
| geriatric_use | 28 | 22,812 | 0 | 0 |
| use_in_specific_populations | 28 | 161,197 | 0 | 0 |
| dosage_forms_and_strengths | 26 | 10,618 | 0 | 0 |
| nursing_mothers | 25 | 10,258 | 0 | 0 |
| precautions | 16 | 148,934 | 0 | 0 |
| boxed_warning | 11 | 24,623 | 0 | 0 |
| drug_abuse_and_dependence | 4 | 11,913 | 0 | 0 |
| drug_and_or_laboratory_test_interactions | 2 | 353 | 0 | 0 |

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
- Label text policy: all supplied label rows are metadata-indexed in partition document metadata; full `ClinicalSourceRecord` rows and selected structured safety section text are stored only for a deterministic bounded sample per partition to stay within storage limits. Unstructured sections keep raw text with an extraction reason.
- PDF pages are stored one record per page; empty/image-only pages are retained as records without invented text.

## Deduplication and identifiers

- Deterministic IDs and database unique constraints are used for repeatable imports.
- Duplicate ingredients within a single product are collapsed rather than duplicated; repeated route pairs are prevented by unique constraints.
- Unordered DDInter pairs are collapsed by normalized pair identity.
- Source identifiers are preserved separately from canonical clinical entities for provenance; source-to-entity links are counted from live `SourceRecordIdentifier` rows rather than inferred.

## Known limitations and review requirements

- **Products without ingredient relation**: 2,561 products have no resolved ingredient relation; they remain unapproved and no ingredient or strength was guessed.
- **Missing strength**: 120,758 product-ingredient links have no parsed strength; raw text is preserved where present, parse reasons are recorded, and no strength was inferred.
- **Cross-source linkage**: only 0 products (0.00%) have identifiers from more than one source; cross-source unification remains incomplete and requires verified RxCUI/identifier crosswalks and human review.
- **openFDA**: US records do not establish Yemen registration, availability, price, or distribution; label text is US labeling, not Yemen-specific guidance. NDC packaging entries are counted but intentionally not stored.
- **DDInter**: all candidates remain license-restricted; no interaction severity is promoted into clinical decision support.
- **WHO ATC**: the supplied workbook is an update file, not a complete hierarchy; parent ATC codes were not inferred.
- **PDFs**: Arabic RTL/ligature extraction may be imperfect; OCR-needed pages are flagged without replacing raw text; every page remains `PENDING_REVIEW` and no clinical rule is auto-derived.
- No row was auto-approved; review statuses must be resolved by qualified human reviewers.
