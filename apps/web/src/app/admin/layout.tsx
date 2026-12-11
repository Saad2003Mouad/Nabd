import Link from 'next/link';
import {
  LayoutDashboard, Building2, Stethoscope, Users, BadgeCheck, CreditCard, Megaphone,
  LifeBuoy, ScrollText, Settings, Shield, Info, ServerCog,
} from 'lucide-react';
import { getDictionary, getLocale } from '@/lib/i18n';
import { getPortalUser } from '@/lib/session';
import { PortalShell } from '@/components/portal/portal-shell';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const user = await getPortalUser();

  const nav = [
    { href: '/admin', label: t.admin.dashboard, icon: LayoutDashboard },
    { href: '/admin/verification', label: t.admin.verificationQueue, icon: BadgeCheck },
    { href: '/admin/organizations', label: t.admin.organizations, icon: Building2 },
    { href: '/admin/doctors', label: t.admin.doctors, icon: Stethoscope },
    { href: '/admin/users', label: t.admin.users, icon: Users },
    { href: '/admin/subscriptions', label: t.admin.subscriptions, icon: CreditCard },
    { href: '/admin/ads', label: t.admin.ads, icon: Megaphone },
    { href: '/admin/support', label: t.admin.support, icon: LifeBuoy },
    { href: '/admin/audit', label: t.admin.audit, icon: ScrollText },
  ];

  const secondaryNav = [
    { href: '/admin/settings', label: t.admin.settings, icon: Settings },
    { href: '/admin/security', label: locale === 'ar' ? 'الأمان والامتثال' : 'Security & compliance', icon: Shield },
  ];

  const name = user?.name || (locale === 'ar' ? 'سالم الإداري' : 'Salem Alidari');
  const initials = name.split(' ').slice(0, 2).map((part) => part[0]).join('');

  return (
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
  );
}
