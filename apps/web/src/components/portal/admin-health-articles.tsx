'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BookOpen, Check, Loader2, Pencil, Plus, Send, X } from 'lucide-react';

type Article = {
  id: string;
  slug: string;
  locale: string;
  title: string;
  summary: string;
  body: string;
  category: string;
  sourceReferences: unknown;
  status: string;
  publishedAt: string | null;
};

type Form = Omit<Article, 'id' | 'status' | 'publishedAt' | 'sourceReferences'> & { sourceText: string };
const freshForm = (): Form => ({ slug: '', locale: 'ar', title: '', summary: '', body: '', category: '', sourceText: '' });
const labels: Record<string, { ar: string; en: string }> = {
  DRAFT: { ar: 'مسودة', en: 'Draft' }, IN_REVIEW: { ar: 'قيد المراجعة', en: 'In review' }, PUBLISHED: { ar: 'منشور', en: 'Published' }, ARCHIVED: { ar: 'مؤرشف', en: 'Archived' },
};

export function AdminHealthArticles({ locale, articles }: { locale: 'ar' | 'en'; articles: Article[] }) {
  const ar = locale === 'ar';
  const router = useRouter();
  const [form, setForm] = useState(freshForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function edit(article: Article) {
    const refs = Array.isArray(article.sourceReferences) ? article.sourceReferences as Array<{ title?: string; url?: string }> : [];
    setForm({ slug: article.slug, locale: article.locale, title: article.title, summary: article.summary, body: article.body, category: article.category, sourceText: refs.map((source) => `${source.title ?? ''} | ${source.url ?? ''}`).join('\n') });
    setEditing(article.id);
    setMessage(''); setError('');
  }

  function parseSources() {
    return form.sourceText.split('\n').map((row) => row.trim()).filter(Boolean).map((row) => {
      const divider = row.indexOf('|');
      return { title: row.slice(0, divider).trim(), url: row.slice(divider + 1).trim() };
    });
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(''); setError('');
    try {
      const payload = { ...form, sourceReferences: parseSources() };
      const response = await fetch(editing ? `/api/v1/admin/articles/${editing}` : '/api/v1/admin/articles', {
        method: editing ? 'PATCH' : 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message ?? (ar ? 'تعذر حفظ المقال.' : 'Could not save the article.'));
      setMessage(ar ? 'حُفظ المقال كمسودة. راجع المحتوى ومراجعه قبل النشر.' : 'Article saved as a draft. Review its content and sources before publishing.');
      setForm(freshForm()); setEditing(null); router.refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : ar ? 'تعذر حفظ المقال.' : 'Could not save the article.'); }
    finally { setBusy(false); }
  }

  async function setStatus(article: Article, status: 'IN_REVIEW' | 'PUBLISHED' | 'ARCHIVED') {
    setBusy(true); setMessage(''); setError('');
    try {
      const response = await fetch(`/api/v1/admin/articles/${article.id}`, { method: 'PATCH', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ status }) });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message ?? (ar ? 'تعذر تحديث حالة المقال.' : 'Could not update article status.'));
      setMessage(ar ? 'تم تحديث حالة المقال.' : 'Article status updated.'); router.refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : ar ? 'تعذر تحديث الحالة.' : 'Could not update status.'); }
    finally { setBusy(false); }
  }

  const inputClass = 'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-navy-950 outline-none focus:border-red-400';
  return <div className="space-y-5">
    <form onSubmit={save} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-red-600" /><h2 className="text-sm font-extrabold text-navy-950">{editing ? (ar ? 'تحرير المقال' : 'Edit article') : (ar ? 'كتابة مقال صحي' : 'Write a health article')}</h2></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-[10px] font-bold text-slate-500">{ar ? 'العنوان' : 'Title'}<input required minLength={3} maxLength={180} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} /></label>
        <label className="space-y-1 text-[10px] font-bold text-slate-500">{ar ? 'الرابط المختصر (slug)' : 'URL slug'}<input required disabled={!!editing} minLength={2} maxLength={180} dir="ltr" pattern="[\p{L}\p{N}]+(-[\p{L}\p{N}]+)*" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className={`${inputClass} disabled:bg-slate-50`} placeholder="heart-health" /></label>
        <label className="space-y-1 text-[10px] font-bold text-slate-500">{ar ? 'اللغة' : 'Language'}<select disabled={!!editing} value={form.locale} onChange={(e) => setForm({ ...form, locale: e.target.value })} className={inputClass}><option value="ar">العربية</option><option value="en">English</option></select></label>
        <label className="space-y-1 text-[10px] font-bold text-slate-500">{ar ? 'التصنيف' : 'Category'}<input required minLength={2} maxLength={80} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputClass} /></label>
      </div>
      <label className="block space-y-1 text-[10px] font-bold text-slate-500">{ar ? 'ملخص المقال' : 'Summary'}<textarea required minLength={10} maxLength={500} rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="w-full rounded-xl border border-slate-200 p-3 text-xs leading-6 outline-none focus:border-red-400" /></label>
      <label className="block space-y-1 text-[10px] font-bold text-slate-500">{ar ? 'المحتوى (نص بفقرات)' : 'Body (plain text paragraphs)'}<textarea required minLength={40} maxLength={40000} rows={9} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="w-full rounded-xl border border-slate-200 p-3 text-xs leading-7 outline-none focus:border-red-400" /></label>
      <label className="block space-y-1 text-[10px] font-bold text-slate-500">{ar ? 'المراجع — مرجع واحد في كل سطر بصيغة: الاسم | الرابط' : 'Sources — one per line as: title | URL'}<textarea required rows={3} dir="auto" value={form.sourceText} onChange={(e) => setForm({ ...form, sourceText: e.target.value })} placeholder={'WHO | https://www.who.int/'} className="w-full rounded-xl border border-slate-200 p-3 text-xs leading-6 outline-none focus:border-red-400" /></label>
      {message ? <p role="status" className="rounded-lg bg-emerald-50 p-2 text-xs text-emerald-800">{message}</p> : null}
      {error ? <p role="alert" className="rounded-lg bg-red-50 p-2 text-xs text-red-800">{error}</p> : null}
      <div className="flex flex-wrap gap-2"><button disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-900 px-4 text-xs font-bold text-white disabled:opacity-60">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{ar ? 'حفظ كمسودة' : 'Save draft'}</button>{editing ? <button type="button" onClick={() => { setEditing(null); setForm(freshForm()); }} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-600"><X className="h-4 w-4" />{ar ? 'إلغاء التحرير' : 'Cancel editing'}</button> : null}</div>
    </form>

    <section className="space-y-3">
      <h2 className="text-sm font-extrabold text-navy-950">{ar ? 'المقالات وإجراءات المراجعة' : 'Articles and review actions'}</h2>
      {articles.length ? articles.map((article) => <article key={article.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0"><p className="font-bold text-navy-950">{article.title}</p><p dir="ltr" className="mt-1 truncate text-[10px] text-slate-400">/{article.slug} · {article.locale}</p></div>
        <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold">{labels[article.status]?.[ar ? 'ar' : 'en'] ?? article.status}</span><button disabled={busy} onClick={() => edit(article)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[10px] font-bold"><Pencil className="h-3 w-3" />{ar ? 'تحرير' : 'Edit'}</button>{article.status === 'DRAFT' ? <button disabled={busy} onClick={() => setStatus(article, 'IN_REVIEW')} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-[10px] font-bold text-amber-800"><Send className="h-3 w-3" />{ar ? 'إرسال للمراجعة' : 'Submit for review'}</button> : null}{article.status === 'IN_REVIEW' ? <button disabled={busy} onClick={() => setStatus(article, 'PUBLISHED')} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-700 px-2.5 text-[10px] font-bold text-white"><Check className="h-3 w-3" />{ar ? 'مراجعة ونشر' : 'Review & publish'}</button> : null}{article.status === 'PUBLISHED' ? <button disabled={busy} onClick={() => setStatus(article, 'ARCHIVED')} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[10px] font-bold text-slate-500"><X className="h-3 w-3" />{ar ? 'أرشفة' : 'Archive'}</button> : null}</div>
      </article>) : <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center text-xs text-slate-500">{ar ? 'لا توجد مقالات بعد.' : 'No articles yet.'}</p>}
    </section>
    <p className="text-[10px] leading-6 text-slate-500">{ar ? 'لا يُنشر المقال قبل إرفاق مصدر واحد على الأقل وإرساله للمراجعة. المحتوى تثقيفي ولا يمثل نصيحة طبية شخصية.' : 'An article cannot be published without at least one source and a review step. Content is educational, not individual medical advice.'}</p>
  </div>;
}
