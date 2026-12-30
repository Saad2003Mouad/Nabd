import Link from 'next/link';
import { ArrowRight, Calculator, FlaskConical, HeartPulse, Info, ShieldCheck, Sparkles, Stethoscope, Users } from 'lucide-react';
import { prisma } from '@nabd/db';
import { calculatorCategories, calculatorRegistryVersionUsable, listCalculators } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { Panel } from '@/components/portal/ui';

export default async function DoctorClinicalHubPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { doctorProfileId } = await requireDoctor('/doctor/clinical');

  const [approvedVersions, appointments] = await Promise.all([
    prisma.clinicalCalculatorVersion.findMany({
      where: { reviewStatus: 'APPROVED', reviewedAt: { not: null }, publishedAt: { not: null } },
      select: {
        version: true,
        reviewStatus: true,
        reviewedAt: true,
        publishedAt: true,
        effectiveAt: true,
        expiresAt: true,
        calculator: { select: { code: true } },
      },
    }),
    prisma.appointment.findMany({
      where: { doctorProfileId },
      orderBy: { startAt: 'desc' },
      take: 40,
      select: {
        startAt: true,
        organizationPatient: {
          select: {
            patientProfileId: true,
            organizationId: true,
            organization: { select: { name: true } },
            patientProfile: { select: { user: { select: { name: true } } } },
          },
        },
      },
    }),
  ]);

  const allCalculators = listCalculators();
  const approvedKeys = new Set(
    approvedVersions
      .filter((row) => row.calculator?.code && calculatorRegistryVersionUsable(row))
      .map((row) => `${row.calculator.code}:${row.version}`),
  );
  const calculators = allCalculators.filter((calculator) => approvedKeys.has(`${calculator.id}:${calculator.version}`));
  const availableCategories = new Set(calculators.map((calculator) => calculator.category));
  const categories = calculatorCategories().filter((category) => availableCategories.has(category.id));
  const uniquePatients = new Map<string, { patientProfileId: string; organizationId: string; name: string; organization: string; lastAt: Date }>();
  for (const appointment of appointments) {
    const key = `${appointment.organizationPatient.patientProfileId}:${appointment.organizationPatient.organizationId}`;
    if (uniquePatients.has(key)) continue;
    uniquePatients.set(key, {
      patientProfileId: appointment.organizationPatient.patientProfileId,
      organizationId: appointment.organizationPatient.organizationId,
      name: appointment.organizationPatient.patientProfile.user.name,
      organization: appointment.organizationPatient.organization.name,
      lastAt: appointment.startAt,
    });
  }
  const recentPatients = [...uniquePatients.values()].slice(0, 8);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-blue-50/60 p-5">
        <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-blue-600 rtl:tracking-normal">
          <Sparkles className="h-3.5 w-3.5" /> {ar ? 'الذكاء السريري' : 'Clinical intelligence'}
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy-900">{ar ? 'دعم القرار السريري' : 'Clinical decision support'}</h1>
        <p className="mt-1 max-w-3xl text-[11px] leading-6 text-slate-500">
          {ar
            ? 'حاسبات سريرية موثقة، توجهات مختبر، مراجعة سلامة دوائية، وتنبيهات دعم قرار — داخل ملف المريض وبموجب العلاقة العلاجية والموافقات. المحتوى لا يشخّص ولا يصف دواءً تلقائيًا، ويحتاج اعتمادًا من مراجعين سريريين قبل الاعتماد السريري الواسع.'
            : 'Documented clinical calculators, laboratory trends, medication-safety review, and decision-support alerts — inside the patient file and under the clinical relationship and consents. The content does not diagnose or prescribe automatically and requires clinician sign-off before broad clinical adoption.'}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/doctor/patients" className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-navy-900 px-4 text-[10px] font-bold text-white">
            <Users className="h-3.5 w-3.5" /> {ar ? 'اختر مريضًا' : 'Choose a patient'}
          </Link>
          <span className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-[10px] font-semibold text-slate-500">
            <Calculator className="h-3.5 w-3.5 text-blue-600" /> {calculators.length} {ar ? 'حاسبة معتمدة ومنشورة' : 'approved & published calculators'}
          </span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.45fr_0.55fr]">
        <div className="space-y-4">
          {categories.map((category) => {
            const items = calculators.filter((calculator) => calculator.category === category.id);
            if (!items.length) return null;
            return (
              <Panel key={category.id} title={category.label[locale]}>
                <div className="grid gap-2 sm:grid-cols-2">
                  {items.map((calculator) => (
                    <div key={calculator.id} className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[10px] font-bold text-navy-900">{calculator.title[locale]}</p>
                        <span className="rounded-full bg-white px-1.5 py-0.5 text-[7px] font-bold text-slate-400 ring-1 ring-slate-200">v{calculator.version}</span>
                      </div>
                      <p className="mt-1 text-[9px] leading-5 text-slate-500">{calculator.description[locale]}</p>
                      <p dir="ltr" className="mt-1.5 break-words rounded-lg bg-white px-2 py-1.5 font-mono text-[8px] leading-4 text-slate-500">{calculator.formula}</p>
                      <p className="mt-1.5 flex items-start gap-1 text-[8px] leading-4 text-slate-400">
                        <Info className="mt-0.5 h-2.5 w-2.5 shrink-0" />
                        {ar ? `${calculator.limitations.length} قيود موثقة` : `${calculator.limitations.length} documented limits`}
                      </p>
                    </div>
                  ))}
                </div>
              </Panel>
            );
          })}

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[9px] leading-5 text-amber-950">
            <p className="flex items-center gap-1.5 text-[10px] font-bold"><ShieldCheck className="h-3.5 w-3.5" />{ar ? 'حدود الاستخدام السريري' : 'Clinical use limits'}</p>
            <ul className="mt-1.5 space-y-1">
              <li>• {ar ? 'النتائج تُحفظ مع المعادلة والنسخة والمدخلات والتاريخ وهوية الطبيب، ويمكن مراجعتها لاحقًا.' : 'Results are saved with formula version, inputs, date, and doctor identity, and can be reviewed later.'}</li>
              <li>• {ar ? 'فحص التفاعلات الدوائية الحالي قواعد أولية محدودة، وليس قاعدة بيانات دوائية مرخّصة. يلزم مرجع محدث ومراجعة صيدلي سريري.' : 'The current interaction check is a limited starter rule set, not a licensed drug database. A current reference and clinical pharmacist review are required.'}</li>
              <li>• {ar ? 'مقارنات المختبر تحترم الوحدة والمختبر والنطاق المرجعي، والاختلاف قد يكون قياسيًا لا مرضيًا.' : 'Laboratory comparisons respect unit, laboratory, and reference range; a difference may be analytical rather than pathological.'}</li>
              <li>• {ar ? 'لا وصف تلقائي، ولا تشخيص تلقائي، ولا توقيع نيابة عن الطبيب.' : 'No automatic prescribing, automatic diagnosis, or signing on the doctor’s behalf.'}</li>
            </ul>
          </div>
        </div>

        <div className="space-y-3">
          <Panel title={ar ? 'مرضى حديثون' : 'Recent patients'}>
            {recentPatients.length ? (
              <div className="space-y-2">
                {recentPatients.map((patient) => (
                  <Link
                    key={`${patient.patientProfileId}:${patient.organizationId}`}
                    href={`/doctor/patients/${patient.patientProfileId}/clinical?organization=${patient.organizationId}`}
                    prefetch={false}
                    className="flex items-center gap-2 rounded-xl border border-slate-100 p-2.5 transition hover:border-blue-200 hover:bg-blue-50/40"
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600"><Stethoscope className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[10px] font-bold text-navy-900">{patient.name}</span>
                      <span className="block truncate text-[8px] text-slate-400">{patient.organization} · {patient.lastAt.toISOString().slice(0, 10)}</span>
                    </span>
                    <ArrowRight className="h-3 w-3 text-slate-300 rtl:rotate-180" />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="py-4 text-center text-[10px] leading-5 text-slate-400">
                {ar ? 'لا مرضى مرتبطون بمواعيد بعد. افتح ملف المريض من قائمة المرضى.' : 'No patients linked to appointments yet. Open a patient file from the patients list.'}
              </p>
            )}
          </Panel>

          <Panel title={ar ? 'ما الذي يظهر داخل ملف المريض؟' : 'What appears inside the patient file?'}>
            <ul className="space-y-2.5 text-[9px] leading-5 text-slate-500">
              <li className="flex items-start gap-1.5"><HeartPulse className="mt-0.5 h-3 w-3 shrink-0 text-rose-500" />{ar ? 'تنبيهات دعم قرار مرتبة حسب الخطورة، مع مصدر وتوصية وحدود.' : 'Decision alerts ranked by severity, each with source, recommendation, and limits.'}</li>
              <li className="flex items-start gap-1.5"><ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />{ar ? 'مراجعة الحساسيات والتكرار والتفاعلات والجرعات الكلوية، وفحص أدوية مقترحة قبل الوصف.' : 'Allergy, duplicate, interaction, and renal review, plus proposed-medicine checks before prescribing.'}</li>
              <li className="flex items-start gap-1.5"><FlaskConical className="mt-0.5 h-3 w-3 shrink-0 text-blue-500" />{ar ? 'توجهات المختبر مع الوحدة والمختبر والنطاق المرجعي وتنبيهات التغير الملحوظ.' : 'Lab trends with unit, laboratory, reference range, and marked-change flags.'}</li>
              <li className="flex items-start gap-1.5"><Calculator className="mt-0.5 h-3 w-3 shrink-0 text-violet-500" />{ar ? 'حاسبات في المؤشرات الحيوية والمخاطر والقلب والأدوية والأطفال والمختبر.' : 'Vital-sign, risk, cardiology, drug, pediatric, and laboratory calculators.'}</li>
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
