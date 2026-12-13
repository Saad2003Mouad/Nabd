# Patient controlled cross organization chart access

## Access model

- A patient grants a receiving organization access to a chosen source organization's chart.
- The patient chooses one scope and a duration of 7, 30, or 90 days. API requests accept up to 365 days.
- The source organization must have an active patient file, the recipient must be approved, and the organizations must differ.
- Legacy consents without a source organization do not grant cross organization chart access.
- Reads always include the receiving organization's own chart. Additional source records are selected by active, unexpired grants for that exact recipient.
- `FULL_RECORD` means every currently implemented structured chart section. File documents and attachments are excluded because secure storage and file access are not implemented.
- Revocation changes consent status immediately. Expiry is enforced at read time; expired access is excluded even if its stored status remains `ACTIVE`.
- Access to shared chart data is written to the audit log with organization IDs, consent IDs, and scopes, without clinical content.
- Clinical readers at the recipient receive a generic in app grant/revocation notice. It contains no patient name or health information.

## Current scope mapping

| Scope | Shared data |
| --- | --- |
| `ENCOUNTERS` | Signed clinical encounters |
| `PRESCRIPTIONS` | Issued and dispensed prescriptions |
| `LABS` | Laboratory orders and results |
| `IMAGING` | Imaging orders and reports |
| `ALLERGIES` | Allergy records |
| `FULL_RECORD` | All the sections above, plus conditions and medications |

## Operational checks before enabling for real patients

1. Confirm the organization's `clinical:read` permissions match its staff roles.
2. Review audit retention and access-review procedures.
3. Enable private file storage separately before including documents or image attachments in sharing.
4. Confirm patient-facing privacy text and retention terms with the operating organization.

No external provider key is required for this workflow. It uses the existing database, consent events, audit log, and in app notifications.
