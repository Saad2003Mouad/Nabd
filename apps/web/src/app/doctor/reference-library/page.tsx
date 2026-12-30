import Link from 'next/link';
import { AlertTriangle, BookOpen, FileText, Lock, Search, ShieldCheck } from 'lucide-react';
import { prisma } from '@nabd/db';
import { listReferenceDocuments, searchApprovedReferenceSections } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { EmptyState, PageHeader, Panel, StatCard } from '@/components/portal/ui';

type SearchParams = Record<string, string | string[] | undefined>;
function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function DoctorReferenceLibraryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  await requireDoctor('/doctor/reference-library');

  const params = await searchParams;
  const query = (first(params.q) ?? '').trim().slice(0, 120);
  const selectedDocId = (first(params.doc) ?? '').trim() || null;

  const [{ operational, blocked }, search] = await Promise.all([
    listReferenceDocuments(prisma),
    query.length >= 2
      ? searchApprovedReferenceSections(prisma, query, { limit: 15, documentId: selectedDocId })
      : Promise.resolve(null),
  ]);

  const totalOcrPending = [...operational, ...blocked].reduce((sum, item) => sum + item.ocrPendingCount, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'مكتبة المراجع الطبية المعتمدة' : 'Medical Reference Library'}
        subtitle={
          ar
            ? 'بحث نصي كامل (PostgreSQL FTS) مع إسناد المصدر والصفحة، وتطبيق صارم لتراخيص الاستخدام التشغيلي.'
            : 'Full-text search with exact page & source citations, strictly gated by source operational licence compliance.'
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label={ar ? 'مراجع مسموح بتشغيلها' : 'Operationally licensed docs'} value={operational.length} tone="emerald" icon={<ShieldCheck className="h-4 w-4" />} />
        <StatCard label={ar ? 'محجوبة بالترخيص / المراجعة' : 'Blocked by licence / review'} value={blocked.length} tone="amber" icon={<Lock className="h-4 w-4" />} />
        <StatCard label={ar ? 'صفحات بانتظار OCR' : 'Pages queued for OCR'} value={totalOcrPending} tone="slate" icon={<FileText className="h-4 w-4" />} />
      </div>

      <Panel>
        <form action="/doctor/reference-library" className="flex flex-wrap gap-2">
          <label className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-600" />
            <input
              name="q"
              defaultValue={query}
              placeholder={ar ? 'ابحث في المراجع والأدلة الطبية (مثال: hypertension، amoxicillin)...' : 'Search approved medical references and guidelines...'}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 ps-9 pe-3 text-[11px] outline-none focus:border-blue-400 focus:bg-white"
            />
          </label>
          <button type="submit" className="h-10 rounded-xl bg-navy-900 px-4 text-xs font-bold text-white">
            {ar ? 'بحث في المراجع' : 'Search library'}
          </button>
          {query ? (
            <Link href="/doctor/reference-library" className="inline-flex h-10 items-center rounded-xl border border-slate-200 px-3 text-[11px] font-bold text-slate-600">
              {ar ? 'مسح' : 'Clear'}
            </Link>
          ) : null}
        </form>
      </Panel>

      {search ? (
        <Panel title={ar ? `نتائج البحث (${search.hits.length})` : `Search results (${search.hits.length})`}>
          <p className="mb-3 text-[10px] text-slate-600">{search.notice}</p>
          {search.hits.length ? (
            <div className="space-y-3">
              {search.hits.map((hit) => (
                <article key={hit.sectionId} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-navy-900">
                      {hit.documentTitle} {hit.sectionTitle ? `— ${hit.sectionTitle}` : ''}
                    </h3>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[9px] font-bold text-emerald-800">
                      {hit.pageNumber ? (ar ? `ص ${hit.pageNumber}` : `p. ${hit.pageNumber}`) : hit.sectionCode} · {hit.licenseIdentifier ?? 'APPROVED'}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-[11px] leading-6 text-slate-700" dir={hit.rtl ? 'rtl' : 'ltr'}>
                    {hit.snippet}
                  </p>
                  <p className="mt-2 text-[9px] text-slate-600">
                    {hit.sourceName} {hit.sourceVersion ? `(${hit.sourceVersion})` : ''} · {hit.sourceLocator || hit.sectionCode}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title={ar ? 'لا توجد مقاطع متاحة للتشغيل مطابقة' : 'No operationally licensed citations found'}
              body={search.notice}
            />
          )}
        </Panel>
      ) : null}

      <Panel title={ar ? 'فهرس المراجع المسجلة وحالة التراخيص' : 'Cataloged medical sources & licence status'}>
        {[...operational, ...blocked].length ? (
          <div className="space-y-2.5">
            {[...operational, ...blocked].map((doc) => (
              <div key={doc.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-100 p-3.5 text-[11px]">
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold text-navy-900">{doc.title}</p>
                  <p className="mt-0.5 text-[10px] text-slate-600">
                    {doc.sourceName} {doc.sourceVersion ? `· ${doc.sourceVersion}` : ''} · {doc.recordCount} {ar ? 'سجل' : 'records'}
                    {doc.ocrPendingCount ? ` · ${doc.ocrPendingCount} ${ar ? 'بانتظار OCR' : 'OCR pending'}` : ''}
                  </p>
                  {!doc.operationalUseAllowed ? (
                    <p className="mt-1 flex items-center gap-1 text-[10px] text-amber-800">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      {doc.restrictionReason}
                    </p>
                  ) : null}
                </div>
                <span className={doc.operationalUseAllowed ? 'rounded-full bg-emerald-100 px-2.5 py-0.5 text-[9px] font-bold text-emerald-800' : 'rounded-full bg-rose-100 px-2.5 py-0.5 text-[9px] font-bold text-rose-800'}>
                  {doc.operationalUseAllowed ? (ar ? 'متاح للاسترجاع السريري' : 'OPERATIONAL') : (ar ? 'محجوب تشغيليًا' : 'BLOCKED')}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon={<BookOpen className="h-5 w-5" />} title={ar ? 'المكتبة فارغة' : 'No cataloged sources'} body={ar ? 'لم يتم استيراد مراجع طبية بعد.' : 'No reference documents have been imported yet.'} />
        )}
      </Panel>
    </div>
  );
}
