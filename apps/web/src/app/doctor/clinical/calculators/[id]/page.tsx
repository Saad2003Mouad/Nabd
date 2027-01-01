import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle, ArrowLeft, BookOpen, Calculator, CheckCircle2, ClipboardList, Info, ShieldAlert, ShieldCheck } from 'lucide-react';
import { prisma } from '@nabd/db';
import { calculatorCategories, calculatorRegistryVersionUsable, listCalculators } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { Panel } from '@/components/portal/ui';
import { CalculatorPreview } from '@/components/portal/calculator-preview';

function formatDate(value: Date | null, locale: 'ar' | 'en') {
  if (!value) return '—';
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-US', {
    calendar: 'gregory',
    numberingSystem: 'latn',
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(value);
}

export default async function DoctorCalculatorPage({ params }: { params: Promise<{ id: string }> }) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  await requireDoctor('/doctor/clinical');
  const { id } = await params;
  const calculator = listCalculators().find((item) => item.id === id);
  if (!calculator) notFound();

  const versions = await prisma.clinicalCalculatorVersion.findMany({
    where: { calculator: { code: calculator.id } },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      version: true,
      reviewStatus: true,
      reviewedAt: true,
      publishedAt: true,
      effectiveAt: true,
      expiresAt: true,
    },
  });
  const matching = versions.find((row) => row.version === calculator.version) ?? null;
  const clinicallyUsable = calculatorRegistryVersionUsable(matching);
  const category = calculatorCategories().find((item) => item.id === calculator.category);
  const siblings = listCalculators().filter((item) => item.category === calculator.category && item.id !== calculator.id);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <Link href="/doctor/clinical" className="inline-flex items-center gap-1.5 text-[10px] font-bold text-blue-700">
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> {ar ? 'كل الحاسبات السريرية' : 'All clinical calculators'}
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-blue-600 rtl:tracking-normal">
              <Calculator className="h-3.5 w-3.5" /> {category?.label[locale] ?? calculator.category}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900">{calculator.title[locale]}</h1>
            <p className="mt-1 max-w-3xl text-[11px] leading-6 text-slate-600">{calculator.description[locale]}</p>
          </div>
          <span
            className={
              clinicallyUsable
                ? 'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[10px] font-bold text-emerald-800'
                : 'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[10px] font-bold text-amber-900'
            }
          >
            {clinicallyUsable ? <CheckCircle2 className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
            {clinicallyUsable
              ? ar
                ? 'معتمدة ومنشورة سريريًا'
                : 'Approved & published clinically'
              : ar
                ? 'غير معتمدة للاستخدام السريري بعد'
                : 'Not clinically approved yet'}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <p className="text-[8px] font-bold uppercase tracking-wide text-slate-500">{ar ? 'النسخة' : 'Version'}</p>
            <p className="mt-1 text-[11px] font-extrabold text-navy-900">v{calculator.version}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <p className="text-[8px] font-bold uppercase tracking-wide text-slate-500">{ar ? 'حالة المراجعة' : 'Review status'}</p>
            <p className="mt-1 text-[11px] font-extrabold text-navy-900">{matching?.reviewStatus ?? (ar ? 'غير مسجلة في السجل' : 'Not in registry')}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <p className="text-[8px] font-bold uppercase tracking-wide text-slate-500">{ar ? 'تاريخ المراجعة' : 'Reviewed at'}</p>
            <p className="mt-1 text-[11px] font-extrabold text-navy-900">{formatDate(matching?.reviewedAt ?? null, locale)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <p className="text-[8px] font-bold uppercase tracking-wide text-slate-500">{ar ? 'تاريخ النشر' : 'Published at'}</p>
            <p className="mt-1 text-[11px] font-extrabold text-navy-900">{formatDate(matching?.publishedAt ?? null, locale)}</p>
          </div>
        </div>

        {!clinicallyUsable ? (
          <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[10px] leading-5 text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {ar
              ? 'هذه الحاسبة متاحة للمعاينة التعليمية فقط. لا توجد نسخة معتمدة من مراجع سريري مؤهل ومنشورة ضمن نافذة الصلاحية، لذا يرفض الخادم حفظ أي نتيجة في ملف المريض. لا تُستخدم المعاينة لاتخاذ قرار علاجي.'
              : 'This calculator is available for educational preview only. No version has been approved by a qualified clinical reviewer and published within its validity window, so the server rejects saving any result to a patient file. Do not use the preview for treatment decisions.'}
          </p>
        ) : (
          <p className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[10px] leading-5 text-emerald-950">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            {ar
              ? 'النسخة معتمدة ومنشورة ضمن نافذة الصلاحية. يمكن حفظ النتائج داخل ملف المريض ضمن العلاقة العلاجية، مع تسجيل المدخلات والنسخة وهوية الطبيب في سجل التدقيق.'
              : 'This version is approved and published within its validity window. Results can be saved inside a patient file within the care relationship, with inputs, version, and doctor identity audited.'}
          </p>
        )}
      </div>

      <CalculatorPreview locale={locale} calculator={calculator} clinicallyUsable={clinicallyUsable} />

      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.6fr]">
        <Panel title={ar ? 'سجل نسخ الحاسبة' : 'Calculator version registry'}>
          {versions.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-[9px]">
                <thead className="text-[8px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="py-1.5 text-start">{ar ? 'النسخة' : 'Version'}</th>
                    <th className="px-1.5 py-1.5 text-start">{ar ? 'حالة المراجعة' : 'Review'}</th>
                    <th className="px-1.5 py-1.5 text-start">{ar ? 'تاريخ المراجعة' : 'Reviewed'}</th>
                    <th className="px-1.5 py-1.5 text-start">{ar ? 'النشر' : 'Published'}</th>
                    <th className="px-1.5 py-1.5 text-start">{ar ? 'قابلة للاستخدام' : 'Usable'}</th>
                  </tr>
                </thead>
                <tbody>
                  {versions.map((row) => (
                    <tr key={row.id} className="border-t border-slate-100">
                      <td className="py-2 font-bold text-navy-900">v{row.version}</td>
                      <td className="px-1.5 py-2 text-slate-600">{row.reviewStatus}</td>
                      <td className="px-1.5 py-2 text-slate-600">{formatDate(row.reviewedAt, locale)}</td>
                      <td className="px-1.5 py-2 text-slate-600">{formatDate(row.publishedAt, locale)}</td>
                      <td className="px-1.5 py-2">
                        {calculatorRegistryVersionUsable(row) ? (
                          <span className="font-bold text-emerald-700">{ar ? 'نعم' : 'Yes'}</span>
                        ) : (
                          <span className="font-bold text-amber-700">{ar ? 'لا' : 'No'}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[10px] leading-5 text-slate-600">
              {ar
                ? 'لا توجد نسخ مسجلة لهذه الحاسبة بعد. الحاسبة موجودة في كود المكتبة السريرية، لكنها غير معتمدة في سجل المعرفة السريرية.'
                : 'No registry versions exist for this calculator yet. The calculator exists in the clinical library code but is not approved in the clinical knowledge registry.'}
            </p>
          )}
        </Panel>

        <div className="space-y-3">
          <Panel title={ar ? 'بيانات الحاسبة' : 'Calculator details'}>
            <ul className="space-y-2 text-[10px] leading-5 text-slate-600">
              <li className="flex items-start gap-1.5"><ClipboardList className="mt-0.5 h-3 w-3 shrink-0 text-blue-600" />{ar ? `${calculator.fields.length} حقل إدخال` : `${calculator.fields.length} input fields`}</li>
              <li className="flex items-start gap-1.5"><BookOpen className="mt-0.5 h-3 w-3 shrink-0 text-blue-600" />{ar ? `${calculator.references.length} مرجع` : `${calculator.references.length} references`}</li>
              <li className="flex items-start gap-1.5"><Info className="mt-0.5 h-3 w-3 shrink-0 text-slate-500" />{ar ? `${calculator.limitations.length} قيود موثقة` : `${calculator.limitations.length} documented limits`}</li>
            </ul>
          </Panel>

          {siblings.length ? (
            <Panel title={ar ? 'حاسبات أخرى في التصنيف' : 'More in this category'}>
              <div className="grid gap-1.5">
                {siblings.map((item) => (
                  <Link key={item.id} href={`/doctor/clinical/calculators/${item.id}`} className="rounded-lg border border-slate-100 px-2.5 py-2 text-[10px] font-semibold text-navy-900 transition hover:border-blue-200 hover:bg-blue-50/40">
                    {item.title[locale]}
                  </Link>
                ))}
              </div>
            </Panel>
          ) : null}

          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-[10px] leading-5 text-slate-600">
            <p className="flex items-center gap-1.5 font-bold text-navy-900"><ShieldCheck className="h-3.5 w-3.5 text-blue-600" />{ar ? 'الاستخدام السريري الآمن' : 'Safe clinical use'}</p>
            <p className="mt-1.5">
              {ar
                ? 'المعاينة لا تنشئ وصفة ولا تشخّص ولا تستبدل الحكم السريري. أي اعتماد سريري يتطلب مراجعة بشرية موثقة واختبارات تحقق قبل النشر.'
                : 'The preview does not prescribe, diagnose, or replace clinical judgement. Any clinical approval requires documented human review and validation tests before publication.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
