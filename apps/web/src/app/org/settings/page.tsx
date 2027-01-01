import {
  Building2,
  CheckCircle2,
  KeyRound,
  Lock,
  Info,
  PlugZap,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requireOrg } from '@/lib/portal';
import { OrgSettingsForm } from '@/components/portal/org-settings-form';
import { InfoRow, PageHeader, Panel, StatusBadge } from '@/components/portal/ui';

export default async function OrgSettingsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { user, organization, membership } = await requireOrg('/org/settings', 'settings:read');

  const [details, subscription, branches, staff, sessions] = await Promise.all([
    prisma.organization.findUniqueOrThrow({
      where: { id: organization.id },
      select: {
        name: true,
        legalName: true,
        description: true,
        phone: true,
        email: true,
        website: true,
        city: true,
        timezone: true,
        type: true,
        status: true,
        licenseNumber: true,
        createdAt: true,
      },
    }),
    prisma.subscription.findFirst({
      where: { organizationId: organization.id },
      orderBy: { createdAt: 'desc' },
      include: { plan: { select: { name: true, priceMonthly: true, currency: true } } },
    }),
    prisma.organizationBranch.count({ where: { organizationId: organization.id } }),
    prisma.membership.count({ where: { organizationId: organization.id, status: 'ACTIVE' } }),
    prisma.userSession.count({ where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } } }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'إعدادات المؤسسة' : 'Organization settings'}
        subtitle={ar ? 'بيانات المؤسسة العامة والتواصل والمنطقة الزمنية. تُسجَّل كل تعديلات الإعدادات في سجل التدقيق.' : 'Public organization details, contact, and time zone. Every settings change is written to the audit log.'}
        action={<StatusBadge status={details.status} locale={locale} />}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Panel title={ar ? 'الملف العام والتواصل' : 'Public profile & contact'}>
            <OrgSettingsForm
              locale={locale}
              initial={{
                name: details.name,
                legalName: details.legalName ?? '',
                description: details.description ?? '',
                phone: details.phone ?? '',
                email: details.email ?? '',
                website: details.website ?? '',
                city: details.city ?? '',
                timezone: details.timezone,
              }}
            />
          </Panel>

          <Panel title={ar ? 'التكاملات' : 'Integrations'}>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { name: 'WhatsApp Business', desc: ar ? 'تذكيرات المواعيد' : 'Appointment reminders' },
                { name: ar ? 'بوابة الدفع' : 'Payment gateway', desc: ar ? 'معطّلة — لا توجد بوابة دفع' : 'Disabled — no gateway configured' },
                { name: ar ? 'التأمين الصحي' : 'Health insurance', desc: ar ? 'التحقق من التغطية' : 'Coverage verification' },
                { name: ar ? 'الرسائل النصية' : 'SMS', desc: ar ? 'SMS محلي' : 'Local SMS' },
              ].map((integration) => (
                <div key={integration.name} className="flex items-center gap-2.5 rounded-xl border border-slate-100 p-3">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-50 text-slate-400"><PlugZap className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold text-navy-900">{integration.name}</p>
                    <p className="text-[8px] text-slate-400">{integration.desc}</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[7px] font-bold text-slate-500">{ar ? 'غير متصل' : 'Not connected'}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[8px] leading-4 text-slate-400">
              {ar ? 'لا يُفعَّل أي تكامل قبل توفير بيانات اعتماد رسمية واختباره. لا تُرسل رسائل أو مدفوعات حقيقية في هذه النسخة.' : 'No integration is enabled before official credentials are provided and tested. No real messages or payments are sent in this build.'}
            </p>
          </Panel>

          <Panel title={ar ? 'بيانات ثابتة' : 'Read-only details'}>
            <div className="grid gap-x-6 sm:grid-cols-2">
              <InfoRow label={ar ? 'النوع' : 'Type'} value={details.type.replaceAll('_', ' ')} />
              <InfoRow label={ar ? 'رقم الترخيص' : 'Licence number'} value={details.licenseNumber ?? '—'} />
              <InfoRow label={ar ? 'المنطقة الزمنية' : 'Time zone'} value={<span dir="ltr">{details.timezone}</span>} />
              <InfoRow label={ar ? 'الفروع' : 'Branches'} value={branches} />
              <InfoRow label={ar ? 'الأعضاء النشطون' : 'Active members'} value={staff} />
              <InfoRow label={ar ? 'دورك' : 'Your role'} value={membership.title ?? membership.roles.join(', ')} />
            </div>
            <p className="mt-2 text-[8px] leading-4 text-slate-400">
              {ar ? 'تغيير النوع أو الاسم القانوني يخضع لمراجعة الامتثال. تواصل مع الدعم عند الحاجة.' : 'Changing type or legal name requires compliance review. Contact support when needed.'}
            </p>
          </Panel>
        </div>

        <aside className="space-y-3">
          <Panel title={ar ? 'الهوية' : 'Identity'}>
            <div className="text-center">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-blue-100 text-xl font-extrabold text-navy-800">{details.name.slice(0, 2)}</span>
              <p className="mt-2 text-xs font-bold text-navy-900">{details.name}</p>
              <p className="text-[9px] text-slate-400">{organization.slug}</p>
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[8px] font-bold text-emerald-700">
                <ShieldCheck className="h-3 w-3" /> {details.status === 'APPROVED' ? (ar ? 'موثّق' : 'Verified') : (ar ? 'قيد المراجعة' : 'Under review')}
              </span>
            </div>
            <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-2 text-[8px] leading-4 text-slate-400">
              {ar ? 'رفع الشعار يتطلب تخزينًا آمنًا للملفات، وهو غير مهيأ بعد.' : 'Logo upload requires secure file storage, which is not configured yet.'}
            </p>
          </Panel>

          <Panel title={ar ? 'الاشتراك' : 'Subscription'}>
            {subscription ? (
              <div className="grid gap-x-4">
                <InfoRow label={ar ? 'الخطة' : 'Plan'} value={subscription.plan.name} />
                <InfoRow label={ar ? 'الحالة' : 'Status'} value={<StatusBadge status={subscription.status} locale={locale} />} />
                <InfoRow label={ar ? 'السعر' : 'Price'} value={subscription.plan.priceMonthly ? `${Number(subscription.plan.priceMonthly)} ${subscription.plan.currency}` : '—'} />
              </div>
            ) : (
              <p className="py-3 text-center text-[10px] text-slate-400">{ar ? 'لا اشتراك مسجل' : 'No subscription on file'}</p>
            )}
          </Panel>

          <Panel title={ar ? 'الأمان' : 'Security'}>
            <div className="space-y-1.5">
              <InfoRow label={ar ? 'الجلسات النشطة لحسابك' : 'Your active sessions'} value={sessions} />
              <InfoRow label={ar ? 'التحقق بخطوتين' : 'Two-factor auth'} value={ar ? 'غير مفعّل' : 'Not enabled'} />
            </div>
            <p className="mt-2 flex items-center gap-1 text-[8px] text-slate-400">
              <KeyRound className="h-3 w-3" /> {ar ? 'إدارة الجلسات ستتوفر مع وحدة الأمان.' : 'Session management arrives with the security module.'}
            </p>
          </Panel>

          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[9px] leading-5 text-amber-900">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {ar ? 'التخزين المشفر والمساعد السريري غير مفعّلين بعد.' : 'Encrypted storage and the clinical scribe are not enabled yet.'}
          </div>

          <p className="flex items-center justify-center gap-1 text-[8px] text-slate-400">
            <Lock className="h-3 w-3" /> {ar ? 'التغييرات تُسجَّل في سجل التدقيق' : 'Changes are written to the audit log'}
          </p>
          <p className="flex items-center justify-center gap-1 text-[8px] text-slate-400">
            <Users className="h-3 w-3" /> {ar ? `${staff} عضو نشط` : `${staff} active members`}
          </p>
          <p className="flex items-center justify-center gap-1 text-[8px] text-slate-400">
            <Building2 className="h-3 w-3" /> {ar ? `${branches} فرع` : `${branches} branches`}
          </p>
          <p className="flex items-center justify-center gap-1 text-[8px] text-emerald-500">
            <CheckCircle2 className="h-3 w-3" /> {ar ? 'متصل بقاعدة البيانات' : 'Connected to the database'}
          </p>
        </aside>
      </div>
    </div>
  );
}
