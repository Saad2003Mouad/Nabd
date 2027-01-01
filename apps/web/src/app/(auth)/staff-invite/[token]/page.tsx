import Link from 'next/link';
import { createHash } from 'node:crypto';
import { UserCheck, UserX } from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { StaffInviteAcceptForm } from '@/components/auth/staff-invite-accept-form';

export default async function StaffInvitePage({ params }: { params: Promise<{ token: string }> }) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { token } = await params;
  const tokenHash = createHash('sha256').update(token).digest('hex');

  const membership = await prisma.membership.findUnique({
    where: { inviteTokenHash: tokenHash },
    select: {
      id: true,
      status: true,
      inviteExpiresAt: true,
      organization: { select: { name: true, slug: true } },
      user: { select: { email: true, name: true } },
    },
  });

  const valid =
    Boolean(membership) &&
    membership?.status === 'INVITED' &&
    Boolean(membership.inviteExpiresAt && membership.inviteExpiresAt.getTime() > Date.now());

  if (!valid || !membership) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center px-4 py-12" dir={ar ? 'rtl' : 'ltr'}>
        <div className="w-full rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <UserX className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-navy-900">
            {ar ? 'رابط الدعوة غير صالح أو منتهي' : 'This invite link is invalid or expired'}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {ar
              ? 'اطلب من مالك المؤسسة إعادة إصدار رابط دعوة جديد من صفحة فريق المؤسسة.'
              : 'Ask the organization owner to issue a new invite link from the organization team page.'}
          </p>
          <Link
            href="/login"
            className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
          >
            {ar ? 'العودة لتسجيل الدخول' : 'Back to sign in'}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center px-4 py-12" dir={ar ? 'rtl' : 'ltr'}>
      <div className="w-full rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <UserCheck className="h-6 w-6" />
        </div>
        <div className="mt-4 text-center">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">NABD · نبض</p>
          <h1 className="mt-1 text-xl font-extrabold text-navy-900">
            {ar ? `انضم إلى فريق ${membership.organization.name}` : `Join ${membership.organization.name}`}
          </h1>
          <p className="mt-2 text-xs leading-6 text-slate-500">
            {ar
              ? 'اختر كلمة مرور لحسابك لتفعيل العضوية والدخول إلى بوابة المؤسسة. لا ننشئ كلمات مرور تلقائية.'
              : 'Choose a password for your account to activate membership and access the organization portal. We never generate passwords automatically.'}
          </p>
        </div>
        <StaffInviteAcceptForm
          locale={locale}
          token={token}
          email={membership.user.email}
          name={membership.user.name}
          organizationName={membership.organization.name}
        />
      </div>
    </main>
  );
}
