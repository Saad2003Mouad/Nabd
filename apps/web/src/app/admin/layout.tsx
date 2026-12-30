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
    { href: '/admin/knowledge', label: locale === 'ar' ? 'مراجعة المعرفة السريرية' : 'Clinical knowledge', icon: 'layers' },
    { href: '/admin/organizations', label: t.admin.organizations, icon: 'building-2' },
    { href: '/admin/doctors', label: t.admin.doctors, icon: 'stethoscope' },
    { href: '/admin/users', label: t.admin.users, icon: 'users' },
    { href: '/admin/subscriptions', label: t.admin.subscriptions, icon: 'credit-card' },
    { href: '/admin/ads', label: t.admin.ads, icon: 'megaphone' },
    { href: '/admin/articles', label: locale === 'ar' ? 'المقالات الصحية' : 'Health articles', icon: 'book-open' },
    { href: '/admin/notifications', label: locale === 'ar' ? 'إشعارات المنصة' : 'Platform notifications', icon: 'bell-ring' },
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
        {children}
      </PortalShell>
      <NabdAssistant locale={locale} surface="admin" signedIn />
    </>
  );
}
