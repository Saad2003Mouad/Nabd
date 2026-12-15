# Clinical documentation assistance

## What it does

The encounter editor can request a suggested SOAP draft from the configured language model. The server builds a bounded clinical snapshot (age, sex, blood type, current encounter fields, documented diagnoses, allergies, conditions, active medicines, and recent laboratory results) and asks the model to reorganize only those facts into `subjective`, `objective`, `assessment`, and `plan`.

The response is displayed as a preview. Nothing is written to the encounter until the doctor presses **Apply to fields**, and nothing enters the permanent record until the doctor saves or signs the encounter. The model cannot sign, finalize, or approve a note, and the system never signs on the doctor's behalf.

## Guardrails

- External processing requires `NABD_FEATURE_AI=true`, a configured `NABD_AI_API_KEY`, and the explicit PHI decision `NABD_AI_PHI_ALLOWED=true`.
- Patient name, file number, phone, and national ID are not sent. The snapshot uses age, sex, and blood type only.
- The prompt forbids inventing findings, diagnoses, doses, allergies, or follow-up, and instructs the model to mark missing sections as "Not documented" and list missing information.
- Output must be valid JSON and pass a server-side schema; malformed output is rejected without saving anything.
- The encounter must be an unsigned draft owned by the requesting verified doctor. Signed encounters are rejected.
- Requests are rate-limited per doctor (10 per minute).
- Each successful generation is audited as `encounter.documentation_drafted` with model, prompt version, locale, and whether unsaved form values were included. Note content is not copied into the audit log.
- On any failure or missing AI configuration, the endpoint returns a clear error. Manual documentation remains fully available.

## Known limits

- The configured model is text-only. It cannot read images, PDFs, ECGs, or radiology files.
- The draft is a writing aid, not a diagnosis or treatment recommendation. Clinician review is mandatory.
- The prompt is a safety control, not a guarantee. A clinician must verify every statement against the source facts before signing.
- There is no human clinical review of the prompt library in this pilot; the prompt version is recorded so a future clinical governance review can identify which drafts used it.
- The assistant does not retrieve prior notes beyond the structured chart snapshot supplied by `getPatientChart`.
