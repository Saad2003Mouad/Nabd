# Database Migration Report

Clinical drug knowledge base migration and database state

_Generated: 2026-12-20T22:36:58.879Z_


## Scope and safety

- The clinical knowledge foundation was applied to the existing development/test PostgreSQL database through additive Prisma migrations only.
- No `prisma migrate reset`, `prisma db push`, `prisma migrate dev`, seed cleanup, or destructive delete was used.
- Existing non-clinical test data and the legacy commercial-market tables were not removed or rewritten.
- The commercial market scope (prices, Yemen availability, pharmacy stock, distributors, supply chain, sales/purchases, commercial packaging management) is cancelled and out of scope.

## Applied migrations

| Migration | Finished at | Steps | State |
|---|---|---:|---|
| 20261211000000_init | 2026-12-11T00:22:58.073Z | 1 | applied |
| 20261211010000_organization_city | — | 0 | rolled back (historical attempt) |
| 20261211010000_organization_city | — | 0 | rolled back (historical attempt) |
| 20261211010000_organization_city | — | 0 | rolled back (historical attempt) |
| 20261211010000_organization_city | 2026-12-11T00:27:39.289Z | 1 | applied |
| 20261212010000_appointment_waitlist | 2026-12-13T03:56:01.547Z | 1 | applied |
| 20261213010000_inventory | 2026-12-13T03:56:03.277Z | 1 | applied |
| 20261213020000_medication_reminders | 2026-12-13T03:56:05.014Z | 1 | applied |
| 20261213030000_medical_referrals | 2026-12-13T03:56:06.767Z | 1 | applied |
| 20261215000000_clinical_calculations | 2026-12-15T21:06:31.959Z | 1 | applied |
| 20261216000000_emergency_access | 2026-12-15T21:40:02.698Z | 1 | applied |
| 20261216010000_chart_actions_attachments | 2026-12-15T22:15:10.164Z | 1 | applied |
| 20261216010000_health_articles_notification_campaigns | 2026-12-16T02:58:05.730Z | 1 | applied |
| 20261216020000_affiliations_global_calendar | 2026-12-17T00:00:18.347Z | 1 | applied |
| 20261217080000_secure_supabase_storage | 2026-12-17T07:24:55.795Z | 1 | applied |
| 20261217100000_clinical_knowledge_foundation | 2026-12-17T07:25:00.449Z | 1 | applied |
| 20261217120000_clinical_source_records_and_import_staging | 2026-12-17T07:30:36.115Z | 1 | applied |
| 20261218120000_clinical_knowledge_integrity_hardening | 2026-12-18T02:18:11.008Z | 1 | applied |
| 20261218130000_knowledge_review_metadata | 2026-12-18T02:23:37.272Z | 1 | applied |

Total migration records: **19** (applied: **16**; rolled-back historical attempts: **3**).

Applied migrations include: `20261211000000_init`، `20261211010000_organization_city`، `20261212010000_appointment_waitlist`، `20261213010000_inventory`، `20261213020000_medication_reminders`، `20261213030000_medical_referrals`، `20261215000000_clinical_calculations`، `20261216000000_emergency_access`، `20261216010000_chart_actions_attachments`، `20261216010000_health_articles_notification_campaigns`، `20261216020000_affiliations_global_calendar`، `20261217080000_secure_supabase_storage`، `20261217100000_clinical_knowledge_foundation`، `20261217120000_clinical_source_records_and_import_staging`، `20261218120000_clinical_knowledge_integrity_hardening`، `20261218130000_knowledge_review_metadata`.

## Current database size

- Database size at report generation: **420 MB** (440,112,819 bytes).
- Headroom to the 500 MB Supabase free-tier quota: **80.3 MB** (84,175,181 bytes), preserving the required ≥70 MB buffer.
- Continue monitoring database growth after each stage; no large source archive is stored in the database.

## Clinical table counts (live)

| Table | Rows |
|---|---:|
| MedicalSource | 11 |
| MedicalSourceVersion | 11 |
| MedicalSourceLicense | 11 |
| ClinicalSourceDocument | 24 |
| ClinicalSourceRecord | 30,624 |
| ClinicalSourceDocumentSection | 1,481 |
| ClinicalImportBatch | 13 |
| ClinicalImportError | 11 |
| ClinicalImportStagedRecord | 155 |
| ClinicalCrosswalkCandidate | 0 |
| ActiveIngredient | 11,088 |
| ActiveIngredientSynonym | 8,487 |
| DrugBrand | 46,439 |
| DrugManufacturer | 9,970 |
| DrugDosageForm | 307 |
| DrugRoute | 30 |
| DrugProduct | 221,950 |
| DrugProductIngredient | 324,240 |
| DrugProductRoute | 0 |
| SourceRecordIdentifier | 232,006 |
| DrugClassification | 96 |
| ClinicalGuideline | 2 |
| ClinicalGuidelineVersion | 2 |
| GuidelineRecommendation | 529 |
| ClinicalEvidenceRecord | 23 |
| ClinicalEvidenceLink | 0 |
| ClinicalReviewHistory | 0 |
| ClinicalCalculator | 22 |
| ClinicalCalculatorVersion | 22 |
| CalculatorTestCase | 44 |
| CalculatorVersionEvidence | 23 |
| ClinicalCalculation | 1 |
| ClinicalCalculation (knowledgeVersionId linked) | 0 |
| DrugInteraction | 0 |
| DrugSafetyRule | 0 |
| DoseGuideline | 0 |
| FileObject | 0 |
| LocalMarketProduct (out of scope) | 0 |
| LocalProductPrice (out of scope) | 0 |

## Integrity notes

- The legacy `LocalMarketProduct` and `LocalProductPrice` tables remain untouched and are not part of the clinical knowledge scope.
- No interaction, safety rule, dose guideline, recommendation, calculator version, or approval status is promoted to `APPROVED` automatically by an importer or seed.
- Imported rows remain `IMPORTED` or `PENDING_REVIEW`; approval requires an explicit human review decision with a reason, reviewer identity, and evidence/licence gates.
- Additive clinical migrations applied for this mission: `20261218120000_clinical_knowledge_integrity_hardening`, `20261218130000_knowledge_review_metadata`.
