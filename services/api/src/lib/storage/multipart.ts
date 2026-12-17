import { HttpError } from '@nabd/auth';
import { sanitizeFileName, storageUploadLimit, validateUploadBytes, type StorageBucket } from './validation';

export async function readMultipartForm(request: Request, maxFileBytes = 15 * 1024 * 1024) {
  const maxMultipartBytes = maxFileBytes + 512 * 1024;
  const contentLengthHeader = request.headers.get('content-length');
  const contentLength = contentLengthHeader === null ? null : Number(contentLengthHeader);
  if (contentLength !== null && (!Number.isSafeInteger(contentLength) || contentLength < 0)) {
    throw new HttpError(400, 'INVALID_CONTENT_LENGTH', 'حجم الطلب غير صالح');
  }
  if (contentLength !== null && contentLength > maxMultipartBytes) {
    throw new HttpError(413, 'FILE_TOO_LARGE', 'حجم الطلب يتجاوز الحد المسموح');
  }
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    throw new HttpError(415, 'MULTIPART_REQUIRED', 'يجب إرسال الملف بصيغة multipart/form-data');
  }

  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, 'INVALID_MULTIPART', 'تعذر قراءة الملف المرفق');
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxMultipartBytes) {
        await reader.cancel();
        throw new HttpError(413, 'FILE_TOO_LARGE', 'حجم الطلب يتجاوز الحد المسموح');
      }
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let form: FormData;
  try {
    const boundedRequest = new Request(request.url, {
      method: 'POST',
      headers: { 'content-type': contentType },
      body,
    });
    form = await boundedRequest.formData();
  } catch {
    throw new HttpError(400, 'INVALID_MULTIPART', 'تعذر قراءة الملف المرفق');
  }
  const candidates = form.getAll('file');
  if (candidates.length > 1 || (candidates.length === 1 && (!(candidates[0] instanceof File) || candidates[0].size <= 0))) {
    throw new HttpError(422, 'INVALID_FILE', 'أرفق ملفًا واحدًا غير فارغ');
  }

  const file = candidates[0] instanceof File ? candidates[0] : null;
  return {
    form,
    file: file
      ? {
          fileName: sanitizeFileName(file.name),
          declaredMime: file.type,
          bytes: new Uint8Array(await file.arrayBuffer()),
        }
      : null,
  };
}

export async function readSingleFileForm(request: Request, maxFileBytes = 15 * 1024 * 1024) {
  const result = await readMultipartForm(request, maxFileBytes);
  if (!result.file) throw new HttpError(422, 'FILE_REQUIRED', 'أرفق ملفًا واحدًا غير فارغ');
  return { form: result.form, ...result.file };
}

export function readFormString(form: FormData, name: string, defaultValue = '') {
  const values = form.getAll(name);
  if (!values.length) return defaultValue;
  if (values.length !== 1 || typeof values[0] !== 'string') {
    throw new HttpError(422, 'INVALID_FORM_FIELD', 'أحد حقول النموذج غير صالح');
  }
  return values[0];
}

export function validateFormFile(
  file: { bytes: Uint8Array; declaredMime: string },
  bucket: StorageBucket | 'message-attachment',
  maxBytes = bucket === 'message-attachment' ? 3_500_000 : storageUploadLimit(bucket),
) {
  if (file.bytes.byteLength > maxBytes) {
    throw new HttpError(413, 'FILE_TOO_LARGE', `حجم الملف يتجاوز ${Math.ceil(maxBytes / 1024 / 1024)} ميجابايت`);
  }
  return validateUploadBytes({ ...file, bucket });
}
