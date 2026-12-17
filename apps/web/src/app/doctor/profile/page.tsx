import { BadgeCheck, Building2, GraduationCap, Languages, ShieldCheck, Stethoscope } from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDate } from '@/lib/format';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { DoctorProfileForm } from '@/components/portal/doctor-profile-form';
import { SecureFileManager } from '@/components/portal/secure-file-manager';
import { InfoRow, PageHeader, Panel, StatusBadge } from '@/components/portal/ui';

export default async function DoctorProfilePage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { user, doctorProfileId } = await requireDoctor('/doctor/profile');

  const doctor = await prisma.doctorProfile.findUniqueOrThrow({
    where: { id: doctorProfileId },
    include: {
      organizations: {
        where: { status: 'ACTIVE' },
        orderBy: { createdAt: 'asc' },
        include: {
          organization: { select: { name: true, type: true, city: true } },
          branch: { select: { name: true, city: true } },
        },
      },
      verificationDocuments: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  });

  const credentials = doctor.qualifications.length ? doctor.qualifications : [];
  const documents = doctor.verificationDocuments;

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'ملفي المهني' : 'Professional profile'}
        subtitle={ar ? 'بياناتك المعروضة للمرضى، وحالة التوثيق، ومواقع عملك.' : 'The details patients see, your verification status, and your practice locations.'}
        action={<StatusBadge status={doctor.verificationStatus} locale={locale} />}
      />

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <Panel title={ar ? 'تعديل الملف' : 'Edit profile'}>
            <DoctorProfileForm
              locale={locale}
              initial={{
                bio: doctor.bio ?? '',
                yearsOfExperience: doctor.yearsOfExperience,
                specialties: doctor.specialties,
                languages: doctor.languages,
                licenseNumber: doctor.licenseNumber ?? '',
                travelBufferMinutes: doctor.travelBufferMinutes,
              }}
            />
          </Panel>

          <Panel title={ar ? 'بيانات مهنية' : 'Professional details'}>
            <div className="grid gap-x-6 sm:grid-cols-2">
              <InfoRow label={ar ? 'الاسم' : 'Name'} value={user.name} />
              <InfoRow label={ar ? 'البريد' : 'Email'} value={<span dir="ltr">{user.email}</span>} />
              <InfoRow label={ar ? 'التخصصات' : 'Specialties'} value={doctor.specialties.join(' · ') || '—'} />
              <InfoRow label={ar ? 'سنوات الخبرة' : 'Experience'} value={`${doctor.yearsOfExperience} ${ar ? 'سنة' : 'years'}`} />
              <InfoRow label={ar ? 'اللغات' : 'Languages'} value={doctor.languages.join(' · ')} />
              <InfoRow label={ar ? 'رقم الترخيص' : 'Licence'} value={<span dir="ltr">{doctor.licenseNumber ?? '—'}</span>} />
              <InfoRow label={ar ? 'بلد الترخيص' : 'Licence country'} value={doctor.licenseCountry} />
              <InfoRow label={ar ? 'انتهاء الترخيص' : 'Licence expiry'} value={doctor.licenseExpiry ? formatDate(doctor.licenseExpiry, locale) : '—'} />
              <InfoRow label={ar ? 'فاصل الانتقال بين المواقع' : 'Travel buffer between locations'} value={`${doctor.travelBufferMinutes} ${ar ? 'دقيقة' : 'min'}`} />
              {doctor.organizations.some((link) => link.travelBufferMinutes !== null) ? (
                <InfoRow
                  label={ar ? 'فاصل خاص ببعض المواقع' : 'Location-specific buffer'}
                  value={doctor.organizations
                    .filter((link) => link.travelBufferMinutes !== null)
                    .map((link) => `${link.organization.name}: ${link.travelBufferMinutes} ${ar ? 'د' : 'min'}`)
                    .join(' · ')}
                />
              ) : null}
            </div>
            {credentials.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {credentials.map((item) => (
                  <span key={item} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[9px] font-bold text-blue-700"><GraduationCap className="h-3 w-3" />{item}</span>
                ))}
              </div>
            ) : null}
          </Panel>
        </div>

        <div className="space-y-3">
          <Panel title={ar ? 'مواقع العمل' : 'Practice locations'}>
            {doctor.organizations.length ? (
              <div className="space-y-2">
                {doctor.organizations.map((link) => (
                  <div key={link.id} className="rounded-xl border border-slate-100 p-3">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold text-navy-900"><Building2 className="h-3.5 w-3.5 text-blue-500" />{link.organization.name}</p>
                    <p className="mt-0.5 text-[9px] text-slate-500">
                      {link.branch ? `${link.branch.name}${link.branch.city ? ` · ${link.branch.city}` : ''}` : ar ? 'كل فروع المؤسسة' : 'All organization branches'}
                    </p>
                    <p className="mt-1 text-[8px] text-slate-400">{link.employmentType ?? '—'}{link.consultationFee ? ` · ${Number(link.consultationFee)} YER` : ''}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لا مواقع عمل نشطة' : 'No active practice locations'}</p>
            )}
          </Panel>

          <Panel title={ar ? 'التوثيق' : 'Verification'}>
            <div className="rounded-xl bg-emerald-50 p-3">
              <p className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-900"><ShieldCheck className="h-3.5 w-3.5" />{ar ? 'حالة الحساب' : 'Account status'}</p>
              <p className="mt-1 text-[9px] leading-5 text-emerald-800/80">{ar ? 'يظهر ملفك في دليل الأطباء بعد اعتماد الترخيص من الإدارة.' : 'Your profile appears in the public directory after the platform team approves your licence.'}</p>
            </div>
            <div className="mt-2 space-y-2">
              {documents.length ? documents.map((document) => (
                <div key={document.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 p-2.5">
                  <div>
                    <p className="text-[10px] font-bold text-navy-900">{document.type.replaceAll('_', ' ')}</p>
                    <p className="text-[8px] text-slate-400">{formatDate(document.createdAt, locale)}{document.notes ? ` · ${document.notes}` : ''}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {document.fileId ? <a href={`/api/v1/files/${document.fileId}`} target="_blank" rel="noopener noreferrer" className="text-[8px] font-bold text-blue-700">{ar ? 'تنزيل' : 'Download'}</a> : null}
                    <StatusBadge status={document.status} locale={locale} />
                  </div>
                </div>
              )) : <p className="py-3 text-center text-[10px] text-slate-400">{ar ? 'لا مستندات مرفوعة' : 'No documents uploaded'}</p>}
            </div>
          </Panel>

          <SecureFileManager
            locale={locale}
            endpoint="/api/v1/doctor/verification/documents"
            title={ar ? 'رفع مستندات التوثيق' : 'Upload verification documents'}
            typeField="type"
            typeOptions={[
              { value: 'MEDICAL_LICENSE', labelAr: 'ترخيص طبي', labelEn: 'Medical licence' },
              { value: 'IDENTITY', labelAr: 'هوية', labelEn: 'Identity' },
              { value: 'QUALIFICATION', labelAr: 'مؤهل علمي', labelEn: 'Qualification' },
              { value: 'OTHER', labelAr: 'مستند آخر', labelEn: 'Other document' },
            ]}
          />

          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-[9px] leading-5 text-slate-500">
            <p className="flex items-center gap-1.5 font-bold text-navy-900"><Stethoscope className="h-3.5 w-3.5 text-blue-500" />{ar ? 'الملف العام' : 'Public profile'}</p>
            <p className="mt-1">{ar ? 'يُعرض التخصص والنبذة وسنوات الخبرة واللغات في دليل الأطباء. لا تُعرض بيانات التواصل الخاصة.' : 'Your specialty, bio, experience, and languages appear in the doctor directory. Private contact details are never shown.'}</p>
            <p className="mt-2 flex items-center gap-1 text-[8px] text-slate-400"><BadgeCheck className="h-3 w-3 text-emerald-500" />{ar ? `آخر تحديث: ${formatDate(doctor.updatedAt, locale)}` : `Last updated: ${formatDate(doctor.updatedAt, locale)}`}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
