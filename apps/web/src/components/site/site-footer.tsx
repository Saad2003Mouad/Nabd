import Link from 'next/link';
import { Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { getDictionary, getLocale } from '@/lib/i18n';
import { Logo } from '@/components/brand/logo';

export async function SiteFooter() {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const year = new Date().getFullYear();

  const columns = [
    {
      title: locale === 'ar' ? 'الرعاية' : 'Care',
      links: [
        { href: '/organizations', label: t.nav.organizations },
        { href: '/doctors', label: t.nav.doctors },
        { href: '/specialties', label: t.nav.specialties },
        { href: '/patient/book', label: locale === 'ar' ? 'حجز موعد' : 'Book appointment' },
      ],
    },
    {
      title: locale === 'ar' ? 'المنصة' : 'Platform',
      links: [
        { href: '/for-organizations', label: t.nav.forOrganizations },
        { href: '/for-doctors', label: t.nav.forDoctors },
        { href: '/about', label: t.nav.about },
        { href: '/login', label: t.nav.login },
      ],
    },
    {
      title: locale === 'ar' ? 'الثقة والأمان' : 'Trust & safety',
      links: [
        { href: '/legal/privacy', label: locale === 'ar' ? 'سياسة الخصوصية' : 'Privacy policy' },
        { href: '/legal/terms', label: locale === 'ar' ? 'شروط الاستخدام' : 'Terms of use' },
        { href: '/legal/patient-rights', label: locale === 'ar' ? 'حقوق المريض' : 'Patient rights' },
        { href: '/status', label: locale === 'ar' ? 'حالة المنصة' : 'Platform status' },
      ],
    },
  ];

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-7 text-slate-500">
            {locale === 'ar'
              ? 'نبض منصة صحية رقمية عالمية تربط المرضى بالأطباء والمؤسسات الصحية، مع سجل طبي موحد وخصوصية محمية بالتصميم.'
              : 'NABD is a global digital health platform connecting patients with doctors and healthcare organizations, built around a unified record and privacy by design.'}
          </p>
          <div className="mt-5 grid gap-2 text-xs text-slate-500">
            <span className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-blue-500" />
              {locale === 'ar' ? 'صنعاء · اليمن — منصة عالمية' : 'Sana’a · Yemen — global platform'}
            </span>
            <span className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-blue-500" />
              hello@nabd.health
            </span>
            <span className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-blue-500" />
              +967 1 000 0000
            </span>
          </div>
        </div>

        {columns.map((column) => (
          <div key={column.title}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-navy-900">{column.title}</h3>
            <ul className="mt-4 grid gap-2.5">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-slate-500 transition hover:text-navy-800">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-slate-100">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 py-5 text-[11px] text-slate-400 sm:flex-row">
          <p>© {year} NABD | نَبْض. {locale === 'ar' ? 'جميع الحقوق محفوظة.' : 'All rights reserved.'}</p>
          <p className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            {locale === 'ar' ? 'بيئة تجريبية — لا تُستخدم بيانات مرضى حقيقية' : 'Demo environment — no real patient data'}
          </p>
        </div>
      </div>
    </footer>
  );
}
