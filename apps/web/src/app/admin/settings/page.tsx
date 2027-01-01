import { Database, Settings2, ShieldCheck } from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { hasPlatformPermission } from '@nabd/auth';
import { getPlatformStatus } from '@/lib/platform-status';
import { EmptyState, PageHeader, Panel } from '@/components/portal/ui';
import { AdminSettingsForm } from '@/components/portal/admin-settings-form';

export default async function AdminSettingsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const admin = await requireAdmin('/admin/settings', 'settings:manage');
  const [settings, platform] = await Promise.all([
    prisma.platformSetting.findMany({ orderBy: { key: 'asc' }, take: 100 }),
    getPlatformStatus(),
  ]);
  const canManage = hasPlatformPermission(admin, 'settings:manage');

  return <div className="space-y-5">
    <PageHeader title={ar ? 'إعدادات المنصة' : 'Platform settings'} subtitle={ar ? 'حالة الخدمات والإعدادات المحفوظة. تفعيل الخدمات يعتمد على إعدادات النشر وربط مزودي الخدمة.' : 'Service health and saved settings. Feature activation depends on deployment configuration and connected providers.'} />
    <div className="grid gap-3 sm:grid-cols-2">
      <Panel title={ar ? 'الاتصال بالخدمات' : 'Service connectivity'}>
        <div className="space-y-3 text-[10px]">
          <div className="flex items-center justify-between gap-3"><span className="inline-flex items-center gap-2 text-slate-600"><Database className="h-3.5 w-3.5" />{ar ? 'قاعدة البيانات' : 'Database'}</span><b className={platform.database === 'up' ? 'text-emerald-700' : 'text-rose-700'}>{platform.database === 'up' ? (ar ? 'متصلة' : 'Connected') : platform.database === 'down' ? (ar ? 'غير متصلة' : 'Unavailable') : (ar ? 'غير معروف' : 'Unknown')}</b></div>
          <div className="flex items-center justify-between gap-3"><span className="inline-flex items-center gap-2 text-slate-600"><ShieldCheck className="h-3.5 w-3.5" />{ar ? 'التخزين الآمن' : 'Secure storage'}</span><b className={platform.features.secureStorage ? 'text-emerald-700' : 'text-amber-700'}>{platform.features.secureStorage ? (ar ? 'مهيأ' : 'Configured') : (ar ? 'غير مهيأ' : 'Not configured')}</b></div>
          <div className="flex items-center justify-between gap-3"><span className="inline-flex items-center gap-2 text-slate-600"><Settings2 className="h-3.5 w-3.5" />{ar ? 'مساعد الذكاء الاصطناعي' : 'AI assistant'}</span><b className={platform.features.ai ? 'text-emerald-700' : 'text-amber-700'}>{platform.features.ai ? (ar ? 'مفعّل في الخدمة' : 'Enabled in service') : (ar ? 'غير مفعّل' : 'Disabled')}</b></div>
          <div className="flex items-center justify-between gap-3"><span className="text-slate-600">{ar ? 'الدفع الإلكتروني' : 'Online payments'}</span><b className="text-amber-700">{ar ? 'غير متاح' : 'Unavailable'}</b></div>
          <div className="flex items-center justify-between gap-3"><span className="text-slate-600">{ar ? 'إصدار API' : 'API version'}</span><b className="font-mono text-slate-700" dir="ltr">{platform.version ?? '—'}</b></div>
        </div>
      </Panel>
      <Panel title={ar ? 'الإعدادات المحفوظة' : 'Saved settings'}>
        {settings.length ? (
          canManage ? (
            <AdminSettingsForm
              locale={locale}
              settings={settings.map((setting) => ({ key: setting.key, value: setting.value }))}
            />
          ) : (
            <div className="divide-y divide-slate-100">{settings.map((setting) => <div key={setting.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
              <span className="text-[10px] text-slate-600">{setting.key}</span>
              <code className="max-w-full break-all rounded bg-slate-50 px-2 py-1 text-[9px] text-slate-700" dir="ltr">{JSON.stringify(setting.value)}</code>
            </div>)}</div>
          )
        ) : <EmptyState icon={<Settings2 className="h-5 w-5" />} title={ar ? 'لا توجد إعدادات محفوظة' : 'No saved settings'} body={ar ? 'تعرض هذه الصفحة قيم الإعدادات التي تم حفظها في المنصة.' : 'Saved platform configuration values will appear here.'} />}
      </Panel>
    </div>
    <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[9px] leading-5 text-amber-900">{ar ? 'هذه الصفحة تعرض الحالة التشغيلية ولا تغيّر مفاتيح النشر أو إعدادات مزودي الدفع والتخزين. تعديل القيم هنا دون ربطها بالخدمات لا يفعّل الميزة فعليًا.' : 'This page reports runtime status and does not change deployment secrets or payment/storage providers. Saving a setting without wiring it into a service does not activate that feature.'}</p>
  </div>;
}
