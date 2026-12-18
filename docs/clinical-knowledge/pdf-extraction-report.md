# PDF Extraction Report

Page-level text extraction, provenance, quality, and limitations

_Generated: 2026-12-18T00:07:22.495Z_


## Extractor

- Library: `pdfjs-dist@4.10.38`
- Method: embedded PDF text layer extraction, **no OCR**
- One `ClinicalSourceRecord` is created per page with `recordType = PDF_PAGE` and `reviewStatus = PENDING_REVIEW`; page records carry a source locator (`p.<n>`) and metadata.
- Non-empty pages receive a `ClinicalSourceDocumentSection` with `sectionCode = PAGE_TEXT`, `pageNumber`, `sourceLocator`, and `checksum`.
- Empty/image-only pages are recorded honestly without invented text.
- Document metadata retains the original filename, MD5/SHA-256 checksums, page counts, empty page numbers, extraction character total, license review, and source verification status.

## Extracted documents

| Document | Source file | SHA-256 | Language | Pages | Non-empty | Empty | Empty pages | Characters | Errors | License review |
|---|---|---|---|---:|---:|---:|---|---:|---:|---|
| Guidelines for ATC classification and DDD assignment 2026 | 2026 Guidelines for ATC classification and DDD assignment.pdf | `7c55d7b7d3f72df5…` | en | 257 | 255 | 2 | 1, 257 | 387,809 | 0 | RESTRICTED |
| List of Essential Medicines in Yemen, 7th edition | قائمة الأدوية الأساسية في اليمن من 7 إلى 12 فبراير 2023 List Of Essential Medicines In Yemen 7th 12 Feb 2023.pdf | `d9794720b223c904…` | ar,en | 32 | 27 | 5 | 2, 3, 30, 31, 32 | 52,130 | 0 | NEEDS_REVIEW |
| National Essential Medicines List 2019 (Yemen) | National Essential Medicines List 2019 (English).pdf | `e1961dc8cdf83d60…` | ar,en | 39 | 39 | 0 | — | 53,720 | 0 | NEEDS_REVIEW |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | إرشادات العلاج في اليمن - الطبعة الثالثة - 2024 Yemen-Treatment-Guidlines-3rd-Ed-2024.pdf | `87fb6b2161103ce2…` | ar,en | 354 | 354 | 0 | — | 638,803 | 0 | NEEDS_REVIEW |
| Yemeni National Medicine Policy 2024-2033 | السياسة الدوائية في اليمن.pdf | `c80260d1398163f7…` | ar | 33 | 30 | 3 | 1, 3, 33 | 40,817 | 0 | NEEDS_REVIEW |

- Totals: **715** page records; **705** non-empty pages with `PAGE_TEXT`; **10** empty pages retained without invented text; **0** extraction errors.
- The SHA-256 column shows the first 16 hex characters; full checksums are stored in the live database and in the source inventory report.

## Quality limitations

- Arabic RTL visual ordering, ligatures, and some glyph mappings may be imperfect even when the PDF has a text layer.
- Page text is a source artifact for human review; it is not parsed into doses, warnings, interactions, or approved guidance automatically.
- No OCR was used; image-only pages are not silently filled with guessed content.
- Yemen documents have no explicit reuse license in the supplied files; reuse remains `NEEDS_REVIEW`.
- WHO ATC/DDD guidance is restricted to non-commercial use with conditional redistribution.
