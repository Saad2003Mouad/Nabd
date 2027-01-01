import { prisma } from '@nabd/db';
import { getDictionary, getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { PortalShell, type PortalNavItem } from '@/components/portal/portal-shell';
import { NabdAssistant } from '@/components/assistant/nabd-assistant';

export default async function DoctorLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const { user, doctorProfileId } = await requireDoctor('/doctor');

  const doctor = await prisma.doctorProfile.findUniqueOrThrow({
    where: { id: doctorProfileId },
    select: {
      specialties: true,
      verificationStatus: true,
      organizations: {
        where: { status: 'ACTIVE' },
        orderBy: { createdAt: 'asc' },
        select: { organization: { select: { name: true } } },
      },
    },
  });

  const nav: PortalNavItem[] = [
    { href: '/doctor', label: t.doctor.dashboard, icon: 'layout-dashboard' },
    { href: '/doctor/queue', label: t.doctor.activeQueue, icon: 'list-ordered' },
    { href: '/doctor/schedule', label: t.doctor.globalSchedule, icon: 'calendar-days' },
    { href: '/doctor/patients', label: t.doctor.patients, icon: 'users' },
    { href: '/doctor/clinical', label: locale === 'ar' ? 'الذكاء السريري' : 'Clinical intelligence', icon: 'brain-circuit' },
    { href: '/doctor/reference-library', label: locale === 'ar' ? 'مكتبة المراجع الطبية' : 'Reference library', icon: 'book-open' },
    { href: '/doctor/emergency', label: locale === 'ar' ? 'الوصول الطارئ' : 'Emergency access', icon: 'shield' },
    { href: '/doctor/encounters', label: t.doctor.encounters, icon: 'file-heart' },
    { href: '/doctor/messages', label: t.doctor.messages, icon: 'messages-square' },
    { href: '/doctor/profile', label: t.doctor.profile, icon: 'user-round' },
  ];

  const secondaryNav: PortalNavItem[] = [
    { href: '/doctor/affiliations', label: locale === 'ar' ? 'مواقع العمل' : 'Practice locations', icon: 'building-2' },
    { href: '/doctor/availability', label: t.doctor.availability, icon: 'clock' },
    { href: '/doctor/leaves', label: locale === 'ar' ? 'الإجازات' : 'Leave & time off', icon: 'calendar-plus' },
    {
      href: doctor.verificationStatus === 'VERIFIED' ? `/doctors/${doctorProfileId}` : '/doctors',
      label: locale === 'ar' ? 'الملف العام' : 'Public profile',
      icon: 'stethoscope',
    },
  ];
  const ownedOrganization = user.memberships.find(
    (membership) => membership.organizationId !== 'platform' && membership.permissions.some((grant) => grant === '*' || grant === 'org:write' || grant === 'org:*'),
  );
  if (ownedOrganization) {
    secondaryNav.push({
      href: '/org',
      label: locale === 'ar' ? `إدارة ${ownedOrganization.organizationName}` : `Manage ${ownedOrganization.organizationName}`,
      icon: 'briefcase-medical',
    });
  }

  const initials = user.name.replace(/^د\.\s*/, '').split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('');
  const practices = doctor.organizations.map((link) => link.organization.name);

  return (
    <>
      <PortalShell
        locale={locale}
        portalLabel={locale === 'ar' ? 'بوابة الطبيب' : 'Doctor portal'}
        portalName={practices.length ? practices.join(' · ') : locale === 'ar' ? 'نبض' : 'NABD'}
        homeHref="/doctor"
        user={{
          name: user.name,
          role: doctor.specialties[0] ?? (locale === 'ar' ? 'طبيب' : 'Doctor'),
          email: user.email,
          initials,
        }}
        nav={nav}
        secondaryNav={secondaryNav}
      >
        {doctor.verificationStatus !== 'VERIFIED' ? (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900">
            {locale === 'ar'
              ? 'حسابك الطبي قيد التوثيق. تظهر بياناتك للعامة بعد اعتماد الترخيص.'
              : 'Your medical account is being verified. Your public profile appears after the licence is approved.'}
          </div>
        ) : null}
        {children}
      </PortalShell>
      <NabdAssistant locale={locale} surface="doctor" signedIn />
    </>
  );
}
