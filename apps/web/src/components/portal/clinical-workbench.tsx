'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Calculator, CheckCircle2, Info, Loader2, Save, ShieldAlert, ShieldCheck } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type {
  CalculatorCategory,
  CalculatorResult,
  CalculatorValues,
  ClinicalText,
  PublicCalculatorDefinition,
} from '@nabd/core';

export type SavedCalculationView = {
  id: string;
  calculatorId: string;
  title: string;
  category: string;
  inputs: Record<string, unknown>;
  output: {
    value: number | null;
    display: string;
    unit?: string;
    interpretation: ClinicalText;
    severity: 'info' | 'low' | 'moderate' | 'high';
    breakdown?: { label: ClinicalText; value: string }[];
    warnings?: ClinicalText[];
  };
  encounterId?: string | null;
  createdAt: string;
  doctorName: string;
};

const severityTone = {
  high: 'border-rose-200 bg-rose-50 text-rose-900',
  moderate: 'border-amber-200 bg-amber-50 text-amber-900',
  low: 'border-blue-200 bg-blue-50 text-blue-900',
  info: 'border-emerald-200 bg-emerald-50 text-emerald-900',
} as const;

function initialValues(
  calculator: PublicCalculatorDefinition | undefined,
  patientDefaults: Record<string, string | number | boolean>,
): CalculatorValues {
  if (!calculator) return {};
  const values: CalculatorValues = {};
  for (const field of calculator.fields) {
    const patientValue = patientDefaults[field.id];
    if (patientValue !== undefined && patientValue !== null) values[field.id] = patientValue;
    else if (field.defaultValue !== undefined) values[field.id] = field.defaultValue;
    else if (field.type === 'boolean') values[field.id] = false;
  }
  return values;
}

