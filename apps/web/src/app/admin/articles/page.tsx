import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requireAdmin } from '@/lib/portal';
import { PageHeader, Panel } from '@/components/portal/ui';
import { AdminHealthArticles } from '@/components/portal/admin-health-articles';

export default async function AdminArticlesPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const admin = await requireAdmin('/admin/articles');
  if (admin.platformRole !== 'SUPER_ADMIN') return <Panel><p className="text-sm font-bold text-slate-700">{ar ? 'إدارة المحتوى متاحة لمالك المنصة فقط.' : 'Content management is available to the platform owner only.'}</p></Panel>;
  const articles = await prisma.healthArticle.findMany({
    orderBy: { updatedAt: 'desc' },
    take: 100,
    select: { id: true, slug: true, locale: true, title: true, summary: true, body: true, category: true, sourceReferences: true, status: true, publishedAt: true },
  });
  return <div className="space-y-5">
    <PageHeader title={ar ? 'المقالات الصحية' : 'Health articles'} subtitle={ar ? 'اكتب المحتوى بمراجعه، أرسله للمراجعة ثم انشره. لا يظهر للعامة قبل النشر.' : 'Create sourced content, review it, then publish. Drafts remain private.'} />
    <Panel><AdminHealthArticles locale={locale} articles={articles.map((article) => ({ ...article, publishedAt: article.publishedAt?.toISOString() ?? null }))} /></Panel>
  </div>;
}
