import { AlertTriangle, Search, ShieldAlert, ShieldCheck, UserRound } from 'lucide-react';
import { prisma } from '@nabd/db';
import { formatDateInZone } from '@nabd/core';
import { getLocale } from '@/lib/i18n';
import { requireDoctor } from '@/lib/portal';
import { EmergencyAccessButton } from '@/components/portal/emergency-access-button';
import { EmptyState, PageHeader, Panel, StatusBadge } from '@/components/portal/ui';

export default async function DoctorEmergencyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { user, doctorProfileId } = await requireDoctor('/doctor/emergency');
  const params = await searchParams;
  const query = typeof params.q === 'string' ? params.q.trim() : '';

  const [doctor, practices, recent] = await Promise.all([
    prisma.doctorProfile.findUnique({ where: { id: doctorProfileId }, select: { verificationStatus: true } }),
    prisma.doctorOrganization.findMany({
      where: { doctorProfileId, status: 'ACTIVE' },
      select: { organizationId: true },
    }),
    prisma.emergencyAccess.findMany({
      where: { actorUserId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: {
        id: true,
        reason: true,
        status: true,
        createdAt: true,
        expiresAt: true,
        organizationPatient: {
          select: {
            fileNumber: true,
            organization: { select: { timezone: true, name: true } },
            patientProfile: { select: { user: { select: { name: true } } } },
          },
        },
      },
    }),
  ]);

  const organizationIds = practices.map((practice) => practice.organizationId);
  const results = query && organizationIds.length
    ? await prisma.organizationPatient.findMany({
        where: {
          organizationId: { in: organizationIds },
          OR: [
            { fileNumber: { contains: query, mode: 'insensitive' } },
            { patientProfile: { user: { name: { contains: query, mode: 'insensitive' } } } },
            { patientProfile: { user: { phone: { contains: query } } } },
          ],
        },
        take: 15,
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          fileNumber: true,
          organization: { select: { name: true, timezone: true } },
          patientProfile: {
            select: {
              dateOfBirth: true,
              bloodType: true,
              user: { select: { name: true, phone: true } },
            },
          },
          _count: { select: { allergies: true, conditions: true, medications: true } },
        },
      })
    : [];

  const verified = doctor?.verificationStatus === 'VERIFIED';

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الوصول الطارئ' : 'Emergency access'}
        subtitle={ar
          ? 'فتح استثنائي ومسجَّل للبيانات الحرجة عند الحاجة السريرية العاجلة، ضمن مؤسساتك فقط.'
          : 'Exceptional, logged access to critical data for urgent clinical needs, within your organizations only.'}
      />

      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-[10px] leading-6 text-rose-900">
        <p className="flex items-center gap-2 text-[11px] font-extrabold"><ShieldAlert className="h-4 w-4" />{ar ? 'استخدم هذا الوصول فقط في الطوارئ الحقيقية' : 'Use this access only for genuine emergencies'}</p>
        <p className="mt-1">
          {ar
            ? 'كل فتح يُسجَّل بالسبب والوقت ويُرسل لإدارة المؤسسة للمراجعة. الصلاحية 30 دقيقة، والنطاق محدود بملف المؤسسة المحددة: الهوية، الحساسية، الحالات النشطة، الأدوية، وآخر النتائج الموسومة. لا يفتح هذا الوصول ملفات مؤسسات أخرى.'
            : 'Every open is recorded with a reason and timestamp and sent to organization administrators for review. Access lasts 30 minutes and is limited to the selected organization file: identity, allergies, active conditions, medications, and latest flagged results. It does not open files from other organizations.'}
        </p>
        {!verified ? (
          <p className="mt-2 flex items-center gap-1.5 font-bold text-rose-700"><AlertTriangle className="h-3.5 w-3.5" />{ar ? 'حسابك الطبي غير موثّق بعد؛ سيُرفض الوصول الطارئ حتى يتم التوثيق.' : 'Your medical account is not verified yet; emergency access will be refused until verification.'}</p>
        ) : null}
      </div>

      <Panel>
        <form action="/doctor/emergency" className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-[260px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              name="q"
              defaultValue={query}
              autoFocus
              placeholder={ar ? 'ابحث برقم الملف، اسم المريض، أو الهاتف' : 'Search by file number, patient name, or phone'}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 ps-9 pe-3 text-[11px] outline-none focus:border-blue-400 focus:bg-white"
            />
          </label>
          <button type="submit" className="h-11 rounded-xl bg-navy-900 px-5 text-[10px] font-bold text-white">{ar ? 'بحث' : 'Search'}</button>
        </form>
        <p className="mt-2 flex items-center gap-1.5 text-[9px] text-slate-400">
          <ShieldCheck className="h-3 w-3" />
          {ar ? 'البحث لا يفتح البيانات السريرية؛ يلزم تسجيل سبب الوصول أولًا.' : 'Search does not open clinical data; a reason must be recorded first.'}
        </p>
      </Panel>

      {query ? (
        results.length ? (
          <Panel title={ar ? `نتائج البحث (${results.length})` : `Search results (${results.length})`}>
            <div className="space-y-2">
              {results.map((match) => {
                const age = match.patientProfile.dateOfBirth
                  ? Math.max(0, Math.floor((Date.now() - match.patientProfile.dateOfBirth.getTime()) / (365.25 * 24 * 60 * 60_000)))
                  : null;
                return (
                  <div key={match.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600"><UserRound className="h-5 w-5" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-extrabold text-navy-900">{match.patientProfile.user.name}</p>
                      <p className="mt-0.5 text-[9px] text-slate-500">
                        {match.fileNumber} · {match.organization.name}
                        {age !== null ? ` · ${age} ${ar ? 'سنة' : 'yrs'}` : ''}
                        {match.patientProfile.bloodType ? ` · ${match.patientProfile.bloodType}` : ''}
                      </p>
                      <p className="mt-1 text-[8px] text-slate-400">
                        {ar
                          ? `${match._count.allergies} حساسية · ${match._count.conditions} حالة · ${match._count.medications} دواء`
                          : `${match._count.allergies} allergies · ${match._count.conditions} conditions · ${match._count.medications} medications`}
                      </p>
                    </div>
                    <EmergencyAccessButton
                      organizationPatientId={match.id}
                      patientName={match.patientProfile.user.name}
                      fileNumber={match.fileNumber}
                      locale={locale}
                    />
                  </div>
                );
              })}
            </div>
          </Panel>
        ) : (
          <Panel>
            <EmptyState
              icon={<Search className="h-5 w-5" />}
              title={ar ? 'لا نتائج داخل مؤسساتك' : 'No results in your organizations'}
              body={ar ? 'تأكد من رقم الملف أو الاسم. لا يعرض البحث ملفات مؤسسات لا تعمل بها.' : 'Check the file number or name. Search never shows files from organizations where you do not work.'}
            />
          </Panel>
        )
      ) : null}

      <Panel title={ar ? 'آخر عمليات الوصول الطارئ التي سجلتها' : 'Your latest emergency accesses'}>
        {recent.length ? (
          <div className="space-y-2">
            {recent.map((access) => {
              const expired = access.status === 'ACTIVE' && access.expiresAt.getTime() <= Date.now();
              return (
                <div key={access.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold text-navy-900">
                      {access.organizationPatient.patientProfile.user.name} · {access.organizationPatient.fileNumber}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-[9px] text-slate-500">{access.reason}</p>
                    <p className="mt-0.5 text-[8px] text-slate-400">
                      {access.organizationPatient.organization.name} · {formatDateInZone(access.createdAt, access.organizationPatient.organization.timezone, locale)}
                    </p>
                  </div>
                  <StatusBadge
                    status={access.status === 'REVIEWED' ? 'REVIEWED' : expired ? 'EXPIRED' : 'ACTIVE'}
                    locale={locale}
                  />
                </div>
              );
            })}
          </div>
        ) : (
          <p className="py-4 text-center text-[10px] text-slate-400">{ar ? 'لم تسجل أي وصول طارئ بعد.' : 'You have not recorded emergency access yet.'}</p>
        )}
      </Panel>
    </div>
  );
}
