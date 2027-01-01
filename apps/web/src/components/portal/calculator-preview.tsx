'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Calculator, Info, Loader2, PlayCircle, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { CalculatorResult, CalculatorValues, ClinicalText, PublicCalculatorDefinition } from '@nabd/core';
import { cn } from '@nabd/ui-web';

const severityTone = {
  high: 'border-rose-200 bg-rose-50 text-rose-950',
  moderate: 'border-amber-200 bg-amber-50 text-amber-950',
  low: 'border-blue-200 bg-blue-50 text-blue-950',
  info: 'border-emerald-200 bg-emerald-50 text-emerald-950',
} as const;

type PreviewStatus = {
  reviewStatus: string | null;
  clinicallyUsable: boolean;
};

function initialValues(calculator: PublicCalculatorDefinition): CalculatorValues {
  const values: CalculatorValues = {};
  for (const field of calculator.fields) {
    if (field.defaultValue !== undefined) values[field.id] = field.defaultValue;
    else if (field.type === 'boolean') values[field.id] = false;
  }
  return values;
}

export function CalculatorPreview({
  locale,
  calculator,
  clinicallyUsable,
}: {
  locale: 'ar' | 'en';
  calculator: PublicCalculatorDefinition;
  clinicallyUsable: boolean;
}) {
  const ar = locale === 'ar';
  const [values, setValues] = useState<CalculatorValues>(() => initialValues(calculator));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CalculatorResult | null>(null);
  const [status, setStatus] = useState<PreviewStatus | null>(null);

  function setValue(id: string, value: string | number | boolean) {
    setValues((current) => ({ ...current, [id]: value }));
    setResult(null);
    setError('');
  }

  async function run() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/v1/clinical/calculators/preview', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ calculatorId: calculator.id, inputs: values }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = Array.isArray(body?.error?.details) && body.error.details[0]?.message ? ` — ${body.error.details[0].message}` : '';
        throw new Error((body?.error?.message || (ar ? 'تعذر تشغيل الحاسبة.' : 'Could not run the calculator.')) + detail);
      }
      setResult(body.data.result as CalculatorResult);
      setStatus(body.data.status as PreviewStatus);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر تشغيل الحاسبة.' : 'Could not run the calculator.');
    } finally {
      setBusy(false);
    }
  }

  const resultUsable = status?.clinicallyUsable ?? clinicallyUsable;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <h2 className="flex items-center gap-2 text-xs font-bold text-navy-900">
            <Calculator className="h-4 w-4 text-blue-600" />
            {ar ? 'معاينة الحاسبة' : 'Calculator preview'}
          </h2>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-bold text-slate-600">
            {ar ? 'لا تُحفظ النتيجة في وضع المعاينة' : 'Preview results are not saved'}
          </span>
        </div>
        <div className="space-y-3 p-4">
          <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3">
            <p className="text-[10px] leading-5 text-blue-900">{calculator.description[locale]}</p>
            <p dir="ltr" className="mt-1.5 break-words font-mono text-[9px] leading-5 text-blue-700">{calculator.formula}</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {calculator.fields.map((field) => {
              const inputId = `${calculator.id}-${field.id}`;
              if (field.type === 'boolean') {
                return (
                  <label key={field.id} htmlFor={inputId} className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5">
                    <input
                      id={inputId}
                      type="checkbox"
                      checked={values[field.id] === true}
                      onChange={(event) => setValue(field.id, event.target.checked)}
                      className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                    />
                    <span className="text-[10px] font-semibold leading-5 text-navy-800">{field.label[locale]}</span>
                  </label>
                );
              }
              return (
                <label key={field.id} htmlFor={inputId} className="block">
                  <span className="mb-1 flex items-center justify-between gap-2 text-[9px] font-bold text-slate-600">
                    <span>{field.label[locale]}</span>
                    {field.unit ? <span className="font-mono text-[8px] text-slate-500">{field.unit}</span> : null}
                  </span>
                  {field.type === 'select' ? (
                    <select
                      id={inputId}
                      value={String(values[field.id] ?? '')}
                      onChange={(event) => setValue(field.id, event.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400 focus:bg-white"
                    >
                      <option value="">{ar ? 'اختر…' : 'Select…'}</option>
                      {field.options?.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label[locale]}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={inputId}
                      type="number"
                      inputMode="decimal"
                      min={field.min}
                      max={field.max}
                      step={field.step ?? 'any'}
                      value={values[field.id] === undefined ? '' : String(values[field.id])}
                      onChange={(event) => setValue(field.id, event.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400 focus:bg-white"
                    />
                  )}
                  {field.help ? <span className="mt-1 block text-[8px] leading-4 text-slate-500">{field.help[locale]}</span> : null}
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={run}
              disabled={busy}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-[10px] font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlayCircle className="h-4 w-4" />}
              {ar ? 'تشغيل المعاينة' : 'Run preview'}
            </button>
            {clinicallyUsable ? (
              <Link href="/doctor/patients" className="inline-flex h-10 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-[10px] font-bold text-emerald-800">
                <ShieldCheck className="h-4 w-4" />
                {ar ? 'للحفظ السريري: افتح ملف مريض' : 'To save clinically: open a patient file'}
              </Link>
            ) : null}
          </div>

          {error ? (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[10px] leading-5 text-rose-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
            </p>
          ) : null}

          {result ? (
            <div className={cn('rounded-2xl border p-4', severityTone[result.output.severity])}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[9px] font-bold opacity-70">{result.title[locale]}</p>
                  <p className="mt-1 text-3xl font-extrabold tabular-nums">{result.output.display}</p>
                  {result.output.unit ? <p className="text-[9px] font-semibold opacity-70">{result.output.unit}</p> : null}
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2.5 py-1 text-[8px] font-bold">
                  <Info className="h-3 w-3" />
                  {ar ? `النسخة ${result.version}` : `Version ${result.version}`}
                </span>
              </div>
              <p className="mt-2 text-[10px] leading-5">{result.output.interpretation[locale]}</p>
              {result.output.breakdown?.length ? (
                <div className="mt-2 grid gap-1 sm:grid-cols-2">
                  {result.output.breakdown.map((row) => (
                    <div key={`${row.label.en}-${row.value}`} className="flex items-center justify-between gap-2 rounded-lg bg-white/60 px-2.5 py-1.5 text-[9px]">
                      <span className="opacity-70">{row.label[locale]}</span>
                      <span className="font-bold">{row.value}</span>
                    </div>
                  ))}
                </div>
              ) : null}
              {result.output.warnings?.length ? (
                <ul className="mt-2 space-y-1">
                  {result.output.warnings.map((warning) => (
                    <li key={warning.en} className="flex items-start gap-1.5 text-[9px] font-semibold">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {warning[locale]}
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className={cn('mt-2 flex items-start gap-1.5 rounded-lg bg-white/70 px-2.5 py-2 text-[9px] font-semibold leading-5', resultUsable ? 'text-emerald-900' : 'text-amber-900')}>
                {resultUsable ? <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0" /> : <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" />}
                {resultUsable
                  ? ar
                    ? 'هذه النسخة معتمدة ومنشورة؛ يمكن حفظ النتيجة داخل ملف المريض.'
                    : 'This version is approved and published; the result can be saved inside a patient file.'
                  : ar
                    ? 'هذه معاينة تعليمية غير محفوظة. النسخة غير معتمدة سريريًا بعد ولا يمكن حفظ نتيجتها في ملف المريض.'
                    : 'This is an unsaved educational preview. The version is not clinically approved yet and cannot be saved to a patient file.'}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="text-xs font-bold text-navy-900">{ar ? 'المراجع' : 'References'}</h3>
          <ul className="mt-2 space-y-1.5">
            {calculator.references.map((reference) => (
              <li key={reference.label.en} className="text-[10px] leading-5 text-slate-600">
                {reference.url ? (
                  <a href={reference.url} target="_blank" rel="noreferrer" className="font-semibold text-blue-700 underline decoration-blue-200">
                    {reference.label[locale]}
                  </a>
                ) : (
                  reference.label[locale]
                )}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="text-xs font-bold text-navy-900">{ar ? 'القيود والتحذيرات' : 'Limitations and cautions'}</h3>
          <ul className="mt-2 space-y-1.5">
            {calculator.limitations.map((limitation: ClinicalText) => (
              <li key={limitation.en} className="flex items-start gap-1.5 text-[10px] leading-5 text-slate-600">
                <Info className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" /> {limitation[locale]}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
