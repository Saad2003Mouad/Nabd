import { Globe, Lock, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDate } from '@/lib/format';
import { getLocale } from '@/lib/i18n';
import { requirePatient } from '@/lib/portal';
import { PatientProfileForm } from '@/components/portal/patient-profile-form';
import { InfoRow, PageHeader, Panel } from '@/components/portal/ui';

export default async function PatientProfilePage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { user, patientProfileId } = await requirePatient('/patient/profile');

  const profile = await prisma.patientProfile.findUnique({
    where: { id: patientProfileId },
    include: { user: { select: { email: true, emailVerifiedAt: true, createdAt: true, locale: true } } },
  });

  if (!profile) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الملف الشخصي' : 'Profile'}
        subtitle={ar ? 'بياناتك الأساسية وجهات الاتصال. التغييرات تُحفظ في قاعدة البيانات.' : 'Your core details and contacts. Changes are saved to the database.'}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Panel title={ar ? 'المعلومات الشخصية' : 'Personal information'}>
            <PatientProfileForm
              locale={locale}
              initial={{
                name: user.name,
                phone: user.phone ?? '',
                city: profile.city ?? '',
                address: profile.address ?? '',
                emergencyName: profile.emergencyName ?? '',
                emergencyPhone: profile.emergencyPhone ?? '',
              }}
            />
          </Panel>

          <Panel title={ar ? 'بيانات الحساب' : 'Account details'}>
            <div className="grid gap-x-6 sm:grid-cols-2">
              <InfoRow label={ar ? 'البريد الإلكتروني' : 'Email'} value={<span dir="ltr" className="inline-flex items-center gap-1"><Mail className="h-3 w-3 text-slate-400" />{profile.user.email}</span>} />
              <InfoRow label={ar ? 'تاريخ الميلاد' : 'Date of birth'} value={profile.dateOfBirth ? formatDate(profile.dateOfBirth, locale) : '—'} />
              <InfoRow label={ar ? 'فصيلة الدم' : 'Blood type'} value={profile.bloodType ?? '—'} />
              <InfoRow label={ar ? 'الجنس' : 'Gender'} value={profile.gender === 'FEMALE' ? (ar ? 'أنثى' : 'Female') : profile.gender === 'MALE' ? (ar ? 'ذكر' : 'Male') : (ar ? 'غير محدد' : 'Undisclosed')} />
              <InfoRow label={ar ? 'الدولة' : 'Country'} value={profile.countryCode} />
              <InfoRow label={ar ? 'تاريخ الانضمام' : 'Member since'} value={formatDate(profile.user.createdAt, locale)} />
            </div>
          </Panel>
        </div>

        <aside className="space-y-3">
          <Panel title={ar ? 'حالة الحساب' : 'Account status'}>
            <div className="space-y-3">
              <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50 p-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 text-emerald-600" />
                <div>
                  <p className="text-[10px] font-bold text-emerald-900">{ar ? 'حساب نشط' : 'Active account'}</p>
                  <p className="mt-0.5 text-[9px] leading-5 text-emerald-700/80">{ar ? 'البريد موثق والجلسة محمية.' : 'Email verified and session protected.'}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
                <Lock className="mt-0.5 h-4 w-4 text-slate-500" />
                <div>
                  <p className="text-[10px] font-bold text-navy-900">{ar ? 'جلسة آمنة' : 'Secure session'}</p>
                  <p className="mt-0.5 text-[9px] leading-5 text-slate-500">{ar ? 'رمز الجلسة مخزن في كوكي HttpOnly ولا يظهر للمتصفح.' : 'The session token is stored in an HttpOnly cookie and is not exposed to browser scripts.'}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
                <Globe className="mt-0.5 h-4 w-4 text-blue-500" />
                <div>
                  <p className="text-[10px] font-bold text-navy-900">{ar ? 'لغة الواجهة' : 'Interface language'}</p>
                  <p className="mt-0.5 text-[9px] leading-5 text-slate-500">{ar ? 'العربية (افتراضي) أو الإنجليزية من زر اللغة أعلى الصفحة.' : 'Arabic (default) or English from the language switch.'}</p>
                </div>
              </div>
            </div>
          </Panel>

          <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
            <p className="flex items-center gap-1.5 text-[10px] font-bold text-blue-900"><UserRound className="h-3.5 w-3.5" />{ar ? 'ملاحظة' : 'Note'}</p>
            <p className="mt-1 text-[9px] leading-5 text-blue-800/80">{ar ? 'تعديل الاسم أو الهاتف ينعكس على المواعيد والرسائل الجديدة، ولا يغير السجلات الطبية الموقعة.' : 'Changing your name or phone affects new appointments and messages; signed clinical records keep their original text.'}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
