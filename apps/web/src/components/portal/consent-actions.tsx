'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, ShieldCheck, XCircle } from 'lucide-react';

const SCOPES = [
  { value: 'ENCOUNTERS', ar: 'الزيارات السريرية', en: 'Clinical visits' },
  { value: 'PRESCRIPTIONS', ar: 'الوصفات الطبية', en: 'Prescriptions' },
  { value: 'LABS', ar: 'نتائج المختبر', en: 'Lab results' },
  { value: 'IMAGING', ar: 'تقارير الأشعة', en: 'Imaging reports' },
  { value: 'ALLERGIES', ar: 'الحساسية', en: 'Allergies' },
  { value: 'FULL_RECORD', ar: 'كل السجل السريري المتاح', en: 'All available clinical records' },
];

export function GrantConsentForm({
  locale,
  sourceOrganizations,
}: {
  locale: 'ar' | 'en';
  sourceOrganizations: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [sourceOrganizationId, setSourceOrganizationId] = useState(sourceOrganizations[0]?.id ?? '');
  const [organizationId, setOrganizationId] = useState('');
  const [organizationQuery, setOrganizationQuery] = useState('');
  const [organizationResults, setOrganizationResults] = useState<Array<{ id: string; name: string; city?: string | null }>>([]);
  const [scope, setScope] = useState('ENCOUNTERS');
  const [expiresInDays, setExpiresInDays] = useState(30);
  const [purpose, setPurpose] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    const query = organizationQuery.trim();
    if (query.length < 2) { setOrganizationResults([]); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void fetch(`/api/v1/public/organizations?q=${encodeURIComponent(query)}&pageSize=10`, { signal: controller.signal })
        .then(async (response) => response.ok ? response.json() : null)
        .then((body) => setOrganizationResults((body?.data?.items ?? []).filter((item: { id: string }) => item.id !== sourceOrganizationId)))
        .catch((error: unknown) => { if (error instanceof Error && error.name !== 'AbortError') setOrganizationResults([]); });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [organizationQuery, sourceOrganizationId]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!organizationId || !sourceOrganizationId) return;
    setLoading(true);
    setError('');
    setDone(false);
    try {
      const response = await fetch('/api/v1/consents', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ organizationId, sourceOrganizationId, scope, purpose: purpose.trim() || undefined, expiresInDays }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر إنشاء الموافقة.' : 'Could not create the consent.'));
      setDone(true);
      setPurpose('');
      setOrganizationId('');
      setOrganizationQuery('');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إنشاء الموافقة.' : 'Could not create the consent.');
    } finally {
      setLoading(false);
    }
  }

  if (!sourceOrganizations.length) {
    return <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-[10px] text-slate-500">{ar ? 'يظهر خيار المشاركة بعد أن يصبح لديك ملف نشط لدى مؤسسة.' : 'Sharing is available after you have an active file at an organization.'}</p>;
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'مصدر السجل' : 'Record source'}
        <select value={sourceOrganizationId} onChange={(event) => { setSourceOrganizationId(event.target.value); setOrganizationId(''); setOrganizationQuery(''); }} className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400">
          {sourceOrganizations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}
        </select>
      </label>
      <label className="relative grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'المؤسسة المستقبلة' : 'Receiving organization'}
        <input value={organizationQuery} onChange={(event) => { setOrganizationQuery(event.target.value); setOrganizationId(''); }} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-semibold outline-none focus:border-blue-400" placeholder={ar ? 'ابحث باسم المؤسسة أو المدينة' : 'Search by organization or city'} autoComplete="off" />
        {organizationId ? <span className="text-emerald-700">{organizationResults.find((item) => item.id === organizationId)?.name ?? organizationQuery}</span> : null}
        {!organizationId && organizationResults.length ? <span className="absolute inset-x-0 top-full z-10 mt-1 max-h-48 overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">{organizationResults.map((item) => <button type="button" key={item.id} onClick={() => { setOrganizationId(item.id); setOrganizationQuery(`${item.name}${item.city ? ` · ${item.city}` : ''}`); setOrganizationResults([]); }} className="block w-full rounded-lg px-3 py-2 text-start text-[10px] font-semibold text-slate-700 hover:bg-slate-50">{item.name}{item.city ? ` · ${item.city}` : ''}</button>)}</span> : null}
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'نطاق المشاركة' : 'Scope'}
        <select value={scope} onChange={(event) => setScope(event.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400">
          {SCOPES.map((item) => <option key={item.value} value={item.value}>{ar ? item.ar : item.en}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'مدة الوصول' : 'Access duration'}
        <select value={expiresInDays} onChange={(event) => setExpiresInDays(Number(event.target.value))} className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400">
          <option value={7}>{ar ? '7 أيام' : '7 days'}</option><option value={30}>{ar ? '30 يومًا' : '30 days'}</option><option value={90}>{ar ? '90 يومًا' : '90 days'}</option>
        </select>
      </label>
      <label className="grid gap-1 text-[9px] font-bold text-slate-500">
        {ar ? 'الغرض (اختياري)' : 'Purpose (optional)'}
        <input value={purpose} onChange={(event) => setPurpose(event.target.value)} maxLength={200} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-[11px] outline-none focus:border-blue-400" placeholder={ar ? 'مثال: رأي طبي ثانٍ' : 'Example: second opinion'} />
      </label>
      <button type="submit" disabled={loading || !organizationId || !sourceOrganizationId} className="inline-flex h-10 items-center justify-center gap-1.5 self-end rounded-lg bg-navy-900 px-3 text-[10px] font-bold text-white disabled:opacity-60">
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
        {ar ? 'منح الموافقة' : 'Grant access'}
      </button>
      {error ? <p className="sm:col-span-2 xl:col-span-3 text-[10px] text-rose-600">{error}</p> : null}
      {done ? <p className="sm:col-span-2 xl:col-span-3 text-[10px] text-emerald-600">{ar ? 'تم تسجيل الموافقة. ستنتهي تلقائيًا عند انتهاء المدة، ويمكنك سحبها في أي وقت.' : 'Consent recorded. It will expire automatically and can be revoked at any time.'}</p> : null}
    </form>
  );
}

export function RevokeConsentButton({ consentId, locale }: { consentId: string; locale: 'ar' | 'en' }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function revoke() {
    if (!window.confirm(ar ? 'سحب هذه الموافقة سيمنع المؤسسة من الوصول للنطاق المحدد. متابعة؟' : 'Revoking stops the organization from accessing the selected scope. Continue?')) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/v1/consents/${consentId}/revoke`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر سحب الموافقة.' : 'Could not revoke the consent.'));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر سحب الموافقة.' : 'Could not revoke the consent.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="text-end">
      <button type="button" onClick={revoke} disabled={loading} className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[9px] font-bold text-rose-700 disabled:opacity-60">
        {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <XCircle className="h-3 w-3" />}
        {ar ? 'سحب' : 'Revoke'}
      </button>
      {error ? <p className="mt-1 text-[9px] text-rose-600">{error}</p> : null}
    </div>
  );
}
