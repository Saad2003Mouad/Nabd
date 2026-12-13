# Medical referrals

## Workflow

1. A verified doctor creates a referral from a signed encounter belonging to a patient at an organization where that doctor is active.
   The referring doctor can cancel it while it is still waiting for the patient.
2. The patient receives an in-app notice and sees the proposed destination, specialty, reason, clinical question, priority, and an immutable snapshot of the selected signed encounter.
3. Until the patient approves, the destination organization cannot find or read the referral. Declining leaves it private to the patient and source organization.
4. Approval sends a generic in-app notice to destination members with `clinical:read`. The receiving organization can accept, decline, or complete the referral. Its response note is visible to the patient and referring doctor.
5. The patient can withdraw access while the referral is open or after completion. Withdrawn referrals disappear from the receiving organization queue, and future organization actions fail.

Each state change writes a `MedicalReferralEvent` and an `AuditLog` entry. The shared encounter data is snapshotted at creation so changes to the source chart cannot silently expand what the patient approved. Notifications do not include clinical information.

## Enabling the feature

The feature is disabled unless `NABD_FEATURE_REFERRALS=true` is set on both the web and API runtimes. Before enabling it, apply migration `20261213030000_medical_referrals` to the intended database using the deployment's reviewed migration process. The migration is additive; it creates referral tables and enum types.

Do not enable the flag before the migration has succeeded. Keep the flag unset or `false` in environments that have not applied the migration.

No third-party service key is needed. This version uses the platform's in-app notifications. Email, SMS, FHIR exchange, file attachments, and automatic appointment creation are not part of this workflow yet.
