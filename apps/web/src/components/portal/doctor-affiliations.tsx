'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';

type AffiliationItem = {
  id: string;
  status: string;
  employmentType: string | null;
  requestMessage: string | null;
  decisionNote: string | null;
  createdAt: string;
  organization: {
    id: string;
    name: string;
    slug: string;
    type: string;
    city: string | null;
    timezone: string;
    status: string;
    isPublished: boolean;
  };
  branch: { id: string; name: string; city: string | null; address: string | null } | null;
  authorizedServices: Array<{
    id: string;
    serviceId: string;
    service: {
      id: string;
      code: string;
      name: string;
      durationMinutes: number;
      price: number;
      currency: string;
      isActive: boolean;
      isBookable: boolean;
    };
  }>;
};

type OrgResult = {
  id: string;
  name: string;
  type: string;
  city: string | null;
  branches: Array<{ id: string; name: string; city: string | null; address: string | null }>;
};

const STATUS_COPY: Record<string, { ar: string; en: string; tone: string }> = {
  REQUESTED: { ar: 'طلبك قيد مراجعة المؤسسة', en: 'Request pending organization review', tone: 'bg-amber-50 text-amber-800' },
  INVITED: { ar: 'دعوة من المؤسسة بانتظار موافقتك', en: 'Organization invitation awaiting your consent', tone: 'bg-blue-50 text-blue-800' },
  PENDING_VERIFICATION: { ar: 'بانتظار استكمال التوثيق', en: 'Pending verification requirements', tone: 'bg-amber-50 text-amber-800' },
  ACTIVE: { ar: 'ارتباط نشط', en: 'Active affiliation', tone: 'bg-emerald-50 text-emerald-800' },
  SUSPENDED: { ar: 'موقوف مؤقتًا من المؤسسة', en: 'Suspended by organization', tone: 'bg-rose-50 text-rose-700' },
  REJECTED: { ar: 'مرفوض', en: 'Declined', tone: 'bg-slate-100 text-slate-600' },
  ENDED: { ar: 'منتهي', en: 'Ended', tone: 'bg-slate-100 text-slate-600' },
};

