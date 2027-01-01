'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { BookOpen, Check, ImagePlus, Loader2, Pencil, Plus, Send, Trash2, X } from 'lucide-react';

type Article = {
  id: string;
  slug: string;
  locale: string;
  title: string;
  summary: string;
  body: string;
  category: string;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  readMinutes: number | null;
  keyPoints: unknown;
  seekCare: unknown;
  sourceReferences: unknown;
  status: string;
  publishedAt: string | null;
};

type Form = {
  slug: string;
  locale: string;
  title: string;
  summary: string;
  body: string;
  category: string;
  coverImageUrl: string;
  coverImageAlt: string;
  readMinutes: string;
  keyPointsText: string;
  seekCareText: string;
  sourceText: string;
};

const freshForm = (): Form => ({
  slug: '',
  locale: 'ar',
  title: '',
  summary: '',
  body: '',
  category: '',
  coverImageUrl: '',
  coverImageAlt: '',
  readMinutes: '',
  keyPointsText: '',
  seekCareText: '',
  sourceText: '',
});

const labels: Record<string, { ar: string; en: string }> = {
  DRAFT: { ar: 'مسودة', en: 'Draft' },
  IN_REVIEW: { ar: 'قيد المراجعة', en: 'In review' },
  PUBLISHED: { ar: 'منشور', en: 'Published' },
  ARCHIVED: { ar: 'مؤرشف', en: 'Archived' },
};

function toLines(value: unknown): string {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string').join('\n')
    : '';
}

