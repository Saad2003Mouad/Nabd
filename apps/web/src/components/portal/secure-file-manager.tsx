'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileText, Loader2, Trash2, Upload } from 'lucide-react';

type FileRow = { id: string; fileName: string; mimeType: string; sizeBytes: number; kind?: string; bucket?: string; createdAt?: string; deletable?: boolean };

type SelectOption = { value: string; labelAr: string; labelEn: string };

export function SecureFileManager({
  locale,
  endpoint,
  title,
  organizationId,
  typeField,
  typeOptions = [],
  accept = '.pdf,.jpg,.jpeg,.png,.webp,.txt,.csv,.json,.xml,.md,.doc,.docx',
  maxFileBytes = 3_500_000,
  canUpload = true,
  canDelete = true,
}: {
  locale: 'ar' | 'en';
  endpoint: string;
  title: string;
  organizationId?: string;
  typeField?: 'kind' | 'type';
  typeOptions?: SelectOption[];
  accept?: string;
  maxFileBytes?: number;
  canUpload?: boolean;
  canDelete?: boolean;
}) {
  const ar = locale === 'ar';
  const [items, setItems] = useState<FileRow[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState(typeOptions[0]?.value ?? '');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fileInputKey, setFileInputKey] = useState(0);
  const [uploadLimits, setUploadLimits] = useState<Record<string, number>>({});

  const headers = useMemo(() => organizationId ? { 'x-nabd-organization': organizationId } : undefined, [organizationId]);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(endpoint, { credentials: 'include', cache: 'no-store', headers });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message || (ar ? 'تعذر تحميل الملفات.' : 'Could not load files.'));
      const rows = (payload?.data?.items ?? []) as Array<FileRow & { file?: FileRow; type?: string }>;
      const rawLimits = payload?.data?.uploadLimits ?? { default: payload?.data?.maxUploadBytes };
      if (rawLimits && typeof rawLimits === 'object') {
        const validLimits = Object.fromEntries(Object.entries(rawLimits).filter((entry): entry is [string, number] =>
          typeof entry[1] === 'number' && Number.isSafeInteger(entry[1]) && entry[1] > 0,
        ));
        setUploadLimits(validLimits);
      }
      setItems(rows.flatMap((row) => {
        const item = row.file ?? row;
        if (!item?.id || !item.fileName || !item.mimeType) return [];
        return [{ ...item, kind: row.kind ?? row.type ?? (row.bucket === 'lab-reports' ? 'LAB_REPORT' : undefined), deletable: row.deletable ?? true }];
      }));
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحميل الملفات.' : 'Could not load files.');
    } finally {
      setLoading(false);
    }
  }, [endpoint, headers, ar]);

  useEffect(() => { void reload(); }, [reload]);

  async function upload(event: React.FormEvent) {
    event.preventDefault();
    if (!file || uploading) return;
    const fileLimit = uploadLimits[type] ?? uploadLimits.default ?? maxFileBytes;
    if (file.size > fileLimit) {
      setError(ar ? `حجم الملف يتجاوز ${Math.ceil(fileLimit / 1024 / 1024)} ميجابايت.` : `File exceeds ${Math.ceil(fileLimit / 1024 / 1024)} MB.`);
      return;
    }
    setUploading(true);
    setError('');
    setNotice('');
    try {
      const form = new FormData();
      form.append('file', file);
      if (typeField && type) form.append(typeField, type);
      const response = await fetch(endpoint, { method: 'POST', credentials: 'include', headers, body: form });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message || (ar ? 'تعذر رفع الملف.' : 'Could not upload the file.'));
      setFile(null);
      setFileInputKey((value) => value + 1);
      setNotice(ar ? 'تم رفع الملف وتخزينه بشكل خاص.' : 'File uploaded to private storage.');
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر رفع الملف.' : 'Could not upload the file.');
    } finally {
      setUploading(false);
    }
  }

  async function remove(id: string) {
    setDeleting(id);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/v1/files/${id}`, { method: 'DELETE', credentials: 'include' });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message || (ar ? 'تعذر حذف الملف.' : 'Could not delete the file.'));
      setNotice(ar ? 'تم حذف الملف.' : 'File deleted.');
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حذف الملف.' : 'Could not delete the file.');
    } finally {
      setDeleting('');
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="text-xs font-extrabold text-navy-900">{title}</h2>
      {canUpload ? <form onSubmit={upload} className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        {typeOptions.length ? (
          <select aria-label={ar ? 'تصنيف المستند' : 'Document category'} value={type} onChange={(event) => setType(event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-semibold text-navy-900">
            {typeOptions.map((option) => <option key={option.value} value={option.value}>{ar ? option.labelAr : option.labelEn}</option>)}
          </select>
        ) : null}
        <input
          key={fileInputKey}
          type="file"
          aria-label={ar ? 'اختيار ملف للرفع' : 'Choose file to upload'}
          accept={accept}
          onChange={(event) => { setFile(event.target.files?.[0] ?? null); setError(''); setNotice(''); }}
          className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-2 text-[9px] text-slate-700 file:me-2 file:rounded-lg file:border-0 file:bg-white file:px-2 file:py-1 file:text-[9px] file:font-bold file:text-navy-800"
        />
        <button type="submit" disabled={!file || uploading} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-4 text-[10px] font-bold text-white disabled:opacity-50">
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {ar ? 'رفع آمن' : 'Upload securely'}
        </button>
      </form> : null}
      {canUpload ? <p className="mt-1 text-[8px] leading-4 text-slate-600">{ar ? 'الملفات خاصة وتُنزل بعد التحقق من صلاحيتك. لا ترفع ملفًا لا تريد حفظه في سجلك.' : 'Files stay private and downloads are authorized. Only upload files you intend to store.'}</p> : null}
      {error ? <p role="alert" className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-[9px] text-rose-700">{error}</p> : null}
      {notice ? <p role="status" className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-[9px] text-emerald-700">{notice}</p> : null}

      <div className="mt-3 space-y-1.5">
        {loading ? <p className="py-2 text-center text-[9px] text-slate-600">{ar ? 'جارٍ تحميل الملفات…' : 'Loading files…'}</p> : null}
        {!loading && !items.length ? <p className="rounded-xl bg-slate-50 px-3 py-3 text-center text-[9px] text-slate-600">{ar ? 'لا توجد ملفات مرفوعة' : 'No files uploaded'}</p> : null}
        {!loading ? items.map((item) => (
          <div key={item.id} className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-100 p-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600"><FileText className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[9px] font-bold text-navy-900">{item.fileName}</p>
              <p className="text-[8px] text-slate-600">{item.kind ? `${item.kind.replaceAll('_', ' ')} · ` : ''}{(item.sizeBytes / 1024).toFixed(0)} KB · {item.mimeType}</p>
            </div>
            <a href={`/api/v1/files/${item.id}`} target="_blank" rel="noopener noreferrer" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-200 text-navy-700" aria-label={ar ? 'تنزيل الملف' : 'Download file'}><Download className="h-3.5 w-3.5" /></a>
            {canDelete && item.deletable ? <button type="button" onClick={() => void remove(item.id)} disabled={Boolean(deleting)} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-rose-100 text-rose-600 disabled:opacity-50" aria-label={ar ? 'حذف الملف' : 'Delete file'}>
              {deleting === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            </button> : null}
          </div>
        )) : null}
      </div>
    </section>
  );
}