export function DoctorAffiliations({ locale, items }: { locale: Locale; items: AffiliationItem[] }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [actionNote, setActionNote] = useState<Record<string, string>>({});
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<OrgResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [selected, setSelected] = useState<{ organization: OrgResult; branch: OrgResult['branches'][number] } | null>(null);
  const [requestMessage, setRequestMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const active = items.filter((item) => ['ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED'].includes(item.status));
  const invitations = items.filter((item) => item.status === 'INVITED');
  const pending = items.filter((item) => item.status === 'REQUESTED');
  const history = items.filter((item) => ['REJECTED', 'ENDED'].includes(item.status));

  async function act(id: string, action: 'ACCEPT' | 'DECLINE' | 'WITHDRAW' | 'END') {
    const confirmText =
      action === 'END'
        ? ar ? 'إنهاء الارتباط بهذا الموقع؟ لن تستطيع استقبال حجوزات جديدة فيه.' : 'End this location affiliation? You will no longer receive bookings there.'
        : '';
    if (confirmText && !window.confirm(confirmText)) return;
    setBusyId(id);
    setError('');
    try {
      const response = await fetch(`/api/v1/doctor/affiliations/${id}/action`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, ...(actionNote[id]?.trim() ? { note: actionNote[id].trim() } : {}) }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر تنفيذ الإجراء.' : 'Could not complete the action.'));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تنفيذ الإجراء.' : 'Could not complete the action.');
    } finally {
      setBusyId('');
    }
  }

  async function searchOrganizations() {
    setSearching(true);
    setSearched(true);
    setError('');
    try {
      const response = await fetch(`/api/v1/public/organizations/search?q=${encodeURIComponent(query.trim())}`, {
        cache: 'no-store',
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر البحث عن المؤسسات.' : 'Could not search organizations.'));
      setResults(body.data.items ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر البحث عن المؤسسات.' : 'Could not search organizations.');
    } finally {
      setSearching(false);
    }
  }

  async function requestAffiliation() {
    if (!selected) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/v1/doctor/affiliations', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          organizationId: selected.organization.id,
          branchId: selected.branch.id,
          ...(requestMessage.trim() ? { message: requestMessage.trim() } : {}),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر إرسال طلب الانضمام.' : 'Could not send the affiliation request.'));
      setSelected(null);
      setRequestMessage('');
      setResults([]);
      setQuery('');
      setSearched(false);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إرسال طلب الانضمام.' : 'Could not send the affiliation request.');
    } finally {
      setSubmitting(false);
    }
  }

  function renderCard(item: AffiliationItem, mode: 'active' | 'invitation' | 'pending' | 'history') {
    const copy = STATUS_COPY[item.status] ?? { ar: item.status, en: item.status, tone: 'bg-slate-100 text-slate-600' };
    const busy = busyId === item.id;
    return (
      <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
            <Building2 className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold text-navy-900">{item.organization.name}</p>
              <span className={cn('rounded-full px-2 py-0.5 text-[8px] font-bold', copy.tone)}>
                {ar ? copy.ar : copy.en}
              </span>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 text-slate-400" />
                {item.branch ? `${item.branch.name}${item.branch.city ? ` · ${item.branch.city}` : ''}` : ar ? 'بدون فرع محدد' : 'No specific branch'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Building2 className="h-3 w-3 text-slate-400" />
                {item.organization.type.replaceAll('_', ' ')}
              </span>
              {item.employmentType ? <span>{item.employmentType}</span> : null}
            </p>
            {item.status === 'PENDING_VERIFICATION' ? (
              <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-2 text-[9px] leading-5 text-amber-900">
                {ar
                  ? 'تمت موافقة الطرفين. يصبح الارتباط نشطًا بعد توثيق ترخيصك، اعتماد المؤسسة، وأن يكون الفرع نشطًا.'
                  : 'Both sides consented. Activation requires your verified licence, approved organization, and an active branch.'}
              </p>
            ) : null}
            {item.status === 'ACTIVE' ? (
              item.authorizedServices.length ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {item.authorizedServices.map((row) => (
                    <span
                      key={row.id}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-semibold',
                        row.service.isActive && row.service.isBookable
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-slate-100 text-slate-500',
                      )}
                    >
                      {row.service.name}
                      {!row.service.isBookable ? (ar ? ' · غير قابلة للحجز' : ' · not bookable') : ''}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-2 text-[9px] leading-5 text-amber-900">
                  {ar
                    ? 'لم تحدد المؤسسة خدمات مصرحًا لك بها بعد. لن يظهر موقعك للحجز حتى تضيفها إدارة المؤسسة.'
                    : 'The organization has not authorized services for you yet. This location stays hidden from booking until added by the organization.'}
                </p>
              )
            ) : null}
            {item.requestMessage ? (
              <p className="mt-2 text-[9px] leading-5 text-slate-400">
                {ar ? 'رسالتك: ' : 'Your message: '}{item.requestMessage}
              </p>
            ) : null}
            {item.decisionNote ? (
              <p className="mt-1 text-[9px] leading-5 text-slate-400">
                {ar ? 'ملاحظة: ' : 'Note: '}{item.decisionNote}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-end justify-end gap-2 border-t border-slate-100 pt-3">
          {mode === 'invitation' ? (
            <>
              <input
                value={actionNote[item.id] ?? ''}
                onChange={(event) => setActionNote((current) => ({ ...current, [item.id]: event.target.value }))}
                placeholder={ar ? 'ملاحظة (اختياري)' : 'Note (optional)'}
                className="h-8 min-w-[160px] flex-1 rounded-lg border border-slate-200 px-2.5 text-[10px] outline-none focus:border-blue-400"
              />
              <button
                type="button"
                onClick={() => void act(item.id, 'ACCEPT')}
                disabled={busy}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[10px] font-bold text-white disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                {ar ? 'قبول الدعوة' : 'Accept'}
              </button>
              <button
                type="button"
                onClick={() => void act(item.id, 'DECLINE')}
                disabled={busy}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[10px] font-bold text-rose-700 disabled:opacity-50"
              >
                {ar ? 'رفض' : 'Decline'}
              </button>
            </>
          ) : null}
          {mode === 'pending' ? (
            <button
              type="button"
              onClick={() => void act(item.id, 'WITHDRAW')}
              disabled={busy}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-[10px] font-bold text-slate-600 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
              {ar ? 'سحب الطلب' : 'Withdraw request'}
            </button>
          ) : null}
          {mode === 'active' && ['ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'INVITED'].includes(item.status) ? (
            <button
              type="button"
              onClick={() => void act(item.id, 'END')}
              disabled={busy}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[10px] font-bold text-rose-700 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
              {ar ? 'إنهاء الارتباط' : 'End affiliation'}
            </button>
          ) : null}
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-5">
      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-700">{error}</p> : null}

      <div className="grid gap-4 lg:grid-cols-[340px_1fr] lg:items-start">
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-navy-900">
            <Plus className="h-3.5 w-3.5 text-blue-600" />
            {ar ? 'طلب الانضمام لموقع عمل' : 'Request a new practice location'}
          </p>
          <p className="mt-1 text-[10px] leading-5 text-slate-500">
            {ar
              ? 'ابحث عن مؤسسة معتمدة واختر الفرع. تُرسل الموافقة لإدارة المؤسسة، والارتباط يتطلب موافقتك وموافقتها.'
              : 'Search an approved organization and choose a branch. The organization must approve, and your request records your consent.'}
          </p>
          <div className="mt-3 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    void searchOrganizations();
                  }
                }}
                placeholder={ar ? 'اسم المستشفى/المركز/المدينة' : 'Hospital, centre, city'}
                className="h-9 w-full rounded-lg border border-slate-200 ps-8 pe-2 text-[10px] outline-none focus:border-blue-400"
              />
            </div>
            <button
              type="button"
              onClick={() => void searchOrganizations()}
              disabled={searching}
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-navy-900 px-3 text-[10px] font-bold text-white disabled:opacity-50"
            >
              {searching ? <Loader2 className="h-3 w-3 animate-spin" /> : <Search className="h-3 w-3" />}
              {ar ? 'بحث' : 'Search'}
            </button>
          </div>

          {searched && !searching && results.length === 0 ? (
            <p className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-[10px] text-slate-500">
              {ar ? 'لا مؤسسات معتمدة مطابقة.' : 'No approved organizations match.'}
            </p>
          ) : null}

          {results.length > 0 ? (
            <div className="mt-3 space-y-2">
              {results.map((organization) => (
                <div key={organization.id} className="rounded-xl border border-slate-200 p-2.5">
                  <p className="text-[10px] font-bold text-navy-900">{organization.name}</p>
                  <p className="text-[8px] text-slate-400">{organization.type.replaceAll('_', ' ')} · {organization.city ?? ''}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {organization.branches.map((branch) => (
                      <button
                        key={branch.id}
                        type="button"
                        onClick={() => setSelected({ organization, branch })}
                        className={cn(
                          'inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[9px] font-bold',
                          selected?.organization.id === organization.id && selected.branch.id === branch.id
                            ? 'border-blue-500 bg-blue-50 text-blue-700'
                            : 'border-slate-200 text-slate-600 hover:border-blue-300',
                        )}
                      >
                        <MapPin className="h-2.5 w-2.5" />
                        {branch.name}{branch.city ? ` · ${branch.city}` : ''}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {selected ? (
            <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50/50 p-3">
              <p className="text-[10px] font-bold text-navy-900">
                {selected.organization.name} · {selected.branch.name}
              </p>
              <textarea
                value={requestMessage}
                onChange={(event) => setRequestMessage(event.target.value)}
                rows={3}
                maxLength={1000}
                placeholder={ar ? 'رسالة لإدارة المؤسسة (اختياري)' : 'Message to the organization (optional)'}
                className="mt-2 w-full resize-none rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[10px] outline-none focus:border-blue-400"
              />
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-600"
                >
                  {ar ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => void requestAffiliation()}
                  disabled={submitting}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-navy-900 px-3 text-[10px] font-bold text-white disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plus className="h-3 w-3" />}
                  {ar ? 'إرسال الطلب' : 'Send request'}
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[9px] leading-5 text-slate-500">
            <p className="flex items-center gap-1.5 font-bold text-navy-900">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              {ar ? 'كيف يصبح الارتباط نشطًا؟' : 'How does an affiliation activate?'}
            </p>
            <ol className="mt-1.5 list-inside list-decimal space-y-1">
              <li>{ar ? 'موافقة الطرفين (طلبك + موافقة المؤسسة، أو دعوتها + قبولك).' : 'Both sides consent (your request + their approval, or their invite + your acceptance).'}</li>
              <li>{ar ? 'توثيق ترخيصك الطبي من منصة نبض.' : 'Your medical licence verified by NABD.'}</li>
              <li>{ar ? 'اعتماد المؤسسة والفرع نشط، ثم تحديد الخدمات المصرح بها.' : 'Organization approved, branch active, and authorized services selected.'}</li>
              <li>{ar ? 'اعتماد جدول العمل من المؤسسة لتظهر الأوقات للحجز.' : 'Schedule approved by the organization so patients can book.'}</li>
            </ol>
          </div>
        </section>

        <div className="space-y-4">
          {invitations.length > 0 ? (
            <section>
              <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-navy-900">
                <Stethoscope className="h-3.5 w-3.5 text-blue-600" />
                {ar ? `دعوات بانتظار موافقتك (${invitations.length})` : `Invitations awaiting your consent (${invitations.length})`}
              </h2>
              <div className="space-y-2">{invitations.map((item) => renderCard(item, 'invitation'))}</div>
            </section>
          ) : null}

          {pending.length > 0 ? (
            <section>
              <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-navy-900">
                <Clock className="h-3.5 w-3.5 text-amber-600" />
                {ar ? `طلبات قيد المراجعة (${pending.length})` : `Requests in review (${pending.length})`}
              </h2>
              <div className="space-y-2">{pending.map((item) => renderCard(item, 'pending'))}</div>
            </section>
          ) : null}

          <section>
            <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-navy-900">
              <Building2 className="h-3.5 w-3.5 text-blue-600" />
              {ar ? `ارتباطاتك الحالية (${active.length})` : `Current affiliations (${active.length})`}
            </h2>
            {active.length ? (
              <div className="space-y-2">{active.map((item) => renderCard(item, 'active'))}</div>
            ) : (
              <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-8 text-center text-[10px] leading-5 text-slate-500">
                {ar ? 'لا ارتباطات نشطة أو معلقة بعد. أرسل طلب انضمام من اللوحة الجانبية.' : 'No active or pending affiliations yet. Send a request from the side panel.'}
              </p>
            )}
          </section>

          {history.length > 0 ? (
            <section>
              <h2 className="mb-2 text-xs font-bold text-slate-500">
                {ar ? 'السجل السابق' : 'Past history'}
              </h2>
              <div className="space-y-2 opacity-80">{history.map((item) => renderCard(item, 'history'))}</div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
