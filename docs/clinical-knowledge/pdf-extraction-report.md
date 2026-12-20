# PDF Extraction Report

Page-level text extraction, OCR flags, provenance, explicit recommendations, and limitations

_Generated: 2026-12-20T22:36:58.912Z_


## Extractor

- Library: `pdfjs-dist@4.10.38`
- Method: embedded PDF text layer extraction, **no OCR performed**; pages needing OCR are detected and flagged without replacing raw text.
- One `ClinicalSourceRecord` is created per page with `recordType = PDF_PAGE`, `processingStatus` (`TEXT_EXTRACTED` / `EMPTY_PAGE` / `OCR_NEEDED`), `ocrNeeded`, `extractionReason`, `priority` (OCR-needed=10، recommendation pages=20، other=100), and `processedAt`; review status remains `PENDING_REVIEW`.
- Non-empty pages receive a `ClinicalSourceDocumentSection` with `sectionCode = PAGE_TEXT`, `pageNumber`, `sourceLocator`, `paragraphIndex`, `rtl`, `isRawFallback`، و`extractionReason`.
- Explicit facts/recommendations are extracted only from clear sentences with page, paragraph and source-record locators; no inferred clinical advice is created.
- Extraction updates are performed with bulk parameterized updates per chunk for reliable retries/resumes while preserving review state, createdAt, importedAt.

## Extracted documents (live)

| Document | Source file | SHA-256 | Language | Pages | Non-empty | Empty | Empty pages | OCR-needed | RTL pages | Characters | Errors | License review |
|---|---|---|---|---|---:|---:|---:|---|---:|---:|---:|---:|---|
| Guidelines for ATC classification and DDD assignment 2026 | 2026 Guidelines for ATC classification and DDD assignment.pdf | `7c55d7b7d3f72df5…` | en | 257 | 255 | 2 | 1, 257 | 2 | 0 | 387,809 | 0 | RESTRICTED |
| List of Essential Medicines in Yemen, 7th edition | قائمة الأدوية الأساسية في اليمن من 7 إلى 12 فبراير 2023 List Of Essential Medicines In Yemen 7th 12 Feb 2023.pdf | `d9794720b223c904…` | ar,en | 32 | 27 | 5 | 2, 3, 30, 31, 32 | 8 | 7 | 52,130 | 0 | NEEDS_REVIEW |
| National Essential Medicines List 2019 (Yemen) | National Essential Medicines List 2019 (English).pdf | `e1961dc8cdf83d60…` | ar,en | 39 | 39 | 0 | — | 0 | 4 | 53,720 | 0 | NEEDS_REVIEW |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | إرشادات العلاج في اليمن - الطبعة الثالثة - 2024 Yemen-Treatment-Guidlines-3rd-Ed-2024.pdf | `87fb6b2161103ce2…` | ar,en | 354 | 354 | 0 | — | 0 | 3 | 638,803 | 0 | NEEDS_REVIEW |
| Yemeni National Medicine Policy 2024-2033 | السياسة الدوائية في اليمن.pdf | `c80260d1398163f7…` | ar | 33 | 30 | 3 | 1, 3, 33 | 33 | 30 | 40,817 | 0 | NEEDS_REVIEW |

- Totals: **715** page records; **672** text-extracted pages; **0** empty pages; **43** OCR-needed pages; **293** prioritized pages; **715** processed pages; **715** document pages; **10** empty pages recorded without invented text; **0** extraction errors.

### OCR-needed reasons

| Reason | Pages |
|---|---:|
| (none) | 672 |
| GARBLED_TEXT_LAYER | 33 |
| EMPTY_TEXT_LAYER | 10 |

## Structured guideline recommendations (live)

| Metric | Value |
|---|---:|
| Total recommendations | 529 |
| With source record | 529 |
| With source page | 529 |
| With source locator | 529 |
| With paragraph locator | 529 |
| Pending review | 529 |
| Approved | 0 |
| Rejected | 0 |
| Expired | 0 |
| Recommendation evidence links | 0 |

### Recommendations by guideline

| Guideline | Title | Version | Version review | Recommendations | Pending | Approved | Rejected | With source record | With page | With locator |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| WHO_ATC_DDD_GUIDELINES_2026 | Guidelines for ATC classification and DDD assignment 2026 | 2026 edition | PENDING_REVIEW | 125 | 125 | 0 | 0 | 125 | 125 | 125 |
| YEMEN_TREATMENT_GUIDELINES_2024 | Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | 3rd edition 2024 | PENDING_REVIEW | 404 | 404 | 0 | 0 | 404 | 404 | 404 |

## Quality limitations

- Arabic RTL visual ordering, ligatures, and some glyph mappings may be imperfect even when the PDF has a text layer; flagged RTL pages keep the raw extracted text and require human review.
- Page text is a source artifact for human review; it is not automatically promoted to approved guidance.
- No OCR was used; image-only pages are not silently filled with guessed content.
- Yemen documents have no explicit reuse licence in the supplied files; reuse remains `NEEDS_REVIEW` and operational use is disabled until confirmed.
- WHO ATC/DDD guidance is restricted to non-commercial use with conditional redistribution.
