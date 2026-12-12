import Link from 'next/link';
import { Info } from 'lucide-react';
import { getDictionary, getLocale } from '@/lib/i18n';
import { getPortalUser } from '@/lib/session';
import { PortalShell, type PortalNavItem } from '@/components/portal/portal-shell';
import { NabdAssistant } from '@/components/assistant/nabd-assistant';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const user = await getPortalUser();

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

  const name = user?.name || (locale === 'ar' ? 'سالم الإداري' : 'Salem Alidari');
  const initials = name.split(' ').slice(0, 2).map((part) => part[0]).join('');

  return (
    <>
    <PortalShell
      locale={locale}
      portalLabel={locale === 'ar' ? 'الإدارة المركزية' : 'Central administration'}
      portalName="NABD Platform"
      homeHref="/admin"
      user={{
        name,
        role: locale === 'ar' ? 'مشرف المنصة' : 'Platform administrator',
        email: user?.email || 'admin@nabd.demo',
        initials,
      }}
      nav={nav}
      secondaryNav={secondaryNav}
    >
      <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <p>
          {locale === 'ar' ? 'بيئة إدارة تجريبية — بيانات وهمية. لا تُستخدم بيانات مرضى حقيقية في هذه النسخة. ' : 'Demo admin environment — fictional data. No real patient data is used in this build. '}
          {!user && <Link href="/login?role=admin" className="font-bold underline">{locale === 'ar' ? 'سجّل الدخول' : 'Sign in'}</Link>}
        </p>
      </div>
      {children}
    </PortalShell>
    <NabdAssistant locale={locale} surface="admin" signedIn={Boolean(user)} />
    </>
  );
}
