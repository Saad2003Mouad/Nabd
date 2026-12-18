# Database Migration Report

Clinical drug knowledge base migration and database state

_Generated: 2026-12-18T00:07:22.485Z_


## Scope and safety

- The clinical knowledge foundation was applied to the existing development/test PostgreSQL database through Prisma migrations.
- No `prisma migrate reset`, `prisma db push`, `prisma migrate dev`, seed, cleanup, or destructive delete was used.
- Existing non-clinical test data and the legacy commercial-market tables were not removed or rewritten.
- The commercial market scope (prices, Yemen availability, pharmacy stock, distributors, supply chain, sales/purchases, commercial packaging management) is cancelled and out of scope for this work.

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

Total migration records: **17** (applied: **14**; rolled-back historical attempts: **3**).

## Current database size

- Database size at report generation: **414 MB** (434,222,771 bytes; PostgreSQL `pg_size_pretty` units).
- Headroom to the 500 MB Supabase free-tier quota: **85.9 MB** (90,065,229 bytes), preserving the required ≥70 MB buffer and staying below the ~430 MB effective planning ceiling.
- Continue monitoring database growth after each import stage; no large source archive is stored in the database.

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
| ClinicalImportError | 8 |
| ClinicalImportStagedRecord | 155 |
| ActiveIngredient | 11,088 |
| ActiveIngredientSynonym | 8,487 |
| DrugBrand | 46,439 |
| DrugManufacturer | 9,970 |
| DrugDosageForm | 307 |
| DrugRoute | 30 |
| DrugProduct | 221,950 |
| DrugProductIngredient | 324,240 |
| SourceRecordIdentifier | 232,006 |
| DrugInteraction | 0 |
| DrugSafetyRule | 0 |
| DrugClassification | 96 |
| ClinicalGuideline | 2 |
| ClinicalGuidelineVersion | 2 |
| DoseGuideline | 0 |
| LocalMarketProduct (out of scope) | 0 |
| LocalProductPrice (out of scope) | 0 |

## Integrity notes

- The legacy `LocalMarketProduct` and `LocalProductPrice` tables remain present but empty and untouched; they are not part of the clinical knowledge scope.
- No interaction, safety rule, dose guideline, or approval status was inferred or auto-approved by the importers.
- Imported rows remain `IMPORTED` or `PENDING_REVIEW`; no clinical row is promoted to `APPROVED` automatically.
