# NABD product readiness review

**Reviewed:** 2026-12-16  
**Scope:** the clinical, operational, mobile distribution, advertising, editorial, and broadcast-notification capabilities requested for NABD.

This is a code and configuration review, not a clinical validation, penetration test, or production-load certification. A feature is marked partial when code exists but a data source, workflow, operational control, or external validation is missing.

## Capability status

| Capability | Status | What exists | Main gap before production use |
| --- | --- | --- | --- |
| Clinical decision support | Partial | Deterministic alerts from recorded allergies, medications, diagnoses, and selected lab findings; shown in the doctor workflow. | Narrow rules and incomplete chart interoperability; no validated clinical governance or comprehensive content source. |
| Medication safety | Partial | Allergy/duplicate checks, renal flags, and seven starter interaction rules. | Not a complete interaction or dosing database; limited ingredient matching; no liver, pregnancy, pediatric, or comprehensive contraindication coverage. Needs licensed, maintained content and pharmacist/clinical review. |
| Lab intelligence | Partial | Numeric results, reference flags, and per-test trend charts. | Results are grouped by test name and normalized unit; unlike units are not converted, and lab-specific methods/ranges are not harmonized. No validated derived-marker catalog. |
| Clinical calculators | Partial | A catalog of selected calculators with input validation, references, and limitations. | The requested risk scores and dosing calculators are not a complete, clinically governed catalog. Each formula needs source/version tracking and specialist validation before clinical reliance. |
| Referral network | Partial | Referral records and organization/patient workflows exist, with status updates. | Validate end-to-end receiving-lab/imaging workflows, result return, consent boundaries, and partner integrations in a real deployment. |
| Emergency profile | Partial | Limited organization-scoped emergency view, reasoned break-glass access, and audit/review flow. | No verified external emergency identity/QR workflow or cross-institution exchange; needs operational review and incident procedures. |
| Hospital flow | Partial | Appointment/queue load and waiting indicators. | No bed/ward occupancy or broader admission/discharge flow because those operational records are not modeled. |
| Clinical documentation AI | Partial | Drafting workflow exists and leaves approval with the clinician. | Requires configured AI provider, privacy/DPA review, retention controls, and clinical evaluation; do not send identifiable health data to an unapproved provider. |
| Quality and safety | Partial | Six organization-scoped process indicators with numerators, denominators, and visible limitations. | Pilot thresholds are not validated or risk-adjusted and must not be marketed as outcome or accreditation scores. |
| Advertising | Partial | Campaigns, creatives, review states, and impression/click records, with an explicit restriction against health-data targeting. | No evidence of a complete billing/ad-serving operation or formal review of every medical claim and sponsor disclosure. |
| Health articles | Missing | No article publishing model or public editorial route found in this review. | Needs editorial roles, draft/review/publish lifecycle, source/date/author fields, and clear health-information disclaimers. |
| Admin notifications to users | Missing as a broadcast capability | User notifications, preferences, and device-token records exist for product events. | No admin campaign composer, audience consent/filtering, queued fan-out, delivery tracking, or configured push/email/SMS senders. Large audiences require background jobs, not one synchronous database insert. |
| Installable Android app | Preview path | Public `/download` page and GitHub Actions release workflow; current optimized ARM64 build is being generated. | Must verify the new release asset and its size after the build completes. Preview signing is for testing, not Play Store publishing; no iOS install package is provided. |

## Readiness estimate

By capability surface, roughly **two-thirds** of the requested areas have some code or a UI workflow. This is a qualitative estimate based on the feature list above, not a measured completion metric. The share that can responsibly be called production-ready is materially lower: clinical content, delivery providers, editorial governance, scale behavior, and external validation are still missing or unverified.

The application is not yet a clinically validated decision-support product, and the presence of a warning or a quiet result must not be interpreted as comprehensive medication safety.

## External dependencies

- **Medication content:** choose and license a maintained drug-interaction/dosing knowledge base, then approve its intended use, update cadence, and pharmacist review process. DailyMed product labels provide primary product information but are not, by themselves, a comprehensive interaction engine.
- **Mobile stores:** Google Play Console and Apple Developer/App Store Connect accounts are needed for store distribution; the Android preview APK does not need those accounts.
- **Push:** Firebase Cloud Messaging for Android plus Apple push credentials for iOS, with server-side token registration and delivery workers.
- **Email/SMS:** choose providers and configure verified sending domains, sender identities, and country coverage.
- **AI drafting:** choose a provider and deployment policy only after privacy, retention, and health-data terms are reviewed; keep credentials server-side.
- **Articles and broadcasts:** require new persistent models and migrations. The proposed data model and workflow should be approved before changing the database schema.

## Proposed schema change for owner approval

1. **HealthArticle:** unique slug, locale, title, summary, body, category, author, source citations, review state, reviewer, publication time, and version history. Public pages expose published content only.
2. **NotificationCampaign:** creator, title/body, allowed audience segment, channel selection, consent/suppression rules, status, scheduled time, idempotency key, and delivery counters. A background job would fan out in bounded batches and store per-channel delivery outcomes; health data would not be used to select recipients.

These changes require a reviewed Prisma migration. They are intentionally not included in this review commit until the schema proposal is approved.
