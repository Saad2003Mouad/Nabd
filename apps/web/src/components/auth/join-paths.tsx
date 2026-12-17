'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Stethoscope, User } from 'lucide-react';
import { cn } from '@nabd/ui-web';
import type { Locale } from '@/lib/i18n';
import { PatientRegisterForm } from './patient-register-form';
import { DoctorOnboardingForm } from './doctor-onboarding-form';
import { OrganizationOnboardingForm } from './organization-onboarding-form';

type PathKey = 'patient' | 'doctor' | 'organization';

export function JoinPaths({
  locale,
  initial = 'patient',
}: {
  locale: Locale;
  initial?: PathKey;
}) {
  const ar = locale === 'ar';
  const router = useRouter();
  const [path, setPath] = useState<PathKey>(initial);

  const tabs: Array<{ key: PathKey; ar: string; en: string; descAr: string; descEn: string; icon: typeof User }> = [
    {
      key: 'patient',
      ar: 'مريض',
      en: 'Patient',
      descAr: 'مجاني دائمًا — احجز واطلع على سجلك وأدر موافقاتك.',
      descEn: 'Always free — book, view your record, and manage consent.',
      icon: User,
    },
    {
      key: 'doctor',
      ar: 'طبيب',
      en: 'Doctor',
      descAr: 'ملف مهني واحد ومواقع عمل متعددة، أو عيادة خاصة باسمك.',
      descEn: 'One professional profile with many locations, or your own clinic.',
      icon: Stethoscope,
    },
    {
      key: 'organization',
      ar: 'مؤسسة صحية',
      en: 'Healthcare organization',
      descAr: 'مستشفى أو مركز أو عيادة — فرع رئيسي وفريق وصلاحيات.',
      descEn: 'Hospital, centre, or clinic — main branch, team, and permissions.',
      icon: Building2,
    },
  ];

  return (
    <div>
      <div role="tablist" aria-label={ar ? 'اختر نوع الحساب' : 'Choose an account type'} className="grid gap-2 sm:grid-cols-3">
        {tabs.map((tab) => {
          const active = path === tab.key;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="join-form-panel"
              onClick={() => {
                setPath(tab.key);
                router.replace(`/join?path=${tab.key}`, { scroll: false });
              }}
              className={cn(
                'group relative flex min-h-[82px] items-center gap-3 overflow-hidden rounded-2xl border p-3.5 text-start transition sm:min-h-[92px] sm:p-4',
                active
                  ? 'border-[#0b2930] bg-[#0b2930] text-white shadow-[0_16px_32px_-20px_rgba(6,35,49,.75)]'
                  : 'border-slate-200 bg-[#fbfcfc] text-navy-900 hover:border-[#e4a0a9] hover:bg-white',
              )}
            >
              {active && <span className="absolute inset-x-0 top-0 h-[3px] bg-[#e5233e]" aria-hidden />}
              <span
                className={cn(
                  'grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors',
                  active ? 'bg-white/10 text-[#ff8794]' : 'bg-[#fff0f1] text-[#d51d38] group-hover:bg-[#ffe7ea]',
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[12px] font-extrabold">{ar ? tab.ar : tab.en}</span>
                <span className={cn('mt-1 block text-[10px] leading-[1.7]', active ? 'text-blue-100/75' : 'text-slate-500')}>
                  {ar ? tab.descAr : tab.descEn}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div id="join-form-panel" className="mt-5 scroll-mt-24" role="tabpanel" aria-label={ar ? `نموذج ${tabs.find((tab) => tab.key === path)?.ar}` : `${tabs.find((tab) => tab.key === path)?.en} form`}>
        {path === 'patient' ? <PatientRegisterForm locale={locale} /> : null}
        {path === 'doctor' ? <DoctorOnboardingForm locale={locale} /> : null}
        {path === 'organization' ? <OrganizationOnboardingForm locale={locale} /> : null}
      </div>
    </div>
  );
}
