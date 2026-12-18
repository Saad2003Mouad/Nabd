# License and Usage Report

Source licensing, redistribution constraints, and staging-only restrictions

_Generated: 2026-12-18T00:07:22.494Z_


## License register

| Source | Identifier | Use type | Commercial use | Redistribution | Attribution | Share-alike |
|---|---|---|---|---|---|---|
| DDInter drug-drug interaction dataset | CC-BY-NC-SA-4.0 | NON_COMMERCIAL | PROHIBITED | CONDITIONAL | yes | yes |
| RxNorm Current Prescribable Content | NLM-RXNORM-TERMS | PUBLIC_DOMAIN | ALLOWED | ALLOWED | yes | no |
| openFDA Drug Labeling | OPENFDA-PUBLIC-DOMAIN | PUBLIC_DOMAIN | ALLOWED | ALLOWED | yes | no |
| openFDA NDC Directory | OPENFDA-PUBLIC-DOMAIN | PUBLIC_DOMAIN | ALLOWED | ALLOWED | yes | no |
| openFDA Drugs@FDA | OPENFDA-PUBLIC-DOMAIN | PUBLIC_DOMAIN | ALLOWED | ALLOWED | yes | no |
| WHO ATC/DDD 2026 new codes and alterations workbook | WHOCC-ATC-DDD-2026 | NON_COMMERCIAL | PROHIBITED | CONDITIONAL | yes | no |
| WHO ATC/DDD classification and assignment guidelines 2026 | WHOCC-ATC-DDD-2026 | NON_COMMERCIAL | PROHIBITED | CONDITIONAL | yes | no |
| Yemen Essential Medicines List, 7th edition | YEMEN-MOH-UNKNOWN-REUSE | UNKNOWN | NEEDS_REVIEW | NEEDS_REVIEW | no/unspecified | no |
| Yemeni National Medicine Policy 2024-2033 | YEMEN-MOH-UNKNOWN-REUSE | UNKNOWN | NEEDS_REVIEW | NEEDS_REVIEW | no/unspecified | no |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | YEMEN-MOH-UNKNOWN-REUSE | UNKNOWN | NEEDS_REVIEW | NEEDS_REVIEW | no/unspecified | no |
| Yemen National Essential Medicines List 2019 | YEMEN-MOH-UNKNOWN-REUSE | UNKNOWN | NEEDS_REVIEW | NEEDS_REVIEW | no/unspecified | no |

## Enforced restrictions

- **DDInter (CC BY-NC-SA 4.0)**: non-commercial, commercial use prohibited, attribution and share-alike required. All candidate pairs are retained only in license-restricted `ClinicalSourceDocument.metadata` indexes (`matchedPairIndex` and `unmatchedPairIndex`); zero DDInter rows are written to `ClinicalImportStagedRecord` to preserve headroom, and records are never promoted to `DrugInteraction`, Medication Safety, CDS, or any commercial catalog.
- **WHO ATC/DDD 2026**: non-commercial, commercial copying/distribution prohibited, conditional redistribution. ATC rows remain restricted; no parent inference and no commercial redistribution.
- **Yemen Ministry documents**: reuse terms are not stated in the supplied files. Reuse is flagged `NEEDS_REVIEW`; page text is internal for clinical review only.
- **openFDA and RxNorm**: public-domain/open terms with attribution retained. US source records are not Yemen registration or availability evidence.
- No license was silently upgraded, and no restricted text was exported into a commercial product.

## Assertions verified against the live database

- `DrugInteraction` rows: **0**.
- `DrugSafetyRule` rows: **0**.
- DDInter preservation (live): **124,736 matched and 35,499 unmatched candidate pair(s) retained only in license-restricted `ClinicalSourceDocument.metadata` indexes (`matchedPairIndex` + `unmatchedPairIndex`, 968,183 metadata bytes; 1,540 ingredient dictionary IDs, 1,939 drug directory entries); 0 row(s) in `ClinicalImportStagedRecord`; 160,235 unique candidate pairs preserved; promoted to `DrugInteraction`: 0**.
- `LocalMarketProduct` rows: **0**; `LocalProductPrice` rows: **0** (out of scope, untouched).
