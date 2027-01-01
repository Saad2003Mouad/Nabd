import Link from 'next/link';
import { Search, ShieldCheck } from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { EmptyState, PageHeader, Panel } from '@/components/portal/ui';

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function auditHref(page: number, query: string) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (page > 1) params.set('page', String(page));
  const search = params.toString();
  return search ? `/admin/audit?${search}` : '/admin/audit';
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  await requireAdmin('/admin/audit', 'platform:audit');

  const params = await searchParams;
  const query = (first(params.q) ?? '').trim().slice(0, 100);
  const requestedPage = Number.parseInt(first(params.page) ?? '1', 10);
  const page = Number.isFinite(requestedPage) ? Math.max(1, requestedPage) : 1;
  const pageSize = 30;
  const where = query
    ? {
        OR: [
          { action: { contains: query, mode: 'insensitive' as const } },
          { entity: { contains: query, mode: 'insensitive' as const } },
          { entityId: { contains: query, mode: 'insensitive' as const } },
        ],
      }
    : {};

  const [events, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        action: true,
        entity: true,
        entityId: true,
        createdAt: true,
        actor: { select: { name: true } },
        organization: { select: { name: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'سجل التدقيق' : 'Audit log'}
        subtitle={ar ? 'أحداث مسجلة من قاعدة البيانات لهوية المنفذ والكيان والوقت.' : 'Persisted events with the acting user, affected record, and timestamp.'}
        action={
          <span className="inline-flex h-9 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-[10px] font-bold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            {ar ? 'سجل فعلي' : 'Live records'}
          </span>
        }
      />

      <Panel>
        <form action="/admin/audit" className="flex flex-wrap gap-2">
          <label className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              name="q"
              defaultValue={query}
              placeholder={ar ? 'ابحث بالإجراء أو نوع السجل أو رقمه' : 'Search action, record type, or ID'}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white ps-9 pe-3 text-[11px] text-navy-900 outline-none focus:border-blue-400"
            />
          </label>
          <button type="submit" className="h-10 rounded-xl bg-navy-900 px-4 text-[10px] font-bold text-white">
            {ar ? 'بحث' : 'Search'}
          </button>
          {query ? <Link href="/admin/audit" className="inline-flex h-10 items-center rounded-xl border border-slate-200 px-4 text-[10px] font-bold text-slate-600">{ar ? 'مسح' : 'Clear'}</Link> : null}
        </form>
      </Panel>

      <Panel title={ar ? `${total} حدث مسجل` : `${total} recorded events`}>
        {events.length ? (
          <div className="divide-y divide-slate-100">
            {events.map((event) => (
              <article key={event.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
                <span className="h-2 w-2 shrink-0 rounded-full bg-blue-500" aria-hidden />
                <div className="min-w-[180px] flex-1">
                  <p className="break-words text-[11px] font-bold text-navy-900" dir="ltr">
                    {event.action.replaceAll('.', ' · ').replaceAll('_', ' ')}
                  </p>
                  <p className="mt-1 text-[9px] text-slate-500">
                    {event.actor?.name ?? (ar ? 'النظام' : 'System')}
                    {event.organization ? ` · ${event.organization.name}` : ''}
                  </p>
                </div>
                <div className="text-[9px] text-slate-500">
                  <span className="font-semibold text-navy-800">{event.entity}</span>
                  {event.entityId ? <span className="ms-2 font-mono text-slate-400" dir="ltr">{event.entityId}</span> : null}
                </div>
                <time className="w-full text-[8px] text-slate-400 sm:w-auto" dateTime={event.createdAt.toISOString()}>
                  {formatDateInZone(event.createdAt, 'Asia/Aden', locale)}
                </time>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5" />}
            title={ar ? 'لا توجد أحداث مطابقة' : 'No matching events'}
            body={ar ? 'تظهر هنا الأحداث التي سجلتها عمليات المنصة.' : 'Platform actions appear here after they are written to the audit log.'}
          />
        )}
      </Panel>

      {total > pageSize ? (
        <div className="flex items-center justify-between gap-3 text-[10px]">
          <Link href={auditHref(Math.max(1, page - 1), query)} aria-disabled={page <= 1} className={`rounded-lg border border-slate-200 px-3 py-2 font-bold ${page <= 1 ? 'pointer-events-none opacity-40' : 'text-navy-800'}`}>
            {ar ? 'السابق' : 'Previous'}
          </Link>
          <span className="text-slate-400">{ar ? `صفحة ${Math.min(page, pages)} من ${pages}` : `Page ${Math.min(page, pages)} of ${pages}`}</span>
          <Link href={auditHref(Math.min(pages, page + 1), query)} aria-disabled={page >= pages} className={`rounded-lg border border-slate-200 px-3 py-2 font-bold ${page >= pages ? 'pointer-events-none opacity-40' : 'text-navy-800'}`}>
            {ar ? 'التالي' : 'Next'}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
