import { hasPlatformPermission } from '@nabd/auth';
import { getDictionary, getLocale } from '@/lib/i18n';
import { requirePlatformUser } from '@/lib/portal';
import { PortalShell, type PortalNavItem } from '@/components/portal/portal-shell';
import { NabdAssistant } from '@/components/assistant/nabd-assistant';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const user = await requirePlatformUser('/admin');

  const candidates: Array<PortalNavItem & { permission: string | readonly string[] }> = [
    { href: '/admin', label: t.admin.dashboard, icon: 'layout-dashboard', permission: 'platform:read' },
    { href: '/admin/verification', label: t.admin.verificationQueue, icon: 'badge-check', permission: ['organizations:review', 'doctors:review'] },
    { href: '/admin/knowledge', label: locale === 'ar' ? 'مراجعة المعرفة السريرية' : 'Clinical knowledge', icon: 'layers', permission: 'knowledge:review' },
    { href: '/admin/organizations', label: t.admin.organizations, icon: 'building-2', permission: 'organizations:review' },
    { href: '/admin/doctors', label: t.admin.doctors, icon: 'stethoscope', permission: 'doctors:review' },
    { href: '/admin/users', label: t.admin.users, icon: 'users', permission: 'users:read' },
    { href: '/admin/subscriptions', label: t.admin.subscriptions, icon: 'credit-card', permission: 'billing:manage' },
    { href: '/admin/ads', label: t.admin.ads, icon: 'megaphone', permission: 'ads:manage' },
    { href: '/admin/articles', label: locale === 'ar' ? 'المقالات الصحية' : 'Health articles', icon: 'book-open', permission: 'articles:manage' },
    { href: '/admin/notifications', label: locale === 'ar' ? 'إشعارات المنصة' : 'Platform notifications', icon: 'bell-ring', permission: 'notifications:manage' },
    { href: '/admin/support', label: t.admin.support, icon: 'life-buoy', permission: 'support:manage' },
    { href: '/admin/audit', label: t.admin.audit, icon: 'scroll-text', permission: 'platform:audit' },
  ];

  const nav: PortalNavItem[] = candidates
    .filter((item) => hasPlatformPermission(user, item.permission))
    .map(({ permission: _permission, ...item }) => item);

  const secondaryCandidates: Array<PortalNavItem & { permission: string }> = [
    { href: '/admin/settings', label: t.admin.settings, icon: 'settings', permission: 'settings:manage' },
    { href: '/admin/security', label: locale === 'ar' ? 'الأمان والامتثال' : 'Security & compliance', icon: 'shield', permission: 'security:read' },
    { href: '/admin/permissions', label: locale === 'ar' ? 'الصلاحيات والأدوار' : 'Permissions & roles', icon: 'key-round', permission: 'platform:permissions' },
  ];
  const secondaryNav: PortalNavItem[] = secondaryCandidates
    .filter((item) => hasPlatformPermission(user, item.permission))
    .map(({ permission: _permission, ...item }) => item);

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
