# Quality & Safety Intelligence

## Purpose

`/org/quality` shows six process indicators computed from activity recorded in one organization over 7, 30, 90, or 365 days. It is a quality-improvement view, not a clinical judgment or a contractual score.

## Indicators

| Indicator | Numerator | Denominator | Target |
| --- | --- | --- | --- |
| Signed encounter completeness | Signed encounters with chief complaint, assessment, and plan | Signed encounters in period | 95% |
| Signature timeliness | Signed within 24 hours of draft creation | Signed encounters in period | 90% |
| Allergy documentation | Patients with an active medicine and at least one allergy record | Active patients with an active medicine | 90% |
| Abnormal lab follow-up | Abnormal results followed by a signed encounter within 7 days in the same organization | Abnormal results in period | 95% |
| Prescription completeness | Issued prescriptions where every item has dose, frequency, and duration | Issued or dispensed prescriptions in period | 95% |
| Break-glass review | Emergency access events with a reviewer | Break-glass events in period | 100% |

Thresholds below target become **Needs attention**; below the watch floor become **Gap**. There is no weighted composite score.

## Limitations

- Indicators measure documentation and process, not diagnostic accuracy, treatment choice, or patient outcomes.
- Follow-up and allergy records outside NABD are invisible. A missing follow-up in NABD is a prompt to check, not proof of missed care.
- The schema has no separate "no known allergies" flag, so an empty allergy list may mean either not recorded or no known allergy.
- Break-glass review only covers emergency access recorded in NABD.
- Thresholds are pilot defaults and are not calibrated against national or international standards. A clinical quality committee must approve them before external reporting or contractual use.

## Data access

The page and API require `clinical:read` because the gap list can include patient names and file numbers. The API endpoint is `GET /api/v1/org/quality-intelligence?days=30`. It returns organization-scoped data only and writes no records.

## Implementation

The deterministic logic lives in `packages/core/src/clinical/quality-safety.ts`; the Prisma adapter is `packages/core/src/quality-data.ts`. Every indicator is displayed with its numerator, denominator, target, and limitation.
