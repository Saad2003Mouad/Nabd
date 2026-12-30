'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileText,
  Layers,
  Link2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';

type QueueBucket = {
  total: number;
  items: Array<{ id: string; label: string | null; reviewStatus: string }>;
};

type QueuePayload = {
  supportedEntityTypes: string[];
  pending: Record<string, QueueBucket>;
  errors: Array<{ entityType: string; code: string }>;
};

type ProvenancePayload = {
  entityType: string;
  entityId: string;
  entity: { id: string; reviewStatus: string; reviewedAt: string | null };
  sourceIdentifiers: Array<{
    externalId: string;
    source?: { key: string; name: string } | null;
    sourceVersion?: { version: string; license?: { identifier?: string | null; operationalUseAllowed?: boolean; commercialUse?: string } | null } | null;
  }>;
  evidence: Array<{
    linkId: string;
    evidenceId: string;
    relation: string;
    title: string;
    type: string;
    reviewStatus: string;
    sourceName: string | null;
    sourceVersion: string | null;
    url: string | null;
    operationalUseAllowed: boolean;
    operationallyUsable: boolean;
  }>;
  history: Array<{
    id: string;
    decision: string;
    reviewedAt: string;
    reason: string | null;
    comment: string | null;
    reviewer?: { name: string | null; email: string } | null;
    reviewerCredential?: { credentialType: string; status: string } | null;
    entryHash: string | null;
  }>;
  chain: { valid: boolean; checked: number; reason: string | null };
};

type CredentialItem = {
  id: string;
  userId: string;
  credentialType: 'PHYSICIAN' | 'PHARMACIST';
  status: string;
  licenseNumber: string;
  issuingAuthority: string;
  countryCode: string;
  specialty: string | null;
  expiresAt: string | null;
  verifiedAt: string | null;
  user: { id: string; name: string; email: string; platformRole: string | null };
  verifiedBy: { id: string; name: string; email: string } | null;
  eligibility: { eligible: boolean; reason: string | null };
};

type CandidateUser = {
  id: string;
  name: string;
  email: string;
  platformRole: string | null;
};

type SourceItem = {
  id: string;
  key: string;
  name: string;
  publisher: string | null;
  licenses?: Array<{ id?: string; useType: string; commercialUse: string; redistribution: string; operationalUseAllowed: boolean; restrictionReason: string | null }>;
  versions: Array<{ id: string; version: string }>;
};

