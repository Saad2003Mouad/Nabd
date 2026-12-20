'use client';

import { useState } from 'react';
import { AlertTriangle, Loader2, Pill, Plus, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { ClinicalText, MedicationSafetyReport } from '@nabd/core';

type Row = { medicationName: string; dose: string; frequency: string };

const emptyRow: Row = { medicationName: '', dose: '', frequency: '' };

const severityTone = {
  high: 'border-rose-200 bg-rose-50 text-rose-950',
  moderate: 'border-amber-200 bg-amber-50 text-amber-950',
  low: 'border-blue-200 bg-blue-50 text-blue-950',
  info: 'border-slate-200 bg-slate-50 text-slate-800',
} as const;

const severityLabel = {
  high: { ar: 'خطورة عالية', en: 'High risk' },
  moderate: { ar: 'يستدعي المراجعة', en: 'Review' },
  low: { ar: 'ملاحظة', en: 'Note' },
  info: { ar: 'معلومة', en: 'Info' },
} as const;

export function MedicationSafetyCheck({
  locale,
  patientId,
  organizationId,
}: {
  locale: 'ar' | 'en';
  patientId: string;
  organizationId: string;
}) {
  const ar = locale === 'ar';
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([{ ...emptyRow }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<MedicationSafetyReport | null>(null);

  function updateRow(index: number, patch: Partial<Row>) {
    setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
    setReport(null);
    setError('');
  }

  function addRow() {
    if (rows.length >= 5) return;
    setRows((current) => [...current, { ...emptyRow }]);
  }

  function removeRow(index: number) {
    setRows((current) => (current.length === 1 ? current : current.filter((_, rowIndex) => rowIndex !== index)));
    setReport(null);
  }

  async function check() {
    const items = rows
      .map((row) => ({
        medicationName: row.medicationName.trim(),
        dose: row.dose.trim() || undefined,
        frequency: row.frequency.trim() || undefined,
      }))
      .filter((row) => row.medicationName.length >= 2);
    if (!items.length) {
      setError(ar ? 'أدخل اسم دواء واحدًا على الأقل.' : 'Enter at least one medicine name.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/v1/clinical/patients/${patientId}/medication-check`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ organizationId, items }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error?.message || (ar ? 'تعذر إجراء مراجعة السلامة الدوائية.' : 'Could not run the medication safety review.'));
      }
      setReport(body.data.safety as MedicationSafetyReport);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إجراء مراجعة السلامة الدوائية.' : 'Could not run the medication safety review.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-start"
      >
        <span className="flex items-center gap-2 text-[10px] font-bold text-navy-900">
          <ShieldAlert className="h-3.5 w-3.5 text-blue-600" />
          {ar ? 'فحص أدوية مقترحة قبل الوصف' : 'Check proposed medicines before prescribing'}
        </span>
        <span className="rounded-full bg-white px-2 py-0.5 text-[8px] font-bold text-slate-500 ring-1 ring-slate-200">
          {open ? (ar ? 'إغلاق' : 'Close') : ar ? 'فتح' : 'Open'}
        </span>
      </button>

      {open ? (
        <div className="space-y-3 border-t border-slate-200 p-3">
          <p className="text-[9px] leading-5 text-slate-500">
            {ar
              ? 'يقارن الفحص الأدوية المقترحة بقائمة أدوية المريض وحساسياته ووظائف كليته. لا ينشئ وصفة ولا يعدل جرعة.'
              : 'The check compares proposed medicines with the patient’s active list, allergies, and kidney function. It does not create a prescription or adjust a dose.'}
          </p>

          {rows.map((row, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-[1.4fr_0.8fr_0.8fr_auto]">
              <label className="block">
                <span className="mb-1 block text-[8px] font-bold text-slate-400">{ar ? 'اسم الدواء' : 'Medicine name'}</span>
                <input
                  value={row.medicationName}
                  onChange={(event) => updateRow(index, { medicationName: event.target.value })}
                  placeholder={ar ? 'مثال: وارفارين' : 'e.g. warfarin'}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-[10px] font-semibold text-navy-900 outline-none focus:border-blue-400"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[8px] font-bold text-slate-400">{ar ? 'الجرعة' : 'Dose'}</span>
                <input
                  value={row.dose}
                  onChange={(event) => updateRow(index, { dose: event.target.value })}
                  placeholder="5 mg"
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-[10px] font-semibold text-navy-900 outline-none focus:border-blue-400"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[8px] font-bold text-slate-400">{ar ? 'التكرار' : 'Frequency'}</span>
                <input
                  value={row.frequency}
                  onChange={(event) => updateRow(index, { frequency: event.target.value })}
                  placeholder={ar ? 'مرة يوميًا' : 'once daily'}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-[10px] font-semibold text-navy-900 outline-none focus:border-blue-400"
                />
              </label>
              <button
                type="button"
                onClick={() => removeRow(index)}
                disabled={rows.length === 1}
                aria-label={ar ? 'حذف الدواء' : 'Remove medicine'}
                className="mt-[18px] grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-400 transition hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={addRow}
              disabled={rows.length >= 5}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" /> {ar ? 'إضافة دواء' : 'Add medicine'}
            </button>
            <button
              type="button"
              onClick={check}
              disabled={busy}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-[9px] font-bold text-white transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
              {ar ? 'فحص السلامة' : 'Check safety'}
            </button>
          </div>

          {error ? (
            <p className="flex items-start gap-1.5 rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-[9px] leading-5 text-rose-800">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {error}
            </p>
          ) : null}

          {report ? (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2 text-[8px] font-bold">
                <span className="rounded-full bg-white px-2 py-1 text-slate-500 ring-1 ring-slate-200">
                  {ar ? `${report.activeTherapies} دواء نشط` : `${report.activeTherapies} active medicines`}
                </span>
                <span className="rounded-full bg-white px-2 py-1 text-slate-500 ring-1 ring-slate-200">
                  {ar ? `${report.checks.length} تنبيه` : `${report.checks.length} alerts`}
                </span>
                {report.egfr ? (
                  <span className="rounded-full bg-white px-2 py-1 text-slate-500 ring-1 ring-slate-200">
                    eGFR {report.egfr.value} · {report.egfr.stage}
                  </span>
                ) : null}
              </div>

              {report.checks.length ? (
                report.checks.map((item) => (
                  <div key={item.key} className={cn('rounded-xl border p-3', severityTone[item.severity])}>
                    <div className="flex flex-wrap items-start justify-between gap-1">
                      <p className="flex items-center gap-1.5 text-[10px] font-bold">
                        <Pill className="h-3 w-3" /> {item.title[locale]}
                      </p>
                      <span className="rounded-full bg-white/70 px-2 py-0.5 text-[8px] font-bold">{severityLabel[item.severity][locale]}</span>
                    </div>
                    <p className="mt-1 text-[9px] leading-5">{item.detail[locale]}</p>
                    <p className="mt-1 text-[9px] font-semibold leading-5">{item.recommendation[locale]}</p>
                    <p className="mt-1 text-[8px] opacity-70">
                      {item.sourceUrl ? <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">{item.source[locale]}</a> : item.source[locale]}
                    </p>
                    {item.knowledge ? (
                      <div className="mt-1.5 space-y-1 rounded-lg bg-white/60 p-2 text-[8px] leading-4 text-slate-600">
                        <p>
                          <span className="font-bold">{ar ? 'السبب:' : 'Reason:'}</span> {item.knowledge.reason}
                        </p>
                        <p>
                          <span className="font-bold">{ar ? 'المراجعة:' : 'Review:'}</span> {item.knowledge.reviewStatus}
                          {' · '}
                          {item.knowledge.reviewedAt.slice(0, 10)}
                        </p>
                        {item.knowledge.evidence.map((evidence) => (
                          <p key={`${evidence.evidenceId}:${evidence.relation}`}>
                            <span className="font-bold">{ar ? 'الدليل:' : 'Evidence:'}</span>{' '}
                            {evidence.url ? (
                              <a href={evidence.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                                {evidence.title}
                              </a>
                            ) : (
                              evidence.title
                            )}
                            {' — '}
                            {[evidence.sourceName, evidence.sourceVersion, evidence.relation, evidence.approvalStatus, evidence.reviewedAt?.slice(0, 10)].filter(Boolean).join(' · ')}
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))
              ) : (
                <p className="flex items-start gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-[9px] leading-5 text-emerald-900">
                  <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0" />
                  {ar
                    ? 'لم تنطلق قواعد الفحص المعتمدة الحالية. هذا لا يعني انعدام الخطر؛ التغطية غير كاملة، راجع المرجع الدوائي والصيدلي.'
                    : 'No current approved rule fired. This does not mean there is no risk; coverage is incomplete, so review a drug reference and pharmacist.'}
                </p>
              )}

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[9px] leading-5 text-amber-950">
                <p className="font-bold">{ar ? 'تغطية محدودة وغير كاملة' : 'Limited, incomplete coverage'}</p>
                <p className="mt-1">{report.coverage.disclaimer[locale]}</p>
                <p className="mt-1 text-[8px] opacity-80">
                  {ar
                    ? `قواعد التفاعل المعتمدة: ${report.coverage.interactionRuleCount} · قواعد السلامة المعتمدة: ${report.coverage.approvedSafetyRuleCount} · الأدلة المعتمدة: ${report.coverage.approvedEvidenceCount} · مرشحات بانتظار المراجعة: ${report.coverage.pendingCandidateCount} · قواعد مستبعدة: ${report.coverage.excludedUnapprovedRuleCount}`
                    : `Approved interaction rules: ${report.coverage.interactionRuleCount} · approved safety rules: ${report.coverage.approvedSafetyRuleCount} · approved evidence: ${report.coverage.approvedEvidenceCount} · pending candidates: ${report.coverage.pendingCandidateCount} · excluded rules: ${report.coverage.excludedUnapprovedRuleCount}`}
                </p>
                {report.coverage.warnings.map((warning, index) => (
                  <p key={index} className="mt-1 text-[8px] opacity-80">• {warning[locale]}</p>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function ClinicalCoverageNote({ locale, text }: { locale: 'ar' | 'en'; text: ClinicalText }) {
  return <p className="text-[9px] leading-5 text-slate-400">{text[locale]}</p>;
}