function parseLines(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function AdminHealthArticles({ locale, articles }: { locale: 'ar' | 'en'; articles: Article[] }) {
  const ar = locale === 'ar';
  const router = useRouter();
  const [form, setForm] = useState(freshForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  function edit(article: Article) {
    const refs = Array.isArray(article.sourceReferences)
      ? (article.sourceReferences as Array<{ title?: string; url?: string }>)
      : [];
    setForm({
      slug: article.slug,
      locale: article.locale,
      title: article.title,
      summary: article.summary,
      body: article.body,
      category: article.category,
      coverImageUrl: article.coverImageUrl ?? '',
      coverImageAlt: article.coverImageAlt ?? '',
      readMinutes: article.readMinutes ? String(article.readMinutes) : '',
      keyPointsText: toLines(article.keyPoints),
      seekCareText: toLines(article.seekCare),
      sourceText: refs.map((source) => `${source.title ?? ''} | ${source.url ?? ''}`).join('\n'),
    });
    setEditing(article.id);
    setMessage('');
    setError('');
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setEditing(null);
    setForm(freshForm());
  }

  function parseSources() {
    return form.sourceText
      .split('\n')
      .map((row) => row.trim())
      .filter(Boolean)
      .map((row) => {
        const divider = row.indexOf('|');
        return { title: row.slice(0, divider).trim(), url: row.slice(divider + 1).trim() };
      });
  }

  async function uploadImage(file: File) {
    setUploading(true);
    setMessage('');
    setError('');
    try {
      const data = new FormData();
      data.append('file', file);
      const response = await fetch('/api/v1/admin/media', { method: 'POST', credentials: 'include', body: data });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          body?.error?.message ??
            (ar
              ? 'تعذر رفع الصورة. يمكنك لصق رابط صورة مباشر بدلًا من الرفع.'
              : 'Could not upload the image. You can paste a direct image URL instead.'),
        );
      }
      const publicPath = body?.data?.publicPath as string | undefined;
      if (!publicPath) throw new Error(ar ? 'لم يُرجع الخادم مسار الصورة.' : 'The server did not return an image path.');
      setForm((current) => ({ ...current, coverImageUrl: publicPath }));
      setMessage(ar ? 'رُفعت الصورة وربطت بالمقال. احفظ المسودة لتثبيت التغيير.' : 'Image uploaded and attached. Save the draft to persist it.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر رفع الصورة.' : 'Could not upload the image.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const readMinutes = form.readMinutes.trim() ? Number(form.readMinutes) : null;
      const keyPoints = parseLines(form.keyPointsText);
      const seekCare = parseLines(form.seekCareText);
      const payload = {
        ...(editing ? {} : { slug: form.slug, locale: form.locale }),
        title: form.title,
        summary: form.summary,
        body: form.body,
        category: form.category,
        coverImageUrl: form.coverImageUrl.trim() || null,
        coverImageAlt: form.coverImageAlt.trim() || null,
        readMinutes: readMinutes !== null && Number.isFinite(readMinutes) ? readMinutes : null,
        keyPoints: keyPoints.length ? keyPoints : null,
        seekCare: seekCare.length ? seekCare : null,
        sourceReferences: parseSources(),
      };
      const response = await fetch(editing ? `/api/v1/admin/articles/${editing}` : '/api/v1/admin/articles', {
        method: editing ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error?.message ?? (ar ? 'تعذر حفظ المقال.' : 'Could not save the article.'));
      }
      setMessage(
        editing
          ? ar
            ? 'حُفظت التعديلات. المقالات المنشورة المعدّلة تعود تلقائيًا إلى قيد المراجعة قبل النشر.'
            : 'Changes saved. Edited published articles return to review before publishing.'
          : ar
            ? 'حُفظ المقال كمسودة. راجع المحتوى ومراجعه قبل النشر.'
            : 'Article saved as a draft. Review its content and sources before publishing.',
      );
      resetForm();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ المقال.' : 'Could not save the article.');
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(article: Article, status: 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'ARCHIVED') {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const response = await fetch(`/api/v1/admin/articles/${article.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error?.message ?? (ar ? 'تعذر تحديث حالة المقال.' : 'Could not update article status.'));
      }
      setMessage(ar ? 'تم تحديث حالة المقال.' : 'Article status updated.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحديث الحالة.' : 'Could not update status.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(article: Article) {
    const confirmed = window.confirm(
      ar
        ? `حذف مقال «${article.title}» نهائيًا؟ لا يمكن التراجع عن هذا الإجراء.`
        : `Permanently delete “${article.title}”? This cannot be undone.`,
    );
    if (!confirmed) return;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const response = await fetch(`/api/v1/admin/articles/${article.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error?.message ?? (ar ? 'تعذر حذف المقال.' : 'Could not delete the article.'));
      }
      if (editing === article.id) resetForm();
      setMessage(ar ? 'حُذف المقال.' : 'Article deleted.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر حذف المقال.' : 'Could not delete the article.');
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-navy-950 outline-none transition focus:border-blue-400 disabled:bg-slate-50';
  const textareaClass =
    'w-full rounded-xl border border-slate-200 bg-white p-3 text-xs leading-7 text-navy-950 outline-none transition focus:border-blue-400';

  return (
    <div className="space-y-5">
      <form onSubmit={save} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-extrabold text-navy-950">
              {editing ? (ar ? 'تحرير المقال' : 'Edit article') : ar ? 'كتابة مقال صحي' : 'Write a health article'}
            </h2>
          </div>
          {editing ? (
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
              {ar ? 'وضع التحرير' : 'Editing'}
            </span>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-[10px] font-bold text-slate-500">
            {ar ? 'العنوان' : 'Title'}
            <input required minLength={3} maxLength={180} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} />
          </label>
          <label className="space-y-1 text-[10px] font-bold text-slate-500">
            {ar ? 'الرابط المختصر (slug)' : 'URL slug'}
            <input
              required
              disabled={!!editing}
              minLength={2}
              maxLength={180}
              dir="ltr"
              pattern="[\p{L}\p{N}]+(-[\p{L}\p{N}]+)*"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className={`${inputClass} disabled:bg-slate-50`}
              placeholder="heart-health"
            />
          </label>
          <label className="space-y-1 text-[10px] font-bold text-slate-500">
            {ar ? 'اللغة' : 'Language'}
            <select disabled={!!editing} value={form.locale} onChange={(e) => setForm({ ...form, locale: e.target.value })} className={inputClass}>
              <option value="ar">العربية</option>
              <option value="en">English</option>
            </select>
          </label>
          <label className="space-y-1 text-[10px] font-bold text-slate-500">
            {ar ? 'التصنيف' : 'Category'}
            <input required minLength={2} maxLength={80} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputClass} />
          </label>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-extrabold text-navy-950">{ar ? 'صورة الغلاف (اختياري)' : 'Cover image (optional)'}</p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadImage(file);
                }}
              />
              <button
                type="button"
                disabled={uploading || busy}
                onClick={() => fileRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 text-[10px] font-bold text-blue-700 disabled:opacity-60"
              >
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
                {ar ? 'رفع صورة' : 'Upload image'}
              </button>
              {form.coverImageUrl ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setForm({ ...form, coverImageUrl: '', coverImageAlt: '' })}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[10px] font-bold text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                  {ar ? 'إزالة الصورة' : 'Remove image'}
                </button>
              ) : null}
            </div>
          </div>
          {form.coverImageUrl ? (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={form.coverImageUrl} alt={form.coverImageAlt || form.title || ''} className="aspect-[16/9] w-full object-cover" />
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-3 text-[10px] leading-5 text-slate-500">
              {ar
                ? 'ارفع صورة (JPG/PNG/WebP) أو ألصق رابط صورة. إن لم تتوفر صورة تُستخدم صورة توضيحية افتراضية في القائمة.'
                : 'Upload an image (JPG/PNG/WebP) or paste an image URL. Without one, the listing uses a default illustrative image.'}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-[10px] font-bold text-slate-500">
              {ar ? 'رابط الصورة' : 'Image URL'}
              <input
                dir="ltr"
                maxLength={2048}
                value={form.coverImageUrl}
                onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })}
                className={inputClass}
                placeholder="/api/v1/public/media/... or https://..."
              />
            </label>
            <label className="space-y-1 text-[10px] font-bold text-slate-500">
              {ar ? 'النص البديل للصورة (Alt)' : 'Image alt text'}
              <input
                maxLength={240}
                value={form.coverImageAlt}
                onChange={(e) => setForm({ ...form, coverImageAlt: e.target.value })}
                className={inputClass}
              />
            </label>
          </div>
        </div>

        <label className="block space-y-1 text-[10px] font-bold text-slate-500">
          {ar ? 'ملخص المقال' : 'Summary'}
          <textarea required minLength={10} maxLength={500} rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className={textareaClass} />
        </label>
        <label className="block space-y-1 text-[10px] font-bold text-slate-500">
          {ar
            ? 'المحتوى — فقرات مفصولة بسطر فارغ، ويمكن إضافة عناوين فرعية بالبدء بـ ##'
            : 'Body — paragraphs separated by a blank line; optional subheadings start with ##'}
          <textarea required minLength={40} maxLength={40000} rows={10} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className={textareaClass} />
        </label>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="space-y-1 text-[10px] font-bold text-slate-500">
            {ar ? 'مدة القراءة (دقائق)' : 'Read time (minutes)'}
            <input
              type="number"
              min={1}
              max={120}
              dir="ltr"
              value={form.readMinutes}
              onChange={(e) => setForm({ ...form, readMinutes: e.target.value })}
              className={inputClass}
              placeholder="5"
            />
          </label>
          <label className="space-y-1 text-[10px] font-bold text-slate-500">
            {ar ? 'أهم النقاط — نقطة في كل سطر' : 'Key points — one per line'}
            <textarea rows={4} value={form.keyPointsText} onChange={(e) => setForm({ ...form, keyPointsText: e.target.value })} className={textareaClass} />
          </label>
          <label className="space-y-1 text-[10px] font-bold text-slate-500">
            {ar ? 'علامات تستوجب رعاية عاجلة — سطر لكل علامة' : 'Urgent care signs — one per line'}
            <textarea rows={4} value={form.seekCareText} onChange={(e) => setForm({ ...form, seekCareText: e.target.value })} className={textareaClass} />
          </label>
        </div>

        <label className="block space-y-1 text-[10px] font-bold text-slate-500">
          {ar ? 'المراجع — مرجع واحد في كل سطر بصيغة: الاسم | الرابط' : 'Sources — one per line as: title | URL'}
          <textarea required rows={3} dir="auto" value={form.sourceText} onChange={(e) => setForm({ ...form, sourceText: e.target.value })} placeholder={'WHO | https://www.who.int/'} className={textareaClass} />
        </label>

        {message ? <p role="status" className="rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-800">{message}</p> : null}
        {error ? <p role="alert" className="rounded-lg bg-red-50 p-2.5 text-xs text-red-800">{error}</p> : null}

        <div className="flex flex-wrap gap-2">
          <button disabled={busy || uploading} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-900 px-4 text-xs font-bold text-white disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {editing ? (ar ? 'حفظ التعديلات' : 'Save changes') : ar ? 'حفظ كمسودة' : 'Save draft'}
          </button>
          {editing ? (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-600"
            >
              <X className="h-4 w-4" />
              {ar ? 'إلغاء التحرير' : 'Cancel editing'}
            </button>
          ) : null}
        </div>
      </form>

      <section className="space-y-3">
        <h2 className="text-sm font-extrabold text-navy-950">{ar ? 'المقالات وإجراءات المراجعة' : 'Articles and review actions'}</h2>
        {articles.length ? (
          articles.map((article) => (
            <article key={article.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                {article.coverImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={article.coverImageUrl} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                ) : null}
                <div className="min-w-0">
                  <p className="font-bold text-navy-950">{article.title}</p>
                  <p dir="ltr" className="mt-1 truncate text-[10px] text-slate-400">/{article.slug} · {article.locale}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold">{labels[article.status]?.[ar ? 'ar' : 'en'] ?? article.status}</span>
                <button disabled={busy} onClick={() => edit(article)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[10px] font-bold">
                  <Pencil className="h-3 w-3" />
                  {ar ? 'تحرير' : 'Edit'}
                </button>
                {article.status === 'DRAFT' ? (
                  <button disabled={busy} onClick={() => setStatus(article, 'IN_REVIEW')} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-[10px] font-bold text-amber-800">
                    <Send className="h-3 w-3" />
                    {ar ? 'إرسال للمراجعة' : 'Submit for review'}
                  </button>
                ) : null}
                {article.status === 'IN_REVIEW' ? (
                  <>
                    <button disabled={busy} onClick={() => setStatus(article, 'PUBLISHED')} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-700 px-2.5 text-[10px] font-bold text-white">
                      <Check className="h-3 w-3" />
                      {ar ? 'مراجعة ونشر' : 'Review & publish'}
                    </button>
                    <button disabled={busy} onClick={() => setStatus(article, 'DRAFT')} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[10px] font-bold text-slate-600">
                      <X className="h-3 w-3" />
                      {ar ? 'إرجاع للمسودة' : 'Return to draft'}
                    </button>
                  </>
                ) : null}
                {article.status === 'PUBLISHED' ? (
                  <button disabled={busy} onClick={() => setStatus(article, 'ARCHIVED')} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[10px] font-bold text-slate-500">
                    <X className="h-3 w-3" />
                    {ar ? 'أرشفة' : 'Archive'}
                  </button>
                ) : null}
                {article.status === 'ARCHIVED' ? (
                  <button disabled={busy} onClick={() => setStatus(article, 'DRAFT')} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[10px] font-bold text-slate-600">
                    {ar ? 'استعادة كمسودة' : 'Restore as draft'}
                  </button>
                ) : null}
                {article.status === 'DRAFT' || article.status === 'ARCHIVED' ? (
                  <button disabled={busy} onClick={() => remove(article)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 text-[10px] font-bold text-red-700">
                    <Trash2 className="h-3 w-3" />
                    {ar ? 'حذف' : 'Delete'}
                  </button>
                ) : null}
              </div>
            </article>
          ))
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center text-xs text-slate-500">
            {ar ? 'لا توجد مقالات بعد.' : 'No articles yet.'}
          </p>
        )}
      </section>
      <p className="text-[10px] leading-6 text-slate-500">
        {ar
          ? 'لا يُنشر المقال قبل إرفاق مصدر واحد على الأقل وإرساله للمراجعة. المحتوى تثقيفي ولا يمثل نصيحة طبية شخصية. تعديل مقال منشور يعيده تلقائيًا إلى قيد المراجعة.'
          : 'An article cannot be published without at least one source and a review step. Content is educational, not individual medical advice. Editing a published article returns it to review automatically.'}
      </p>
    </div>
  );
}