export function AdminKnowledgeConsole({
  locale,
  currentAdminId,
}: {
  locale: 'ar' | 'en';
  currentAdminId: string;
}) {
  const ar = locale === 'ar';
  const [tab, setTab] = useState<'queue' | 'credentials' | 'sources'>('queue');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [queueData, setQueueData] = useState<QueuePayload | null>(null);
  const [selectedType, setSelectedType] = useState<string>('DrugInteraction');
  const [selectedId, setSelectedId] = useState<string>('');
  const [provenance, setProvenance] = useState<ProvenancePayload | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const [credentials, setCredentials] = useState<CredentialItem[]>([]);
  const [candidates, setCandidates] = useState<CandidateUser[]>([]);
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [credForm, setCredForm] = useState({
    userId: '',
    credentialType: 'PHARMACIST' as 'PHYSICIAN' | 'PHARMACIST',
    licenseNumber: '',
    issuingAuthority: '',
    countryCode: 'YE',
    specialty: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [queueRes, credRes, evRes] = await Promise.all([
        fetch('/api/v1/admin/knowledge/review?limit=40', { credentials: 'include' }),
        fetch('/api/v1/admin/knowledge/credentials', { credentials: 'include' }),
        fetch('/api/v1/admin/knowledge/evidence', { credentials: 'include' }),
      ]);
      const [qBody, cBody, eBody] = await Promise.all([
        queueRes.json().catch(() => null),
        credRes.json().catch(() => null),
        evRes.json().catch(() => null),
      ]);
      if (!queueRes.ok) throw new Error(qBody?.error?.message || 'Failed to load clinical review queue');
      setQueueData(qBody.data);
      const firstPopulated = (qBody.data?.supportedEntityTypes ?? []).find(
        (key: string) => (qBody.data?.pending?.[key]?.total ?? 0) > 0,
      );
      if (firstPopulated) {
        setSelectedType((current) =>
          (qBody.data?.pending?.[current]?.total ?? 0) === 0 ? firstPopulated : current,
        );
      }
      if (credRes.ok) {
        setCredentials(cBody.data.credentials ?? []);
        setCandidates(cBody.data.candidates ?? []);
      }
      if (evRes.ok) {
        setSources(eBody.data.sources ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : ar ? 'تعذر تحميل بيانات المعرفة السريرية' : 'Failed to load clinical knowledge data');
    } finally {
      setLoading(false);
    }
  }, [ar]);

  async function toggleSourceLicense(
    lic: NonNullable<SourceItem['licenses']>[number] & { id?: string },
    enable: boolean,
    attestOwnerTerms = false,
  ) {
    if (!lic?.id) return;
    setActionBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/v1/admin/knowledge/evidence', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(
          attestOwnerTerms
            ? {
                licenseId: lic.id,
                operationalUseAllowed: enable,
                useType: 'CUSTOM',
                commercialUse: 'ALLOWED',
                restrictionReason: 'Authorized for operational use by platform owner attestation',
              }
            : {
                licenseId: lic.id,
                operationalUseAllowed: enable,
              },
        ),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message || 'Failed to update license');
      setNotice(
        enable
          ? (ar ? 'تم تفعيل المصدر للاسترجاع التشغيلي وتسجيل ذلك في سجل التدقيق.' : 'Source authorized for operational use and audited.')
          : (ar ? 'تم إيقاف التشغيل المؤقت للمصدر.' : 'Source operational use paused.'),
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'License update failed');
    } finally {
      setActionBusy(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const inspectItem = useCallback(async (entityType: string, entityId: string) => {
    setSelectedType(entityType);
    setSelectedId(entityId);
    setLoadingDetail(true);
    setError('');
    try {
      const res = await fetch(
        `/api/v1/admin/knowledge/review?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`,
        { credentials: 'include' },
      );
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message || 'Failed to load provenance');
      setProvenance(body.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to inspect entity');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  async function submitDecision(decision: 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'EXPIRED') {
    if (!selectedType || !selectedId) return;
    setActionBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/v1/admin/knowledge/review', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          entityType: selectedType,
          entityId: selectedId,
          decision,
          reason: reason.trim() || undefined,
          comment: comment.trim() || undefined,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message || 'Review decision failed');
      setNotice(ar ? `تم تسجيل القرار (${decision}) وتحديث سلسلة التدقيق.` : `Decision (${decision}) recorded with hash chain verification.`);
      setReason('');
      setComment('');
      await Promise.all([loadAll(), inspectItem(selectedType, selectedId)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review decision failed');
    } finally {
      setActionBusy(false);
    }
  }

  async function createCredential(e: React.FormEvent) {
    e.preventDefault();
    setActionBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/v1/admin/knowledge/credentials', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(credForm),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message || 'Could not add credential');
      setNotice(ar ? 'تم تسجيل المؤهل الطبي بحالة بانتظار التحقق المستقل.' : 'Credential registered as PENDING independent verification.');
      setCredForm({ userId: '', credentialType: 'PHARMACIST', licenseNumber: '', issuingAuthority: '', countryCode: 'YE', specialty: '' });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create credential');
    } finally {
      setActionBusy(false);
    }
  }

  async function mutateCredential(id: string, action: 'VERIFY' | 'REJECT' | 'REVOKE') {
    setActionBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/v1/admin/knowledge/credentials', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id, action }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.message || 'Credential action failed');
      setNotice(ar ? `تم تنفيذ إجراء (${action}) على الاعتماد.` : `Credential action (${action}) recorded.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Credential update failed');
    } finally {
      setActionBusy(false);
    }
  }

  const myEligibleCredential = credentials.find((c) => c.userId === currentAdminId && c.eligibility.eligible);
  const currentBucket = queueData?.pending?.[selectedType];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'queue', label: ar ? 'قائمة المراجعة والاعتماد' : 'Review queue & provenance', icon: Layers },
          { key: 'credentials', label: ar ? 'مؤهلات المراجعين الطبيين' : 'Reviewer credentials', icon: Award },
          { key: 'sources', label: ar ? 'المصادر والتراخيص' : 'Sources & licences', icon: FileText },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as typeof tab)}
              className={cn(
                'inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold transition',
                active ? 'bg-navy-900 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {!myEligibleCredential ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[11px] text-amber-950">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">
              {ar ? 'صلاحية الاعتماد السريري تتطلب مؤهل طبيب أو صيدلي موثق من طرف آخر' : 'Clinical approval requires an independently verified Physician or Pharmacist credential'}
            </p>
            <p className="mt-1 text-[10px] leading-5 text-amber-900">
              {ar
                ? 'يمكنك الفرز الإداري (إحالة للمراجعة، رفض، إنهاء صلاحية) بصلاحية المشرف، لكن زر «اعتماد سريري» مقيد برمجيًا حتى يتوفر لديك مؤهل ساري موثق من مستخدم آخر.'
                : 'Administrative triage (Submit, Reject, Expire) is available with platform roles, while clinical APPROVAL is strictly gated in the backend until you hold an unexpired verified credential signed off by another user.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[11px] font-bold text-emerald-900">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          {ar
            ? `أنت مؤهل للاعتماد السريري (${myEligibleCredential.credentialType} — ${myEligibleCredential.licenseNumber})`
            : `Eligible for clinical approval (${myEligibleCredential.credentialType} — ${myEligibleCredential.licenseNumber})`}
        </div>
      )}

      {error ? (
        <div role="alert" className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[11px] text-rose-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? (
        <div role="status" className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[11px] font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{notice}</span>
        </div>
      ) : null}

      {loading ? (
        <div className="flex h-40 items-center justify-center rounded-2xl border border-slate-200 bg-white">
          <Loader2 className="h-5 w-5 animate-spin text-blue-700" />
        </div>
      ) : null}

      {!loading && tab === 'queue' && queueData ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_1.35fr]">
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="text-xs font-extrabold text-navy-900">{ar ? 'أنواع المعرفة المعلقة' : 'Pending entity types'}</h2>
            <div className="flex flex-wrap gap-1.5">
              {queueData.supportedEntityTypes.map((typeKey) => {
                const count = queueData.pending[typeKey]?.total ?? 0;
                const active = selectedType === typeKey;
                return (
                  <button
                    key={typeKey}
                    type="button"
                    onClick={() => {
                      setSelectedType(typeKey);
                      setSelectedId('');
                      setProvenance(null);
                    }}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[10px] font-bold transition',
                      active ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100',
                    )}
                  >
                    <span>{typeKey}</span>
                    <span className={cn('rounded-full px-1.5 py-0.5 text-[9px]', active ? 'bg-white/20 text-white' : 'bg-white text-slate-600')}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {queueData.errors.length ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[10px] text-amber-900">
                {ar ? 'تعذر تحميل بعض الأنواع:' : 'Partial queue warnings:'} {queueData.errors.map((e) => `${e.entityType} (${e.code})`).join(', ')}
              </p>
            ) : null}

            <div className="max-h-[420px] space-y-1.5 overflow-y-auto pt-2">
              {currentBucket?.items.length ? (
                currentBucket.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void inspectItem(selectedType, item.id)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-start transition',
                      selectedId === item.id ? 'border-blue-500 bg-blue-50/70' : 'border-slate-100 hover:bg-slate-50',
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-bold text-navy-900">{item.label || item.id}</p>
                      <p className="mt-0.5 font-mono text-[9px] text-slate-600">{item.id}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold text-amber-900">
                      {item.reviewStatus}
                    </span>
                  </button>
                ))
              ) : (
                <p className="py-8 text-center text-[11px] text-slate-600">
                  {ar ? 'لا توجد عناصر معلقة في هذا التصنيف.' : 'No pending entities in this category.'}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
            {loadingDetail ? (
              <div className="flex h-40 items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-blue-700" />
              </div>
            ) : provenance ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <p className="text-[10px] font-bold text-blue-700">{provenance.entityType}</p>
                    <h3 className="font-mono text-xs font-extrabold text-navy-900">{provenance.entityId}</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-navy-900">
                      {provenance.entity.reviewStatus}
                    </span>
                    <span className={cn('rounded-full px-2.5 py-1 text-[10px] font-bold', provenance.chain.valid ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800')}>
                      SHA-256 Chain: {provenance.chain.valid ? `VALID (${provenance.chain.checked})` : provenance.chain.reason}
                    </span>
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-[10px] font-extrabold text-slate-600">{ar ? 'الأدلة السريرية والتراخيص المرتبطة' : 'Linked clinical evidence & licences'}</h4>
                  {provenance.evidence.length ? (
                    <div className="space-y-2">
                      {provenance.evidence.map((ev) => (
                        <div key={ev.linkId} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-[10px]">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="font-bold text-navy-900">{ev.title}</span>
                            <span className={cn('rounded-full px-2 py-0.5 text-[9px] font-bold', ev.operationallyUsable ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800')}>
                              {ev.operationallyUsable ? 'USABLE' : 'BLOCKED'} · {ev.reviewStatus}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-600">
                            {ev.relation} · {ev.sourceName || 'Unknown source'} {ev.sourceVersion ? `(${ev.sourceVersion})` : ''} · {ev.operationalUseAllowed ? 'Licence OK' : 'Licence blocked'}
                          </p>
                          {ev.url ? (
                            <a href={ev.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[9px] font-bold text-blue-700 underline">
                              <Link2 className="h-3 w-3" /> {ev.url}
                            </a>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[10px] text-amber-900">
                      {ar ? 'لا يوجد دليل سريري مرتبط بعد. لا يمكن اعتماد أي كيان دون دليل موافق عليه وترخيص تشغيلي صالح.' : 'No linked evidence yet. Clinical approval is blocked without approved SUPPORTS evidence and an operational licence.'}
                    </p>
                  )}
                </div>

                {provenance.sourceIdentifiers.length ? (
                  <div>
                    <h4 className="mb-1.5 text-[10px] font-extrabold text-slate-600">{ar ? 'معرّفات المصدر الأصلي' : 'Source record locators'}</h4>
                    <div className="flex flex-wrap gap-1.5">
                      {provenance.sourceIdentifiers.map((src, idx) => (
                        <span key={idx} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[9px] font-semibold text-slate-700">
                          {src.source?.name || src.source?.key}: {src.externalId} ({src.sourceVersion?.version ?? '—'})
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold text-slate-600">{ar ? 'سبب القرار السريري / الإداري (مطلوب للاعتماد والرفض)' : 'Decision reason (mandatory for approval/rejection)'}</span>
                    <input
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder={ar ? 'مثال: مطابقة الدليل السريري والتفاعل الدوائي مع المرجع المعتمد' : 'e.g. Verified interaction mechanism against approved label'}
                      className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-[11px] outline-none focus:border-blue-500"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold text-slate-600">{ar ? 'ملاحظات إضافية' : 'Optional clinical note'}</span>
                    <input
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-[11px] outline-none focus:border-blue-500"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button type="button" disabled={actionBusy} onClick={() => void submitDecision('SUBMITTED')} className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-700 hover:bg-slate-100">
                      {ar ? 'إحالة للمراجعة' : 'Submit for review'}
                    </button>
                    <button type="button" disabled={actionBusy || !myEligibleCredential} onClick={() => void submitDecision('APPROVED')} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-[10px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-45">
                      <CheckCircle2 className="h-3.5 w-3.5" /> {ar ? 'اعتماد سريري' : 'Clinical approve'}
                    </button>
                    <button type="button" disabled={actionBusy} onClick={() => void submitDecision('REJECTED')} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 text-[10px] font-bold text-white">
                      <XCircle className="h-3.5 w-3.5" /> {ar ? 'رفض' : 'Reject'}
                    </button>
                    <button type="button" disabled={actionBusy} onClick={() => void submitDecision('EXPIRED')} className="h-9 rounded-xl border border-amber-300 bg-amber-50 px-3 text-[10px] font-bold text-amber-900">
                      {ar ? 'إنهاء صلاحية' : 'Mark expired'}
                    </button>
                  </div>
                </div>

                {provenance.history.length ? (
                  <div>
                    <h4 className="mb-1.5 text-[10px] font-extrabold text-slate-600">{ar ? 'سجل القرارات والتوقيع الرقمي' : 'Decision history'}</h4>
                    <div className="space-y-1.5">
                      {provenance.history.map((h) => (
                        <div key={h.id} className="rounded-xl border border-slate-100 p-2.5 text-[10px]">
                          <div className="flex flex-wrap justify-between gap-1 font-bold text-navy-900">
                            <span>{h.decision} — {h.reviewer?.name || h.reviewer?.email}</span>
                            <span className="font-mono text-[9px] text-slate-600">{h.reviewedAt.slice(0, 16)}</span>
                          </div>
                          {h.reason ? <p className="mt-1 text-slate-600">{h.reason}</p> : null}
                          {h.entryHash ? <p className="mt-1 truncate font-mono text-[8px] text-slate-600">hash: {h.entryHash}</p> : null}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              <p className="py-12 text-center text-xs text-slate-600">
                {ar ? 'اختر عنصرًا من القائمة لعرض المصدر والدليل وسلسلة القرارات.' : 'Select a pending item from the queue to inspect provenance, licences, evidence, and decision chain.'}
              </p>
            )}
          </div>
        </div>
      ) : null}

      {!loading && tab === 'credentials' ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
          <form onSubmit={(e) => void createCredential(e)} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-xs font-extrabold text-navy-900">{ar ? 'تسجيل مؤهل مراجع طبي / صيدلي' : 'Register clinical reviewer credential'}</h2>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold text-slate-600">{ar ? 'الحساب' : 'User account'}</span>
              <select
                required
                value={credForm.userId}
                onChange={(e) => setCredForm({ ...credForm, userId: e.target.value })}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[11px]"
              >
                <option value="">{ar ? 'اختر حسابًا...' : 'Select user...'}</option>
                {candidates.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email}){u.platformRole ? ` · ${u.platformRole}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[10px] font-bold text-slate-600">{ar ? 'التخصص المهني' : 'Credential type'}</span>
                <select
                  value={credForm.credentialType}
                  onChange={(e) => setCredForm({ ...credForm, credentialType: e.target.value as 'PHYSICIAN' | 'PHARMACIST' })}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[11px]"
                >
                  <option value="PHARMACIST">{ar ? 'صيدلي سريري' : 'Pharmacist'}</option>
                  <option value="PHYSICIAN">{ar ? 'طبيب' : 'Physician'}</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] font-bold text-slate-600">{ar ? 'رقم الترخيص' : 'License number'}</span>
                <input required value={credForm.licenseNumber} onChange={(e) => setCredForm({ ...credForm, licenseNumber: e.target.value })} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-[11px]" />
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold text-slate-600">{ar ? 'جهة الترخيص' : 'Issuing authority'}</span>
              <input required value={credForm.issuingAuthority} onChange={(e) => setCredForm({ ...credForm, issuingAuthority: e.target.value })} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-[11px]" />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[10px] font-bold text-slate-600">{ar ? 'بلد الاختصاص' : 'Country code'}</span>
                <input required maxLength={4} value={credForm.countryCode} onChange={(e) => setCredForm({ ...credForm, countryCode: e.target.value })} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-[11px]" />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] font-bold text-slate-600">{ar ? 'التخصص الدقيق' : 'Specialty'}</span>
                <input value={credForm.specialty} onChange={(e) => setCredForm({ ...credForm, specialty: e.target.value })} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-[11px]" />
              </label>
            </div>
            <button type="submit" disabled={actionBusy} className="h-10 w-full rounded-xl bg-navy-900 text-xs font-bold text-white hover:bg-navy-800">
              {ar ? 'حفظ كمؤهل بانتظار التحقق' : 'Save credential as PENDING verification'}
            </button>
          </form>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-xs font-extrabold text-navy-900">{ar ? `سجل اعتمادات المراجعين (${credentials.length})` : `Clinical reviewer credentials (${credentials.length})`}</h2>
            {credentials.length ? (
              <div className="space-y-2.5">
                {credentials.map((cred) => {
                  const isSelf = cred.userId === currentAdminId;
                  return (
                    <div key={cred.id} className="rounded-xl border border-slate-100 p-3.5 text-[11px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-navy-900">
                            {cred.user.name} · {cred.credentialType}
                          </p>
                          <p className="text-[10px] text-slate-600">
                            {cred.licenseNumber} · {cred.issuingAuthority} ({cred.countryCode}){cred.specialty ? ` · ${cred.specialty}` : ''}
                          </p>
                        </div>
                        <span className={cn('rounded-full px-2.5 py-0.5 text-[9px] font-bold', cred.eligibility.eligible ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900')}>
                          {cred.status} {cred.eligibility.eligible ? '· ELIGIBLE' : `· ${cred.eligibility.reason}`}
                        </span>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {cred.status !== 'VERIFIED' ? (
                          <button
                            type="button"
                            disabled={actionBusy || isSelf}
                            title={isSelf ? (ar ? 'ممنوع التحقق الذاتي' : 'Self-verification forbidden') : undefined}
                            onClick={() => void mutateCredential(cred.id, 'VERIFY')}
                            className="h-8 rounded-lg bg-emerald-700 px-3 text-[10px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {ar ? 'توثيق مستقل' : 'Verify independently'}
                          </button>
                        ) : null}
                        {cred.status === 'PENDING' ? (
                          <button type="button" disabled={actionBusy} onClick={() => void mutateCredential(cred.id, 'REJECT')} className="h-8 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[10px] font-bold text-rose-800">
                            {ar ? 'رفض' : 'Reject'}
                          </button>
                        ) : null}
                        {cred.status === 'VERIFIED' ? (
                          <button type="button" disabled={actionBusy} onClick={() => void mutateCredential(cred.id, 'REVOKE')} className="h-8 rounded-lg border border-amber-200 bg-amber-50 px-3 text-[10px] font-bold text-amber-900">
                            {ar ? 'سحب الصلاحية' : 'Revoke'}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="py-8 text-center text-[11px] text-slate-600">{ar ? 'لا توجد مؤهلات مسجلة بعد.' : 'No clinical reviewer credentials recorded yet.'}</p>
            )}
          </div>
        </div>
      ) : null}

      {!loading && tab === 'sources' ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-xs font-extrabold text-navy-900">{ar ? `المصادر الطبية وتطبيق التراخيص (${sources.length})` : `Medical sources & enforced licence gates (${sources.length})`}</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-start text-[11px]">
              <thead className="border-b border-slate-100 text-[10px] text-slate-600">
                <tr>
                  <th className="px-2 py-2 text-start">{ar ? 'المصدر' : 'Source'}</th>
                  <th className="px-2 py-2 text-start">{ar ? 'الاستخدام' : 'Use type'}</th>
                  <th className="px-2 py-2 text-start">{ar ? 'التجاري' : 'Commercial'}</th>
                  <th className="px-2 py-2 text-start">{ar ? 'التشغيل الفعلي' : 'Operational'}</th>
                  <th className="px-2 py-2 text-start">{ar ? 'الإجراء / التوثيق' : 'License action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sources.map((src) => {
                  const lic = src.licenses?.[0] ?? null;
                  const isLockedNonCommercial = lic?.useType === 'NON_COMMERCIAL' || lic?.commercialUse === 'PROHIBITED';
                  const needsOwnerAttestation = lic?.useType === 'UNKNOWN' || lic?.commercialUse === 'NEEDS_REVIEW';
                  return (
                  <tr key={src.id}>
                    <td className="px-2 py-2.5">
                      <p className="font-bold text-navy-900">{src.name}</p>
                      <p className="font-mono text-[9px] text-slate-600">{src.key} · {src.publisher || '—'} · {src.versions.map((v) => v.version).join(', ') || '—'}</p>
                    </td>
                    <td className="px-2 py-2.5">{lic?.useType ?? 'UNKNOWN'}</td>
                    <td className="px-2 py-2.5">{lic?.commercialUse ?? 'UNKNOWN'}</td>
                    <td className="px-2 py-2.5">
                      <span className={cn('rounded-full px-2 py-0.5 text-[9px] font-bold', lic?.operationalUseAllowed ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800')}>
                        {lic?.operationalUseAllowed ? 'ALLOWED' : 'BLOCKED'}
                      </span>
                      {lic?.restrictionReason ? <p className="mt-1 max-w-xs text-[9px] text-slate-600">{lic.restrictionReason}</p> : null}
                    </td>
                    <td className="px-2 py-2.5">
                      {isLockedNonCommercial ? (
                        <span className="text-[10px] font-semibold text-amber-800">
                          {ar ? 'مقيد غير تجاري (محمي)' : 'Non-commercial locked'}
                        </span>
                      ) : lic?.operationalUseAllowed ? (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void toggleSourceLicense(lic, false)}
                          className="h-8 rounded-lg border border-slate-200 px-2.5 text-[10px] font-bold text-navy-900 hover:bg-slate-50"
                        >
                          {ar ? 'إيقاف مؤقت' : 'Pause'}
                        </button>
                      ) : lic ? (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void toggleSourceLicense(lic, true, needsOwnerAttestation)}
                          className="h-8 rounded-lg bg-emerald-700 px-2.5 text-[10px] font-bold text-white hover:bg-emerald-800"
                        >
                          {needsOwnerAttestation
                            ? (ar ? 'توثيق وتفعيل على مسؤولية المالك' : 'Authorize (owner attestation)')
                            : (ar ? 'تفعيل تشغيلي' : 'Enable operational')}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
