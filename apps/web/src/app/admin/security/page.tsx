import { Activity, LockKeyhole, ShieldCheck } from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { getPlatformStatus } from '@/lib/platform-status';
import { EmptyState, PageHeader, Panel, StatCard } from '@/components/portal/ui';
import { MfaManager } from '@/components/portal/mfa-manager';

export default async function AdminSecurityPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  await requireAdmin('/admin/security', 'security:read');
  const now = new Date();
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60_000);
  const [sessions, activeConsents, expiredConsents, mfaCount, securityEvents, platform] = await Promise.all([
    prisma.userSession.count({ where: { expiresAt: { gt: now }, revokedAt: null } }),
    prisma.patientConsent.count({ where: { status: 'ACTIVE', OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } }),
    prisma.patientConsent.count({ where: { status: 'EXPIRED' } }),
    prisma.userMfaFactor.count({ where: { status: 'ACTIVE' } }),
    prisma.auditLog.findMany({
      where: {
        createdAt: { gte: since },
        OR: [
          { action: { contains: 'auth', mode: 'insensitive' } },
          { action: { contains: 'session', mode: 'insensitive' } },
          { action: { contains: 'consent', mode: 'insensitive' } },
          { action: { contains: 'security', mode: 'insensitive' } },
          { action: { contains: 'access', mode: 'insensitive' } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, action: true, entity: true, entityId: true, createdAt: true, actor: { select: { name: true } } },
    }),
    getPlatformStatus(),
  ]);

  return <div className="space-y-5">
    <PageHeader title={ar ? 'الأمان والخصوصية' : 'Security & privacy'} subtitle={ar ? 'مؤشرات الجلسات والموافقات وأحداث التدقيق المسجلة خلال آخر 30 يومًا.' : 'Session and consent indicators with recorded audit events from the last 30 days.'} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label={ar ? 'جلسات سارية' : 'Unexpired sessions'} value={sessions} tone="blue" icon={<LockKeyhole className="h-4 w-4" />} />
      <StatCard label={ar ? 'موافقات مشاركة فعالة' : 'Active sharing consents'} value={activeConsents} tone="emerald" icon={<ShieldCheck className="h-4 w-4" />} />
      <StatCard label={ar ? 'وسائل MFA مفعلة' : 'Active MFA factors'} value={mfaCount} tone="blue" icon={<Activity className="h-4 w-4" />} />
      <StatCard label={ar ? 'حالة قاعدة البيانات' : 'Database status'} value={platform.database === 'up' ? (ar ? 'متصلة' : 'Online') : platform.database === 'down' ? (ar ? 'غير متصلة' : 'Unavailable') : (ar ? 'غير معروف' : 'Unknown')} tone={platform.database === 'up' ? 'emerald' : 'rose'} icon={<DatabaseIcon />} />
    </div>
    <Panel title={ar ? 'التحقق متعدد العوامل (TOTP MFA)' : 'Multi-factor authentication (TOTP MFA)'}>
      <MfaManager locale={locale} />
    </Panel>
    <Panel title={ar ? 'أحداث مرتبطة بالأمان والموافقات' : 'Security and consent audit events'}>
      {securityEvents.length ? <div className="divide-y divide-slate-100">{securityEvents.map((event) => <article key={event.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
        <span className="h-2 w-2 rounded-full bg-blue-500" aria-hidden />
        <div className="min-w-[190px] flex-1"><p className="break-words text-[10px] font-bold text-navy-900" dir="ltr">{event.action}</p><p className="mt-1 text-[9px] text-slate-600">{event.actor?.name ?? (ar ? 'النظام' : 'System')} · {event.entity}{event.entityId ? ` · ${event.entityId}` : ''}</p></div>
        <time className="text-[9px] text-slate-600" dateTime={event.createdAt.toISOString()}>{formatDateInZone(event.createdAt, 'Asia/Aden', locale)}</time>
      </article>)}</div> : <EmptyState icon={<ShieldCheck className="h-5 w-5" />} title={ar ? 'لا توجد أحداث مطابقة' : 'No matching events'} body={ar ? 'لا توجد أحداث مصنفة ضمن هذه الفئات في الفترة المحددة.' : 'No events in these categories were recorded in this period.'} />}
    </Panel>
    <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[9px] leading-5 text-amber-900">{ar ? 'سجل التدقيق هنا هو سجل أحداث التطبيق وليس نظام كشف اختراقات أو ضمان امتثال مستقل. لا توجد حاليًا لوحة للاستجابة للحوادث أو تنبيهات أمنية تلقائية.' : 'This is the application audit trail, not an intrusion detection system or independent compliance guarantee. Incident response and automated security alerts are not currently available.'}</p>
  </div>;
}

function DatabaseIcon() {
  return <span className="block h-4 w-4 rounded border-2 border-current" aria-hidden />;
}
