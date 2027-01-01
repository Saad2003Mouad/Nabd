import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { PageHeader } from '@/components/portal/ui';
import { AdminKnowledgeConsole } from '@/components/portal/admin-knowledge-console';

export default async function AdminKnowledgePage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const admin = await requireAdmin('/admin/knowledge', 'knowledge:review');

  return (
    <div className="space-y-5">
      <PageHeader
        title={ar ? 'المعرفة السريرية والاعتماد الطبي' : 'Clinical knowledge & medical approval'}
        subtitle={
          ar
            ? 'قائمة المراجعة الموثقة، الأدلة والتراخيص، مؤهلات المراجعين المستقلين، وسلسلة التوقيع SHA-256.'
            : 'Tamper-evident clinical knowledge review queue, evidence & licence gates, and independent physician/pharmacist credentialing.'
        }
      />
      <AdminKnowledgeConsole locale={locale} currentAdminId={admin.id} />
    </div>
  );
}
