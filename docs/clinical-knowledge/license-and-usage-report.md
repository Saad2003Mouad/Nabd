# License and Usage Report

Source licensing, redistribution constraints, and staging-only restrictions

_Generated: 2026-12-20T22:36:58.909Z_


## License register

| Source | Identifier | Use type | Commercial use | Redistribution | Operational use allowed | Restriction reason | Attribution | Share-alike |
|---|---|---|---|---|---|---|---|---|
| DDInter drug-drug interaction dataset | CC-BY-NC-SA-4.0 | NON_COMMERCIAL | PROHIBITED | CONDITIONAL | لا | — | yes | yes |
| RxNorm Current Prescribable Content | NLM-RXNORM-TERMS | PUBLIC_DOMAIN | ALLOWED | ALLOWED | لا | — | yes | no |
| openFDA Drug Labeling | OPENFDA-PUBLIC-DOMAIN | PUBLIC_DOMAIN | ALLOWED | ALLOWED | لا | — | yes | no |
| openFDA Drugs@FDA | OPENFDA-PUBLIC-DOMAIN | PUBLIC_DOMAIN | ALLOWED | ALLOWED | لا | — | yes | no |
| openFDA NDC Directory | OPENFDA-PUBLIC-DOMAIN | PUBLIC_DOMAIN | ALLOWED | ALLOWED | لا | — | yes | no |
| WHO ATC/DDD 2026 new codes and alterations workbook | WHOCC-ATC-DDD-2026 | NON_COMMERCIAL | PROHIBITED | CONDITIONAL | لا | — | yes | no |
| WHO ATC/DDD classification and assignment guidelines 2026 | WHOCC-ATC-DDD-2026 | NON_COMMERCIAL | PROHIBITED | CONDITIONAL | لا | — | yes | no |
| Yemen Essential Medicines List, 7th edition | YEMEN-MOH-UNKNOWN-REUSE | UNKNOWN | NEEDS_REVIEW | NEEDS_REVIEW | لا | — | no/unspecified | no |
| Yemeni National Medicine Policy 2024-2033 | YEMEN-MOH-UNKNOWN-REUSE | UNKNOWN | NEEDS_REVIEW | NEEDS_REVIEW | لا | — | no/unspecified | no |
| Yemen National Essential Medicines List 2019 | YEMEN-MOH-UNKNOWN-REUSE | UNKNOWN | NEEDS_REVIEW | NEEDS_REVIEW | لا | — | no/unspecified | no |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | YEMEN-MOH-UNKNOWN-REUSE | UNKNOWN | NEEDS_REVIEW | NEEDS_REVIEW | لا | — | no/unspecified | no |

- Licences explicitly allowing operational use: **0 / 11**. Operational use remains disabled until a lawful explicit enablement is recorded; no licence was silently upgraded.
- Approval gates require: explicit `operationalUseAllowed=true`, licence terms not UNKNOWN/NON_COMMERCIAL/prohibited/needs-review, an existing active reviewer, a reason, and approved evidence backed by a source version.

## Enforced restrictions

- **DDInter (CC BY-NC-SA 4.0)**: non-commercial, commercial use prohibited, attribution and share-alike required. All candidate pairs are retained only in license-restricted `ClinicalSourceDocument.metadata` indexes (`matchedPairIndex` and `unmatchedPairIndex`); zero DDInter rows are written to `ClinicalImportStagedRecord`; records are never promoted to `DrugInteraction`, Medication Safety, CDS, or any commercial catalog.
- **WHO ATC/DDD 2026**: non-commercial, commercial copying/distribution prohibited, conditional redistribution. ATC rows remain restricted; no parent inference and no commercial redistribution.
- **Yemen Ministry documents**: reuse terms are not stated in the supplied files. Reuse is flagged `NEEDS_REVIEW`; page text is internal for clinical review only until licence status is confirmed.
- **openFDA and RxNorm**: public-domain/open terms with attribution retained; operational-use flag still requires explicit enablement and clinical review. US source records are not Yemen registration or availability evidence.
- No restricted text was exported into a commercial product.
- AI is never an approval authority; no automatic medical approval exists.

## Assertions verified against the live database

- `DrugInteraction` rows: **0** (approved: 0).
- `DrugSafetyRule` rows: **0** (approved: 0).
- `ClinicalEvidenceRecord` rows: **23** (approved: 0).
- DDInter preservation (live): 124,736 زوجاً مطابقاً و35,499 زوجاً غير مطابق محفوظة فقط في فهارس metadata المقيدة بالترخيص (matchedPairIndex + unmatchedPairIndex، 968,183 بايت؛ 1,540 معرفاً في قاموس المواد و1,939 مدخلاً في دليل الأدوية)؛ صفوف ClinicalImportStagedRecord: 0؛ أزواج فريدة محفوظة: 160,235؛ صفوف DrugInteraction المروّجة: 0.
- `LocalMarketProduct` rows: **0**; `LocalProductPrice` rows: **0** (out of scope, untouched).
