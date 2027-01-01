import { getDictionary, getLocale } from '@/lib/i18n';
import { can, requireOrg } from '@/lib/portal';
import { PortalShell, type PortalNavItem } from '@/components/portal/portal-shell';
import { NabdAssistant } from '@/components/assistant/nabd-assistant';

export default async function OrgLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const { user, membership, organization } = await requireOrg('/org');

  const candidates: Array<PortalNavItem & { permission: string }> = [
    { href: '/org', label: t.organization.dashboard, icon: 'layout-dashboard', permission: 'org:read' },
    { href: '/org/appointments', label: t.organization.appointments, icon: 'calendar-days', permission: 'appointments:read' },
    { href: '/org/queue', label: locale === 'ar' ? 'قائمة الانتظار' : 'Live queue', icon: 'list-ordered', permission: 'queue:read' },
    { href: '/org/patients', label: t.organization.patients, icon: 'users', permission: 'patients:read' },
    { href: '/org/labs', label: locale === 'ar' ? 'المختبر والنتائج' : 'Lab & results', icon: 'briefcase-medical', permission: 'labs:read' },
    { href: '/org/imaging', label: locale === 'ar' ? 'الأشعة والتقارير' : 'Imaging & reports', icon: 'briefcase-medical', permission: 'imaging:read' },
    { href: '/org/inventory', label: locale === 'ar' ? 'المخزون الطبي' : 'Medical inventory', icon: 'briefcase-medical', permission: 'inventory:read' },
    { href: '/org/staff', label: t.organization.staff, icon: 'user-cog', permission: 'staff:read' },
    { href: '/org/departments', label: locale === 'ar' ? 'الأقسام' : 'Departments', icon: 'layers', permission: 'org:read' },
    { href: '/org/services', label: t.organization.services, icon: 'briefcase-medical', permission: 'org:read' },
    { href: '/org/affiliations', label: locale === 'ar' ? 'الأطباء والارتباطات' : 'Doctors & affiliations', icon: 'stethoscope', permission: 'org:read' },
    { href: '/org/availability', label: locale === 'ar' ? 'جداول الأطباء' : 'Doctor schedules', icon: 'clock', permission: 'org:read' },
    { href: '/org/finance', label: t.organization.finance, icon: 'wallet', permission: 'finance:read' },
    { href: '/org/branches', label: t.organization.branches, icon: 'building-2', permission: 'org:read' },
    { href: '/org/reports', label: t.organization.reports, icon: 'chart-no-axes-combined', permission: 'reports:read' },
    { href: '/org/flow', label: locale === 'ar' ? 'ذكاء تدفق المستشفى' : 'Hospital flow', icon: 'chart-no-axes-combined', permission: 'reports:read' },
    { href: '/org/referrals', label: locale === 'ar' ? 'الإحالات الطبية' : 'Referrals', icon: 'file-heart', permission: 'clinical:read' },
    { href: '/org/quality', label: locale === 'ar' ? 'الجودة والسلامة' : 'Quality & safety', icon: 'shield-check', permission: 'clinical:read' },
    { href: '/org/emergency-access', label: locale === 'ar' ? 'مراجعة الوصول الطارئ' : 'Emergency access review', icon: 'shield', permission: 'emergency:review' },
  ];

  // `/org/ads` is intentionally absent: advertising is platform-admin-only.
  const nav: PortalNavItem[] = candidates
    .filter((item) => can(membership, item.permission))
    .map(({ permission: _permission, ...item }) => item);

  const secondaryCandidates: Array<PortalNavItem & { permission: string }> = [
    { href: '/org/verification', label: t.organization.verification, icon: 'badge-check', permission: 'settings:read' },
    { href: '/org/settings', label: t.organization.settings, icon: 'settings', permission: 'settings:read' },
  ];
  const secondaryNav: PortalNavItem[] = secondaryCandidates
    .filter((item) => can(membership, item.permission))
    .map(({ permission: _permission, ...item }) => item);

  secondaryNav.push({
    href: '/doctors',
    label: locale === 'ar' ? 'الدليل العام' : 'Public directory',
    icon: 'stethoscope',
  });
  if (user.doctorProfileId) {
    secondaryNav.unshift({
      href: '/doctor',
      label: locale === 'ar' ? 'بوابة الطبيب (ملفي المهني)' : 'Doctor portal (my profile)',
      icon: 'user-round',
    });
  }

  const initials = user.name.replace(/^د\.\s*/, '').split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('');

  return (
    <>
      <PortalShell
        locale={locale}
        portalLabel={locale === 'ar' ? 'بوابة المؤسسة' : 'Organization portal'}
        portalName={organization.name}
        homeHref="/org"
        user={{
          name: user.name,
          role: membership.title ?? (locale === 'ar' ? 'عضو المؤسسة' : 'Organization member'),
          email: user.email,
          initials,
        }}
        nav={nav}
        secondaryNav={secondaryNav}
      >
        {organization.status !== 'APPROVED' ? (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900">
            {locale === 'ar'
              ? 'المؤسسة قيد المراجعة. لا تظهر خدماتها للمرضى حتى الاعتماد.'
              : 'This organization is under review. Its services stay hidden from patients until approval.'}
          </div>
        ) : null}
        {children}
      </PortalShell>
      <NabdAssistant locale={locale} surface="org" signedIn />
    </>
  );
}
