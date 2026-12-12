import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Info } from 'lucide-react';
import { getDictionary, getLocale } from '@/lib/i18n';
import { getPortalUser } from '@/lib/session';
import { PortalShell, type PortalNavItem } from '@/components/portal/portal-shell';
import { NabdAssistant } from '@/components/assistant/nabd-assistant';
import { patientProfile } from '@/lib/demo-data';

export default async function PatientLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const user = await getPortalUser();

  const nav: PortalNavItem[] = [
    { href: '/patient', label: t.patient.home, icon: 'layout-dashboard' },
    { href: '/patient/appointments', label: t.patient.appointments, icon: 'calendar-days' },
    { href: '/patient/records', label: t.patient.records, icon: 'file-heart' },
    { href: '/patient/consent', label: t.patient.consent, icon: 'shield-check' },
    { href: '/patient/messages', label: t.patient.messages, icon: 'messages-square' },
    { href: '/patient/profile', label: t.patient.profile, icon: 'user-round' },
  ];

  const secondaryNav: PortalNavItem[] = [
    { href: '/patient/book', label: locale === 'ar' ? 'حجز موعد' : 'Book appointment', icon: 'calendar-plus' },
    { href: '/doctors', label: locale === 'ar' ? 'دليل الأطباء' : 'Doctor directory', icon: 'stethoscope' },
  ];

  const name = locale === 'ar'
    ? user?.name || patientProfile.name
    : patientProfile.nameEn;
  const initials = name.split(' ').slice(0, 2).map((part) => part[0]).join('');

  return (
    <>
    <PortalShell
      locale={locale}
      portalLabel={locale === 'ar' ? 'بوابة المريض' : 'Patient portal'}
      portalName={locale === 'ar' ? 'مساحتي الصحية' : 'My health space'}
      homeHref="/patient"
      user={{
        name,
        role: locale === 'ar' ? 'مريض · NBD-10428' : 'Patient · NBD-10428',
        email: user?.email || patientProfile.email,
        initials,
      }}
      nav={nav}
      secondaryNav={secondaryNav}
    >
      {!user && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-900">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            {locale === 'ar' ? 'وضع العرض التجريبي: تُعرض بيانات وهمية. ' : 'Demo preview: fictional data is shown. '}
            <Link href="/login" className="font-bold underline">{locale === 'ar' ? 'سجّل الدخول للمساحة الحقيقية' : 'Sign in to the real workspace'}</Link>
          </p>
        </div>
      )}
      {children}
    </PortalShell>
    <NabdAssistant locale={locale} surface="patient" signedIn={Boolean(user)} />
    </>
  );
}
