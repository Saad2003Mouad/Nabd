import Link from 'next/link';
import {
  LayoutDashboard, CalendarDays, Users, UserCog, BriefcaseMedical, Wallet, Building2,
  ChartNoAxesCombined, Settings, Megaphone, BadgeCheck, Stethoscope, Info, ListOrdered,
} from 'lucide-react';
import { getDictionary, getLocale } from '@/lib/i18n';
import { getPortalUser } from '@/lib/session';
import { PortalShell } from '@/components/portal/portal-shell';

export default async function OrgLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const user = await getPortalUser();

  const nav = [
    { href: '/org', label: t.organization.dashboard, icon: LayoutDashboard },
    { href: '/org/appointments', label: t.organization.appointments, icon: CalendarDays },
    { href: '/org/queue', label: locale === 'ar' ? 'الطابور المباشر' : 'Live queue', icon: ListOrdered },
    { href: '/org/patients', label: t.organization.patients, icon: Users },
    { href: '/org/staff', label: t.organization.staff, icon: UserCog },
    { href: '/org/services', label: t.organization.services, icon: BriefcaseMedical },
    { href: '/org/finance', label: t.organization.finance, icon: Wallet },
    { href: '/org/branches', label: t.organization.branches, icon: Building2 },
    { href: '/org/reports', label: t.organization.reports, icon: ChartNoAxesCombined },
    { href: '/org/ads', label: t.organization.ads, icon: Megaphone },
  ];

  const secondaryNav = [
    { href: '/org/verification', label: t.organization.verification, icon: BadgeCheck },
    { href: '/org/settings', label: t.organization.settings, icon: Settings },
    { href: '/doctors', label: locale === 'ar' ? 'الدليل العام' : 'Public directory', icon: Stethoscope },
  ];

  const name = user?.name || (locale === 'ar' ? 'د. سارة العبسي' : 'Dr. Sara Alabsi');
  const initials = name.replace('د. ', '').split(' ').slice(0, 2).map((part) => part[0]).join('');

  return (
    <PortalShell
      locale={locale}
      portalLabel={locale === 'ar' ? 'بوابة المؤسسة' : 'Organization portal'}
      portalName={locale === 'ar' ? 'مركز نبض الطبي' : 'NABD Medical Center'}
      homeHref="/org"
      user={{
        name,
        role: locale === 'ar' ? 'مالك المؤسسة' : 'Organization owner',
        email: user?.email || 'owner@nabd.demo',
        initials,
      }}
      nav={nav}
      secondaryNav={secondaryNav}
    >
      {!user && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            {locale === 'ar' ? 'وضع العرض التجريبي: بيانات وهمية لمؤسسة واحدة. ' : 'Demo preview: fictional data for one organization. '}
            <Link href="/login?role=org" className="font-bold underline">{locale === 'ar' ? 'سجّل الدخول' : 'Sign in'}</Link>
          </p>
        </div>
      )}
      {children}
    </PortalShell>
  );
}
