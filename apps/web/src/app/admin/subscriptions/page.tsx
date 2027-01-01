import { Building2, CreditCard, ReceiptText } from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { formatMoney } from '@/lib/format';
import { EmptyState, PageHeader, Panel } from '@/components/portal/ui';
import { cn } from '@nabd/ui-web';

const statusMeta: Record<string, { ar: string; en: string; tone: string }> = {
  ACTIVE: { ar: 'نشط', en: 'Active', tone: 'bg-emerald-50 text-emerald-700' },
  TRIALING: { ar: 'فترة تجربة', en: 'Trial', tone: 'bg-blue-50 text-blue-700' },
  PAST_DUE: { ar: 'متأخر', en: 'Past due', tone: 'bg-rose-50 text-rose-700' },
  CANCELLED: { ar: 'ملغي', en: 'Cancelled', tone: 'bg-slate-100 text-slate-600' },
  EXPIRED: { ar: 'منتهي', en: 'Expired', tone: 'bg-slate-100 text-slate-600' },
};

export default async function AdminSubscriptionsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  await requireAdmin('/admin/subscriptions', 'billing:manage');

  const [subscriptions, plans] = await Promise.all([
    prisma.subscription.findMany({
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
      take: 100,
      select: {
        id: true,
        status: true,
        currentPeriodEnd: true,
        trialEndsAt: true,
        organization: { select: { id: true, name: true, status: true, currency: true } },
        plan: { select: { name: true, priceMonthly: true, currency: true, isActive: true } },
      },
    }),
    prisma.plan.findMany({ where: { isActive: true }, orderBy: { priceMonthly: 'asc' }, take: 20 }),
  ]);
  const active = subscriptions.filter((item) => item.status === 'ACTIVE');
  const mrrByCurrency = new Map<string, number>();
  for (const subscription of active) {
    const currency = subscription.plan.currency || subscription.organization.currency || 'YER';
    mrrByCurrency.set(currency, (mrrByCurrency.get(currency) ?? 0) + Number(subscription.plan.priceMonthly ?? 0));
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'الاشتراكات والفوترة' : 'Subscriptions & billing'}
        subtitle={ar ? 'الاشتراكات والخطط المسجلة للمؤسسات في المنصة.' : 'Plans and subscriptions recorded for platform organizations.'}
        action={<span className="inline-flex h-9 items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-3 text-[10px] font-bold text-blue-700"><CreditCard className="h-3.5 w-3.5" />{ar ? 'بيانات مسجلة' : 'Recorded data'}</span>}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Panel><p className="text-[10px] text-slate-500">{ar ? 'الاشتراكات النشطة' : 'Active subscriptions'}</p><p className="mt-1 text-xl font-extrabold text-navy-900">{active.length}</p></Panel>
        <Panel><p className="text-[10px] text-slate-500">{ar ? 'فترات التجربة' : 'Trials'}</p><p className="mt-1 text-xl font-extrabold text-navy-900">{subscriptions.filter((item) => item.status === 'TRIALING').length}</p></Panel>
        <Panel><p className="text-[10px] text-slate-500">{ar ? 'الإيراد الشهري المسجل' : 'Recorded monthly recurring revenue'}</p><p className="mt-1 flex flex-wrap gap-2 text-sm font-extrabold text-navy-900">{mrrByCurrency.size ? [...mrrByCurrency].map(([currency, amount]) => <span key={currency}>{formatMoney(amount, currency, locale)}</span>) : '—'}</p></Panel>
      </div>

      <Panel title={ar ? 'اشتراكات المؤسسات' : 'Organization subscriptions'}>
        {subscriptions.length ? <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-start text-[11px]">
            <thead className="border-b border-slate-100 text-[9px] text-slate-400"><tr>
              <th className="px-3 py-3 text-start">{ar ? 'المؤسسة' : 'Organization'}</th><th className="px-3 py-3 text-start">{ar ? 'الخطة' : 'Plan'}</th><th className="px-3 py-3 text-start">{ar ? 'السعر الشهري' : 'Monthly price'}</th><th className="px-3 py-3 text-start">{ar ? 'الحالة' : 'Status'}</th><th className="px-3 py-3 text-start">{ar ? 'التجديد / نهاية التجربة' : 'Renewal / trial end'}</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">{subscriptions.map((subscription) => {
              const status = statusMeta[subscription.status] ?? statusMeta.EXPIRED;
              const endsAt = subscription.currentPeriodEnd ?? subscription.trialEndsAt;
              return <tr key={subscription.id}>
                <td className="px-3 py-3"><span className="inline-flex items-center gap-2 font-semibold text-navy-900"><Building2 className="h-3.5 w-3.5 text-slate-400" />{subscription.organization.name}</span></td>
                <td className="px-3 py-3 text-slate-600">{subscription.plan.name}</td>
                <td className="px-3 py-3 text-slate-700">{subscription.plan.priceMonthly == null ? '—' : formatMoney(Number(subscription.plan.priceMonthly), subscription.plan.currency || subscription.organization.currency || 'YER', locale)}</td>
                <td className="px-3 py-3"><span className={cn('rounded-full px-2 py-1 text-[9px] font-bold', status.tone)}>{ar ? status.ar : status.en}</span></td>
                <td className="px-3 py-3 text-slate-500">{endsAt ? new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en', { dateStyle: 'medium', timeZone: 'Asia/Aden' }).format(endsAt) : '—'}</td>
              </tr>;
            })}</tbody>
          </table>
        </div> : <EmptyState icon={<ReceiptText className="h-5 w-5" />} title={ar ? 'لا توجد اشتراكات مسجلة' : 'No subscriptions recorded'} body={ar ? 'ستظهر الاشتراكات هنا بعد تسجيلها للمؤسسات.' : 'Subscriptions will appear here after they are recorded for organizations.'} />}
      </Panel>

      <Panel title={ar ? 'الخطط المتاحة' : 'Available plans'}>
        {plans.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{plans.map((plan) => <article key={plan.id} className="rounded-xl border border-slate-100 p-4">
          <h2 className="text-sm font-bold text-navy-900">{plan.name}</h2>
          <p className="mt-1 text-base font-extrabold text-navy-800">{plan.priceMonthly == null ? (ar ? 'حسب الاتفاق' : 'Custom') : formatMoney(Number(plan.priceMonthly), plan.currency, locale)}<span className="ms-1 text-[9px] font-normal text-slate-400">/{ar ? 'شهر' : 'month'}</span></p>
          {plan.description ? <p className="mt-2 text-[10px] leading-5 text-slate-500">{plan.description}</p> : null}
        </article>)}</div> : <p className="text-[10px] text-slate-500">{ar ? 'لا توجد خطط نشطة مسجلة.' : 'No active plans are recorded.'}</p>}
      </Panel>
    </div>
  );
}
