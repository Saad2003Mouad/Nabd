import { HttpError } from '@nabd/auth';

export type StorageBucket =
  | 'patient-documents'
  | 'lab-reports'
  | 'doctor-verification'
  | 'organization-documents'
  | 'public-media';

export type FilePolicy = {
  maxBytes: number;
  mimeTypes: ReadonlySet<string>;
  isPublic: boolean;
};

const CLINICAL_DOCUMENT_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
  'text/csv',
  'text/markdown',
  'application/json',
  'application/xml',
  'text/xml',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export const FILE_POLICIES: Record<StorageBucket, FilePolicy> = {
  'patient-documents': { maxBytes: 10 * 1024 * 1024, mimeTypes: CLINICAL_DOCUMENT_TYPES, isPublic: false },
  'lab-reports': { maxBytes: 15 * 1024 * 1024, mimeTypes: CLINICAL_DOCUMENT_TYPES, isPublic: false },
  'doctor-verification': { maxBytes: 10 * 1024 * 1024, mimeTypes: new Set([...CLINICAL_DOCUMENT_TYPES].filter((type) => type !== 'text/csv' && type !== 'text/markdown' && type !== 'application/json' && type !== 'application/xml' && type !== 'text/xml')), isPublic: false },
  'organization-documents': { maxBytes: 10 * 1024 * 1024, mimeTypes: new Set([...CLINICAL_DOCUMENT_TYPES].filter((type) => type !== 'text/csv' && type !== 'text/markdown' && type !== 'application/json' && type !== 'application/xml' && type !== 'text/xml')), isPublic: false },
  'public-media': { maxBytes: 5 * 1024 * 1024, mimeTypes: new Set(['image/jpeg', 'image/png', 'image/webp']), isPublic: true },
};

export const MESSAGE_ATTACHMENT_POLICY: FilePolicy = {
  maxBytes: 3_500_000,
  mimeTypes: CLINICAL_DOCUMENT_TYPES,
  isPublic: false,
};

/** Keep the API request below Vercel's default 4.5 MB payload cap, including multipart framing. */
export const DEFAULT_API_UPLOAD_LIMIT = 3_500_000;

export function storageUploadLimit(bucket: StorageBucket, configuredLimit = process.env.NABD_STORAGE_MAX_UPLOAD_BYTES) {
  const requested = configuredLimit === undefined || configuredLimit.trim() === ''
    ? DEFAULT_API_UPLOAD_LIMIT
    : Number(configuredLimit);
  if (!Number.isSafeInteger(requested) || requested <= 0) {
    throw new HttpError(503, 'STORAGE_UPLOAD_LIMIT_INVALID', 'إعداد الحد الأقصى لرفع الملفات غير صالح');
  }
  return Math.min(FILE_POLICIES[bucket].maxBytes, requested);
}

export function sanitizeFileName(input: string) {
  const lastPathPart = input.split(/[\\/]/).at(-1) ?? '';
  const safe = lastPathPart
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .replace(/[<>:"|?*]/g, '_')
    .trim()
    .replace(/^\.+$/, '')
    .slice(0, 180);

  if (!safe || safe === '.' || safe === '..') {
    throw new HttpError(422, 'INVALID_FILE_NAME', 'اسم الملف غير صالح');
  }
  return safe;
}

function startsWith(bytes: Uint8Array, signature: number[]) {
  return signature.every((value, index) => bytes[index] === value);
}

function includesAscii(bytes: Uint8Array, text: string) {
  const needle = new TextEncoder().encode(text);
  outer: for (let i = 0; i <= bytes.length - needle.length; i += 1) {
    for (let j = 0; j < needle.length; j += 1) {
      if (bytes[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
}

function sniffTextMime(bytes: Uint8Array, declaredMime: string) {
  if (!bytes.length || bytes.some((byte) => byte === 0)) return null;
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).trimStart();
  } catch {
    return null;
  }

  if (/^<!doctype\s+html|^<html\b/i.test(text)) return null;
  if (declaredMime === 'application/json') {
    try {
      JSON.parse(text);
      return 'application/json';
    } catch {
      return null;
    }
  }
  if (declaredMime === 'application/xml' || declaredMime === 'text/xml') {
    if (!text.startsWith('<') || /<!doctype|<!entity/i.test(text)) return null;
    return declaredMime;
  }
  if (declaredMime === 'text/csv') {
    return text.includes(',') && text.includes('\n') ? 'text/csv' : null;
  }
  if (declaredMime === 'text/markdown') return 'text/markdown';
  return 'text/plain';
}

export function detectFileMime(bytes: Uint8Array, declaredMime: string) {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'application/pdf';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (
    bytes.length >= 12 &&
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  ) return 'image/webp';
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return 'application/msword';
  if (
    startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) &&
    includesAscii(bytes, '[Content_Types].xml') &&
    includesAscii(bytes, 'word/document.xml')
  ) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  return sniffTextMime(bytes, declaredMime);
}

export function validateUploadBytes(input: {
  bytes: Uint8Array;
  declaredMime: string;
  bucket: StorageBucket | 'message-attachment';
}) {
  const policy = input.bucket === 'message-attachment' ? MESSAGE_ATTACHMENT_POLICY : FILE_POLICIES[input.bucket];
  if (!input.bytes.length) throw new HttpError(422, 'EMPTY_FILE', 'الملف فارغ');
  if (input.bytes.byteLength > policy.maxBytes) {
    throw new HttpError(413, 'FILE_TOO_LARGE', `حجم الملف يتجاوز ${Math.floor(policy.maxBytes / 1024 / 1024)} ميجابايت`);
  }

  const declaredMime = input.declaredMime.trim().toLowerCase().split(';')[0] ?? '';
  const actualMime = detectFileMime(input.bytes, declaredMime);
  if (!actualMime || !policy.mimeTypes.has(actualMime)) {
    throw new HttpError(415, 'FILE_TYPE_NOT_ALLOWED', 'نوع الملف أو محتواه غير مدعوم');
  }
  if (
    declaredMime &&
    declaredMime !== 'application/octet-stream' &&
    declaredMime !== actualMime &&
    !(declaredMime.startsWith('text/') && actualMime.startsWith('text/'))
  ) {
    throw new HttpError(415, 'FILE_CONTENT_MISMATCH', 'محتوى الملف لا يطابق نوعه المعلن');
  }
  return { mimeType: actualMime, maxBytes: policy.maxBytes, isPublic: policy.isPublic };
}

export function extensionForMime(mimeType: string) {
  const extensionByMime: Record<string, string> = {
    'application/pdf': 'pdf',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'text/plain': 'txt',
    'text/csv': 'csv',
    'text/markdown': 'md',
    'application/json': 'json',
    'application/xml': 'xml',
    'text/xml': 'xml',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  };
  return extensionByMime[mimeType] ?? 'bin';
}
