# Messaging attachments

## What is stored

Clinical conversations support private file attachments in the pilot. Files are stored in `MessageAttachment` in the application database as `BYTEA`; they are not written to a public bucket. The migration `20261216010000_chart_actions_attachments` creates this table and records the requested laboratory tests on `LabOrder.testNames`.

## Access rules

- Upload and download require an authenticated conversation participant.
- The download route checks membership on every request and returns `cache-control: private, no-store`.
- Responses use `x-content-type-options: nosniff` and a sandboxing content-security policy.
- File uploads are audited as `message.attachment_uploaded` with only the MIME type and size, not the file name.
- Allowed types are PDF, plain text, CSV, Markdown, JSON, XML, JPEG, PNG, WebP, DOC, and DOCX.
- Maximum file size is 3.5 MB, chosen to stay inside the platform request limit.

## Analysis limits

Assistive analysis is available only for text-extractable formats (text, CSV, Markdown, JSON, XML). PDFs and images are stored and shared for human review but are not automatically interpreted, because the configured AI model is text-only. Any produced summary is labelled as a draft reading aid and requires clinician review. The system never signs the note for the doctor.

## Known gaps

- No antivirus or malware scanning is configured. Do not treat the pilot as a document-ingestion pipeline for untrusted external files.
- There is no DICOM viewer or medical-image interpretation.
- Attachments are not included in patient consent sharing scopes; they remain scoped to their conversation members.
- A production deployment should move large files to private object storage with lifecycle rules, malware scanning, and retention policy rather than growing the primary database.