export function ClinicalWorkbench({
  locale,
  patientId,
  organizationId,
  calculators,
  categories,
  patientDefaults,
  encounters,
  saved,
}: {
  locale: 'ar' | 'en';
  patientId: string;
  organizationId: string;
  calculators: PublicCalculatorDefinition[];
  categories: { id: CalculatorCategory; label: ClinicalText }[];
  patientDefaults: Record<string, string | number | boolean>;
  encounters: { id: string; label: string }[];
  saved: SavedCalculationView[];
}) {
  const ar = locale === 'ar';
  const firstCalculator = calculators[0];
  const [activeCategory, setActiveCategory] = useState<CalculatorCategory>(firstCalculator?.category ?? 'vitals');
  const [selectedId, setSelectedId] = useState(firstCalculator?.id ?? '');
  const [values, setValues] = useState<CalculatorValues>(() => initialValues(firstCalculator, patientDefaults));
  const [encounterId, setEncounterId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CalculatorResult | null>(null);
  const [savedList, setSavedList] = useState<SavedCalculationView[]>(saved);

  const selected = useMemo(() => calculators.find((calculator) => calculator.id === selectedId), [calculators, selectedId]);
  const visible = useMemo(() => calculators.filter((calculator) => calculator.category === activeCategory), [calculators, activeCategory]);

  function selectCalculator(id: string) {
    const calculator = calculators.find((item) => item.id === id);
    setSelectedId(id);
    setValues(initialValues(calculator, patientDefaults));
    setResult(null);
    setError('');
  }

  function selectCategory(category: CalculatorCategory) {
    setActiveCategory(category);
    const next = calculators.find((calculator) => calculator.category === category);
    if (next) selectCalculator(next.id);
  }

  function setValue(id: string, value: string | number | boolean) {
    setValues((current) => ({ ...current, [id]: value }));
    setResult(null);
    setError('');
  }

  async function submit() {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/v1/clinical/patients/${patientId}/calculations`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          organizationId,
          calculatorId: selected.id,
          inputs: values,
          ...(encounterId ? { encounterId } : {}),
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        const details = body?.error?.details;
        const detailMessage = Array.isArray(details) && details[0]?.message ? ` — ${details[0].message}` : '';
        throw new Error((body?.error?.message || (ar ? 'تعذر إجراء الحساب.' : 'Could not run the calculation.')) + detailMessage);
      }
      setResult(body.data.result as CalculatorResult);
      const savedRow = body.data.calculation as {
        id: string;
        calculatorId: string;
        title: string;
        category: string;
        inputs: Record<string, unknown>;
        output: SavedCalculationView['output'];
        encounterId?: string | null;
        createdAt: string;
        doctorProfile?: { user?: { name?: string } } | null;
      };
      setSavedList((current) => [
        {
          id: savedRow.id,
          calculatorId: savedRow.calculatorId,
          title: savedRow.title,
          category: savedRow.category,
          inputs: savedRow.inputs,
          output: savedRow.output,
          encounterId: savedRow.encounterId ?? null,
          createdAt: savedRow.createdAt,
          doctorName: savedRow.doctorProfile?.user?.name ?? '',
        },
        ...current,
      ]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ar ? 'تعذر إجراء الحساب.' : 'Could not run the calculation.');
    } finally {
      setBusy(false);
    }
  }

  if (!calculators.length) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[10px] leading-5 text-amber-950">
        <p className="flex items-center gap-1.5 text-[11px] font-bold">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          {ar ? 'لا توجد حاسبات معتمدة سريريًا للحفظ في الملف بعد' : 'No clinically approved calculators available to save yet'}
        </p>
        <p className="mt-1.5">
          {ar
            ? 'يمكنك معاينة جميع الحاسبات الـ 22 ومراجعة حالة اعتماد كل نسخة من صفحة الذكاء السريري. حفظ نتيجة في ملف المريض يتطلب نسخة معتمدة ومنشورة من مراجع سريري مؤهل ضمن نافذة الصلاحية.'
            : 'You can preview all 22 calculators and check the approval status of each version from the clinical intelligence page. Saving a result in the patient file requires a version approved and published by a qualified clinical reviewer within its validity window.'}
        </p>
        <Link href="/doctor/clinical" className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 text-[10px] font-bold text-white">
          <Calculator className="h-3.5 w-3.5" />
          {ar ? 'عرض الحاسبات وحالة الاعتماد' : 'View calculators and review status'}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <h2 className="flex items-center gap-2 text-xs font-bold text-navy-900">
              <Calculator className="h-4 w-4 text-blue-600" />
              {ar ? 'حاسبة سريرية' : 'Clinical calculator'}
            </h2>
            <span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-bold text-slate-500">
              {ar ? 'تُحفظ النتيجة في الملف' : 'Result saved to chart'}
            </span>
          </div>

          <div className="space-y-3 p-4">
            <div className="flex flex-wrap gap-1.5">
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => selectCategory(category.id)}
                  className={cn(
                    'h-8 rounded-xl px-3 text-[10px] font-bold transition',
                    activeCategory === category.id ? 'bg-navy-900 text-white' : 'bg-slate-50 text-slate-500 hover:bg-slate-100',
                  )}
                >
                  {category.label[locale]}
                </button>
              ))}
            </div>

            <label className="block">
              <span className="mb-1 block text-[9px] font-bold text-slate-400">{ar ? 'اختر الحاسبة' : 'Choose a calculator'}</span>
              <select
                value={selectedId}
                onChange={(event) => selectCalculator(event.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400 focus:bg-white"
              >
                {visible.map((calculator) => (
                  <option key={calculator.id} value={calculator.id}>
                    {calculator.title[locale]}
                  </option>
                ))}
              </select>
            </label>

            {selected ? (
              <>
                <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3">
                  <p className="text-[10px] leading-5 text-blue-900">{selected.description[locale]}</p>
                  <p dir="ltr" className="mt-1.5 break-words font-mono text-[9px] leading-5 text-blue-700">{selected.formula}</p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {selected.fields.map((field) => {
                    const inputId = `${selected.id}-${field.id}`;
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
                        <span className="mb-1 flex items-center justify-between gap-2 text-[9px] font-bold text-slate-500">
                          <span>{field.label[locale]}</span>
                          {field.unit ? <span className="font-mono text-[8px] text-slate-400">{field.unit}</span> : null}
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
                        {field.help ? <span className="mt-1 block text-[8px] leading-4 text-slate-400">{field.help[locale]}</span> : null}
                      </label>
                    );
                  })}
                </div>

                {encounters.length ? (
                  <label className="block">
                    <span className="mb-1 block text-[9px] font-bold text-slate-400">{ar ? 'ربط النتيجة بزيارة (اختياري)' : 'Link result to an encounter (optional)'}</span>
                    <select
                      value={encounterId}
                      onChange={(event) => setEncounterId(event.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-[11px] font-semibold text-navy-900 outline-none focus:border-blue-400 focus:bg-white"
                    >
                      <option value="">{ar ? 'بدون ربط بزيارة' : 'No encounter link'}</option>
                      {encounters.map((encounter) => (
                        <option key={encounter.id} value={encounter.id}>{encounter.label}</option>
                      ))}
                    </select>
                  </label>
                ) : null}

                <button
                  type="button"
                  onClick={submit}
                  disabled={busy}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-[10px] font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {ar ? 'احسب واحفظ في الملف' : 'Calculate and save to chart'}
                </button>

                {error ? (
                  <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[10px] leading-5 text-rose-800">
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
                        <ShieldCheck className="h-3 w-3" />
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
                    <p className="mt-2 text-[8px] font-semibold opacity-60">{ar ? 'حُفظت النتيجة مع المدخلات والنسخة في سجل المريض.' : 'The result, inputs, and version were saved in the patient record.'}</p>
                  </div>
                ) : null}

                <details className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <summary className="cursor-pointer list-none text-[9px] font-bold text-slate-500">{ar ? 'المراجع والقيود' : 'References and limitations'}</summary>
                  <div className="mt-2 space-y-2">
                    <ul className="space-y-1">
                      {selected.references.map((reference) => (
                        <li key={reference.label.en} className="text-[9px] leading-5 text-slate-600">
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
                    <ul className="space-y-1">
                      {selected.limitations.map((limitation) => (
                        <li key={limitation.en} className="flex items-start gap-1.5 text-[9px] leading-5 text-slate-500">
                          <Info className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" /> {limitation[locale]}
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
              </>
            ) : (
              <p className="text-[10px] text-slate-400">{ar ? 'لا توجد حاسبة في هذا التصنيف.' : 'No calculators in this category.'}</p>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-4 py-3">
            <h2 className="text-xs font-bold text-navy-900">{ar ? 'آخر الحسابات المحفوظة' : 'Recent saved calculations'}</h2>
            <p className="mt-1 text-[9px] text-slate-400">{ar ? 'مرتبطة بهذا المريض وهذه المؤسسة.' : 'Linked to this patient and organization.'}</p>
          </div>
          <div className="max-h-[520px] space-y-2 overflow-y-auto p-3">
            {savedList.length ? savedList.map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[10px] font-bold text-navy-900">{item.title}</p>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[8px] font-bold text-slate-500">{item.output.severity}</span>
                </div>
                <p className="mt-1 text-lg font-extrabold tabular-nums text-navy-900">{item.output.display}</p>
                <p className="mt-1 text-[9px] leading-5 text-slate-500">{item.output.interpretation[locale]}</p>
                <p className="mt-1.5 text-[8px] text-slate-400">
                  {new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
                    calendar: 'gregory',
                    numberingSystem: 'latn',
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(item.createdAt))}
                  {item.doctorName ? ` · ${item.doctorName}` : ''}
                </p>
              </div>
            )) : (
              <p className="px-2 py-6 text-center text-[10px] text-slate-400">{ar ? 'لا حسابات محفوظة بعد.' : 'No saved calculations yet.'}</p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-[9px] leading-5 text-emerald-950">
          <p className="flex items-center gap-1.5 font-bold"><CheckCircle2 className="h-3.5 w-3.5" />{ar ? 'ما الذي يُحفظ؟' : 'What is saved?'}</p>
          <p className="mt-1">
            {ar
              ? 'المدخلات والنتيجة والنسخة وتاريخ الحساب واسم الطبيب. يمكن الرجوع إليها لاحقًا دون إعادة الحساب.'
              : 'Inputs, result, version, timestamp, and doctor. You can review them later without recalculating.'}
          </p>
        </div>
      </div>
    </div>
  );
}
