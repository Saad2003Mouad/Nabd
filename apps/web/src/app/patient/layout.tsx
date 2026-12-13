import { getDictionary, getLocale } from '@/lib/i18n';
import { requirePatient } from '@/lib/portal';
import { prisma } from '@nabd/db';
import { PortalShell, type PortalNavItem } from '@/components/portal/portal-shell';
import { NabdAssistant } from '@/components/assistant/nabd-assistant';

export default async function PatientLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const { user, patientProfileId } = await requirePatient('/patient');

  const patientFile = await prisma.organizationPatient.findFirst({
    where: { patientProfileId },
    orderBy: { createdAt: 'asc' },
    select: { fileNumber: true, organization: { select: { name: true } } },
  });

  const nav: PortalNavItem[] = [
    { href: '/patient', label: t.patient.home, icon: 'layout-dashboard' },
    { href: '/patient/appointments', label: t.patient.appointments, icon: 'calendar-days' },
    { href: '/patient/waitlist', label: locale === 'ar' ? 'قائمة الانتظار' : 'Waitlist', icon: 'calendar-days' },
    { href: '/patient/records', label: t.patient.records, icon: 'file-heart' },
    { href: '/patient/medications', label: locale === 'ar' ? 'الأدوية والجرعات' : 'Medications', icon: 'file-heart' },
    ...(process.env.NABD_FEATURE_REFERRALS === 'true' ? [{ href: '/patient/referrals', label: locale === 'ar' ? 'الإحالات الطبية' : 'Referrals', icon: 'stethoscope' as const }] : []),
    { href: '/patient/timeline', label: locale === 'ar' ? 'الخط الزمني الصحي' : 'Health timeline', icon: 'file-heart' },
    { href: '/patient/consent', label: t.patient.consent, icon: 'shield-check' },
    { href: '/patient/messages', label: t.patient.messages, icon: 'messages-square' },
    { href: '/patient/notifications', label: locale === 'ar' ? 'الإشعارات' : 'Notifications', icon: 'bell' },
    { href: '/patient/profile', label: t.patient.profile, icon: 'user-round' },
  ];

  const secondaryNav: PortalNavItem[] = [
    { href: '/patient/book', label: locale === 'ar' ? 'حجز موعد' : 'Book appointment', icon: 'calendar-plus' },
    { href: '/doctors', label: locale === 'ar' ? 'دليل الأطباء' : 'Doctor directory', icon: 'stethoscope' },
  ];

  const initials = user.name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('');

  return (
    <>
      <PortalShell
        locale={locale}
        portalLabel={locale === 'ar' ? 'بوابة المريض' : 'Patient portal'}
        portalName={locale === 'ar' ? 'مساحتي الصحية' : 'My health space'}
        homeHref="/patient"
        user={{
          name: user.name,
          role: patientFile
            ? `${locale === 'ar' ? 'مريض' : 'Patient'} · ${patientFile.fileNumber}`
            : locale === 'ar'
              ? 'مريض'
              : 'Patient',
          email: user.email,
          initials,
        }}
        nav={nav}
        secondaryNav={secondaryNav}
      >
        {children}
      </PortalShell>
      <NabdAssistant locale={locale} surface="patient" signedIn />
    </>
  );
}
