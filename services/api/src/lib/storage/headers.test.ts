import assert from 'node:assert/strict';
import test from 'node:test';
import { privateDownloadHeaders } from './headers';

test('private downloads are attachments with no-store and content sniffing disabled', () => {
  const headers = privateDownloadHeaders({ fileName: 'تقارير/زيارة.pdf', mimeType: 'application/pdf', sizeBytes: 128 });
  assert.equal(headers.get('cache-control'), 'private, no-store, max-age=0');
  assert.equal(headers.get('pragma'), 'no-cache');
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.match(headers.get('content-disposition') ?? '', /^attachment;/);
  assert.match(headers.get('content-disposition') ?? '', /filename\*=UTF-8''/);
  assert.equal(headers.get('content-type'), 'application/pdf');
  assert.equal(headers.get('content-length'), '128');
});

test('untrusted stored MIME values are downloaded as binary and unsafe names are sanitized', () => {
  const headers = privateDownloadHeaders({ fileName: '..\\..\\a\r\n.html', mimeType: 'text/html', sizeBytes: -1 });
  assert.equal(headers.get('content-type'), 'application/octet-stream');
  assert.equal(headers.get('content-length'), null);
  assert.match(headers.get('content-disposition') ?? '', /filename="a\.html"/);
  assert.doesNotMatch(headers.get('content-disposition') ?? '', /\r|\n/);
});
