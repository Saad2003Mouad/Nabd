import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpError } from '@nabd/auth';
import { DEFAULT_API_UPLOAD_LIMIT, sanitizeFileName, storageUploadLimit, validateUploadBytes } from './validation';

function expectHttpError(fn: () => unknown, code: string, status: number) {
  assert.throws(fn, (error: unknown) => error instanceof HttpError && error.code === code && error.status === status);
}

test('accepts a PDF whose bytes match the declared MIME type', () => {
  const result = validateUploadBytes({
    bytes: new TextEncoder().encode('%PDF-1.7\nNABD test\n%%EOF'),
    declaredMime: 'application/pdf',
    bucket: 'patient-documents',
  });
  assert.equal(result.mimeType, 'application/pdf');
  assert.equal(result.isPublic, false);
});

test('accepts only raster image types in the public media bucket', () => {
  const result = validateUploadBytes({
    bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    declaredMime: 'image/png',
    bucket: 'public-media',
  });
  assert.equal(result.mimeType, 'image/png');
  assert.equal(result.isPublic, true);
  expectHttpError(() => validateUploadBytes({
    bytes: new TextEncoder().encode('%PDF-1.7\n%%EOF'),
    declaredMime: 'application/pdf',
    bucket: 'public-media',
  }), 'FILE_TYPE_NOT_ALLOWED', 415);
});

test('rejects empty, oversized, disguised, and MIME-mismatched content', () => {
  expectHttpError(() => validateUploadBytes({ bytes: new Uint8Array(), declaredMime: 'application/pdf', bucket: 'patient-documents' }), 'EMPTY_FILE', 422);
  expectHttpError(() => validateUploadBytes({ bytes: new Uint8Array(10 * 1024 * 1024 + 1), declaredMime: 'application/pdf', bucket: 'patient-documents' }), 'FILE_TOO_LARGE', 413);
  expectHttpError(() => validateUploadBytes({ bytes: new TextEncoder().encode('<!doctype html><html>bad</html>'), declaredMime: 'text/plain', bucket: 'patient-documents' }), 'FILE_TYPE_NOT_ALLOWED', 415);
  expectHttpError(() => validateUploadBytes({ bytes: new TextEncoder().encode('%PDF-1.7\n%%EOF'), declaredMime: 'image/png', bucket: 'patient-documents' }), 'FILE_CONTENT_MISMATCH', 415);
});

test('rejects XML external-entity declarations and malformed JSON', () => {
  expectHttpError(() => validateUploadBytes({ bytes: new TextEncoder().encode('<!DOCTYPE x [<!ENTITY e SYSTEM "file:///etc/passwd">]><x>&e;</x>'), declaredMime: 'application/xml', bucket: 'patient-documents' }), 'FILE_TYPE_NOT_ALLOWED', 415);
  expectHttpError(() => validateUploadBytes({ bytes: new TextEncoder().encode('{broken'), declaredMime: 'application/json', bucket: 'patient-documents' }), 'FILE_TYPE_NOT_ALLOWED', 415);
});

test('strips path components and unsafe control characters from display names', () => {
  assert.equal(sanitizeFileName('C:\\fakepath\\..\\visit-report.pdf'), 'visit-report.pdf');
  assert.equal(sanitizeFileName('notes\u0000.txt'), 'notes.txt');
  expectHttpError(() => sanitizeFileName('..'), 'INVALID_FILE_NAME', 422);
});

test('keeps the default API limit below Vercel ingress and clamps overrides to bucket policy', () => {
  assert.equal(storageUploadLimit('lab-reports', undefined), DEFAULT_API_UPLOAD_LIMIT);
  assert.equal(storageUploadLimit('lab-reports', '15728640'), 15 * 1024 * 1024);
  assert.equal(storageUploadLimit('patient-documents', '15728640'), 10 * 1024 * 1024);
  expectHttpError(() => storageUploadLimit('patient-documents', 'not-a-size'), 'STORAGE_UPLOAD_LIMIT_INVALID', 503);
});
