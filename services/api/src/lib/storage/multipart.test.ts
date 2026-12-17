import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpError } from '@nabd/auth';
import { readSingleFileForm } from './multipart';

test('reads one bounded multipart file and sanitizes its client filename', async () => {
  const form = new FormData();
  form.append('file', new Blob([new TextEncoder().encode('%PDF-1.7\n%%EOF')], { type: 'application/pdf' }), '..\\report.pdf');
  const request = new Request('https://nabd.invalid/api/upload', { method: 'POST', body: form });
  const result = await readSingleFileForm(request, 1024);
  assert.equal(result.fileName, 'report.pdf');
  assert.equal(result.bytes.byteLength, 14);
});

test('enforces the multipart body cap even when content-length is absent', async () => {
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(600 * 1024)], { type: 'application/pdf' }), 'large.pdf');
  const request = new Request('https://nabd.invalid/api/upload', { method: 'POST', body: form });
  assert.equal(request.headers.get('content-length'), null);
  await assert.rejects(() => readSingleFileForm(request, 1024), (error: unknown) =>
    error instanceof HttpError && error.code === 'FILE_TOO_LARGE' && error.status === 413,
  );
});
