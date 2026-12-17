import { ShieldCheck, ShieldOff } from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requirePatient } from '@/lib/portal';
import { GrantConsentForm, RevokeConsentButton } from '@/components/portal/consent-actions';
import { EmptyState, PageHeader, Panel, StatusBadge } from '@/components/portal/ui';

const SCOPE_LABELS: Record<string, { ar: string; en: string }> = {
  ENCOUNTERS: { ar: 'الزيارات السريرية', en: 'Clinical visits' },
  PRESCRIPTIONS: { ar: 'الوصفات الطبية', en: 'Prescriptions' },
  LABS: { ar: 'نتائج المختبر', en: 'Lab results' },
  IMAGING: { ar: 'تقارير الأشعة', en: 'Imaging reports' },
  DOCUMENTS: { ar: 'المستندات الطبية', en: 'Medical documents' },
  ALLERGIES: { ar: 'الحساسية', en: 'Allergies' },
  FULL_RECORD: { ar: 'كل السجل السريري المتاح', en: 'All available clinical records' },
};

export default async function PatientConsentPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { patientProfileId } = await requirePatient('/patient/consent');

  const [consents, files] = await Promise.all([
    prisma.patientConsent.findMany({
      where: { patientProfileId },
      orderBy: { createdAt: 'desc' },
      include: {
        granteeOrganization: { select: { name: true, slug: true } },
        grantorOrganization: { select: { name: true } },
        events: { orderBy: { createdAt: 'desc' }, take: 3 },
      },
    }),
    prisma.organizationPatient.findMany({
      where: { patientProfileId, status: 'ACTIVE' },
      include: { organization: { select: { id: true, name: true } } },
      orderBy: { updatedAt: 'desc' },
    }),
  ]);

  const now = new Date();
  const active = consents.filter((consent) => consent.status === 'ACTIVE' && (!consent.expiresAt || consent.expiresAt > now));
  const history = consents.filter((consent) => consent.status !== 'ACTIVE' || (consent.expiresAt && consent.expiresAt <= now));
  const sourceOrganizations = files.filter((file) => file.status === 'ACTIVE').map((file) => ({ id: file.organization.id, name: file.organization.name }));

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الخصوصية والموافقات' : 'Privacy & consents'}
        subtitle={ar ? 'أنت تتحكم في الجهة التي يمكنها الوصول إلى سجلك، والنطاق، ومدة الموافقة.' : 'You control which organization can access your record, the scope, and how long it lasts.'}
      />

      <section className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-4">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700"><ShieldCheck className="h-5 w-5" /></span>
          <div>
            <p className="text-xs font-bold text-emerald-900">{ar ? 'موافقة صريحة ومحددة النطاق' : 'Explicit, scoped consent'}</p>
            <p className="mt-1 text-[10px] leading-6 text-emerald-800/80">
              {ar
                ? 'كل موافقة مرتبطة بمؤسسة محددة ونطاق محدد. يمكنك سحبها في أي وقت، ويُسجل السحب في سجل التدقيق.'
                : 'Each consent is tied to one organization and one scope. You can revoke it at any time; the change is audited.'}
            </p>
          </div>
        </div>
      </section>

      <Panel title={ar ? 'منح موافقة جديدة' : 'Grant new access'}>
        <GrantConsentForm locale={locale} sourceOrganizations={sourceOrganizations} />
        <p className="mt-3 text-[9px] leading-5 text-slate-500">{ar ? 'يمكنك مشاركة سجلات مؤسسة سابقة أو مستنداتك الشخصية مع مؤسسة محددة ولمدة تختارها. يتم التحقق من الموافقة عند كل تنزيل، ويمكنك سحبها في أي وقت.' : 'You can share records from a previous organization or personal documents with one organization for a chosen period. Consent is checked on every download and can be revoked at any time.'}</p>
      </Panel>

      <Panel title={ar ? `الموافقات النشطة (${active.length})` : `Active consents (${active.length})`}>
        {active.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {active.map((consent) => (
              <article key={consent.id} className="rounded-xl border border-slate-200 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-extrabold text-navy-900">{consent.granteeOrganization.name}</p>
                    <p className="mt-0.5 text-[9px] text-slate-400">{ar ? 'النطاق' : 'Scope'}: {SCOPE_LABELS[consent.scope]?.[locale] ?? consent.scope}</p>
                    {consent.grantorOrganization ? <p className="mt-0.5 text-[9px] text-slate-500">{ar ? 'مصدر السجل' : 'Record source'}: {consent.grantorOrganization.name}</p> : consent.scope === 'DOCUMENTS' ? <p className="mt-0.5 text-[9px] text-slate-500">{ar ? 'المستندات الشخصية' : 'Personal documents'}</p> : null}
                  </div>
                  <StatusBadge status={consent.status} locale={locale} />
                </div>
                <div className="mt-2 space-y-0.5 text-[9px] text-slate-500">
                  <p>{ar ? 'مُنحت في' : 'Granted'}: {consent.grantedAt ? formatDateInZone(consent.grantedAt, 'Asia/Aden', locale) : '—'}</p>
                  <p>{ar ? 'تنتهي في' : 'Expires'}: {consent.expiresAt ? formatDateInZone(consent.expiresAt, 'Asia/Aden', locale) : ar ? 'دون انتهاء' : 'No expiry'}</p>
                  {consent.purpose ? <p>{ar ? 'الغرض' : 'Purpose'}: {consent.purpose}</p> : null}
                  {consent.grantorOrganization ? <p>{ar ? 'المؤسسة المانحة' : 'Grantor'}: {consent.grantorOrganization.name}</p> : null}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
                  <span className="text-[8px] text-slate-400">{consent.events[0] ? `${consent.events[0].action} · ${formatDateInZone(consent.events[0].createdAt, 'Asia/Aden', locale)}` : ''}</span>
                  <RevokeConsentButton consentId={consent.id} locale={locale} />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState icon={<ShieldOff className="h-5 w-5" />} title={ar ? 'لا توجد موافقات نشطة' : 'No active consents'} body={ar ? 'لن تتمكن أي مؤسسة من الوصول إلى سجلك دون موافقة نشطة.' : 'No organization can access your record without an active consent.'} />
        )}
      </Panel>

      {history.length ? (
        <Panel title={ar ? 'سجل الموافقات السابقة' : 'Consent history'}>
          <div className="space-y-2">
            {history.map((consent) => (
              <div key={consent.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3">
                <div>
                  <p className="text-[11px] font-bold text-navy-900">{consent.granteeOrganization.name}</p>
                  <p className="text-[9px] text-slate-400">{consent.grantorOrganization ? `${consent.grantorOrganization.name} → ` : ''}{SCOPE_LABELS[consent.scope]?.[locale] ?? consent.scope} · {consent.expiresAt && consent.expiresAt <= now ? ar ? 'منتهية' : 'Expired' : consent.revokedAt ? formatDateInZone(consent.revokedAt, 'Asia/Aden', locale) : ''}</p>
                </div>
                <StatusBadge status={consent.expiresAt && consent.expiresAt <= now ? 'EXPIRED' : consent.status} locale={locale} />
              </div>
            ))}
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
