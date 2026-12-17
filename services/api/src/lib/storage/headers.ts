import { sanitizeFileName } from './validation';

const SAFE_DOWNLOAD_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/json',
  'application/xml',
  'text/xml',
  'text/plain',
  'text/csv',
  'text/markdown',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function encodeRfc5987(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export function privateDownloadHeaders(file: { fileName: string; mimeType: string; sizeBytes: number }) {
  const fileName = sanitizeFileName(file.fileName);
  const asciiFileName = fileName.replace(/[^\x20-\x7e]|["\\;]/g, '_').slice(0, 120) || 'download';
  const contentType = SAFE_DOWNLOAD_MIME_TYPES.has(file.mimeType) ? file.mimeType : 'application/octet-stream';
  const headers = new Headers({
    'cache-control': 'private, no-store, max-age=0',
    'content-disposition': `attachment; filename="${asciiFileName}"; filename*=UTF-8''${encodeRfc5987(fileName)}`,
    'content-type': contentType,
    'content-security-policy': "default-src 'none'; sandbox",
    'pragma': 'no-cache',
    'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
  });
  if (Number.isSafeInteger(file.sizeBytes) && file.sizeBytes >= 0) {
    headers.set('content-length', String(file.sizeBytes));
  }
  return headers;
}
