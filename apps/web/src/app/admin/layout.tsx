import { getDictionary, getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { PortalShell, type PortalNavItem } from '@/components/portal/portal-shell';
import { NabdAssistant } from '@/components/assistant/nabd-assistant';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const user = await requireAdmin('/admin');

  const nav: PortalNavItem[] = [
    { href: '/admin', label: t.admin.dashboard, icon: 'layout-dashboard' },
    { href: '/admin/verification', label: t.admin.verificationQueue, icon: 'badge-check' },
    { href: '/admin/organizations', label: t.admin.organizations, icon: 'building-2' },
    { href: '/admin/doctors', label: t.admin.doctors, icon: 'stethoscope' },
    { href: '/admin/users', label: t.admin.users, icon: 'users' },
    { href: '/admin/subscriptions', label: t.admin.subscriptions, icon: 'credit-card' },
    { href: '/admin/ads', label: t.admin.ads, icon: 'megaphone' },
    { href: '/admin/support', label: t.admin.support, icon: 'life-buoy' },
    { href: '/admin/audit', label: t.admin.audit, icon: 'scroll-text' },
  ];

  const secondaryNav: PortalNavItem[] = [
    { href: '/admin/settings', label: t.admin.settings, icon: 'settings' },
    { href: '/admin/security', label: locale === 'ar' ? 'الأمان والامتثال' : 'Security & compliance', icon: 'shield' },
  ];

  const initials = user.name.replace(/^د\.\s*/, '').split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('');
  const roleLabel = user.platformRole === 'SUPER_ADMIN'
    ? (locale === 'ar' ? 'مشرف المنصة' : 'Platform administrator')
    : user.platformRole === 'COMPLIANCE'
      ? (locale === 'ar' ? 'فريق الامتثال' : 'Compliance team')
      : user.platformRole === 'SUPPORT'
        ? (locale === 'ar' ? 'فريق الدعم' : 'Support team')
        : (locale === 'ar' ? 'فريق المالية' : 'Finance team');

  return (
    <>
      <PortalShell
        locale={locale}
        portalLabel={locale === 'ar' ? 'الإدارة المركزية' : 'Central administration'}
        portalName="NABD Platform"
        homeHref="/admin"
        user={{
          name: user.name,
          role: roleLabel,
          email: user.email,
          initials,
        }}
        nav={nav}
        secondaryNav={secondaryNav}
      >
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900">
          <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-amber-200 text-[8px] font-bold">!</span>
          <p>
            {locale === 'ar'
              ? 'بيئة تجريبية — كل البيانات وهمية من Seed ولا تُستخدم بيانات مرضى حقيقية. الإجراءات هنا حقيقية داخل قاعدة البيانات وتُسجل في سجل التدقيق.'
              : 'Demo environment — all data is fictional seed data; no real patient data is used. Actions here are real within the database and are written to the audit log.'}
          </p>
        </div>
        {children}
      </PortalShell>
      <NabdAssistant locale={locale} surface="admin" signedIn />
    </>
  );
}
