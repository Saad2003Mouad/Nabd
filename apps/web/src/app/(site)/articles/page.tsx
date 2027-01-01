import type { Metadata } from 'next';
import { BookOpen, ShieldCheck } from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import {
  dbHealthArticleToLocalized,
  getStaticHealthArticles,
  type LocalizedHealthArticle,
} from '@/lib/health-articles';
import { PageHero } from '@/components/site/page-hero';
import { HealthArticleCard } from '@/components/site/health-article-card';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({
    title: locale === 'ar' ? 'المقالات الصحية' : 'Health articles',
    description:
      locale === 'ar'
        ? 'مقالات صحية تثقيفية عامة مع مصادر موثوقة. المحتوى لا يشخّص ولا يستبدل استشارة مقدم الرعاية.'
        : 'General educational health articles with reliable sources. The content does not diagnose or replace advice from a care professional.',
    path: '/articles',
  });
}

export default async function HealthArticlesPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';

  const dbArticles = await prisma.healthArticle
    .findMany({
      where: { status: 'PUBLISHED', locale },
      orderBy: { publishedAt: 'desc' },
      take: 60,
      select: {
        slug: true,
        locale: true,
        title: true,
        summary: true,
        body: true,
        category: true,
        coverImageUrl: true,
        coverImageAlt: true,
        readMinutes: true,
        keyPoints: true,
        seekCare: true,
        sourceReferences: true,
        publishedAt: true,
        updatedAt: true,
      },
    })
    .catch(() => []);

  const dbLocalized = dbArticles.map((article) => dbHealthArticleToLocalized(article));
  const dbSlugs = new Set(dbLocalized.map((article) => article.slug));

  const items: LocalizedHealthArticle[] = [
    ...dbLocalized,
    ...getStaticHealthArticles(locale).filter((article) => !dbSlugs.has(article.slug)),
  ].sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  return (
    <>
      <PageHero
        locale={locale}
        eyebrow={ar ? 'مكتبة نبض الصحية' : 'NABD health library'}
        title={
          ar ? (
            <>
              معلومة صحية أوضح،
              <span className="text-blue-600"> من مصادر موثوقة.</span>
            </>
          ) : (
            <>
              Clearer health information,
              <span className="text-blue-600"> grounded in sources.</span>
            </>
          )
        }
        description={
          ar
            ? 'مقالات تثقيفية عامة توضّح المصادر وتتجنب الوعود المطلقة. المحتوى لا يشخّص ولا يستبدل استشارة مقدم الرعاية.'
            : 'General educational articles that cite their sources and avoid absolute promises. Content does not diagnose or replace advice from a care professional.'
        }
      >
        <p className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-line bg-white/75 px-3 py-1.5 text-[9.5px] font-bold text-slate-500">
          <ShieldCheck className="h-3 w-3 text-emerald-500" />
          {ar ? 'لكل مقال قائمة مصادر · محتوى تثقيفي عام' : 'Every article lists its sources · General education'}
        </p>
      </PageHero>

      <section className="mx-auto max-w-[1320px] px-6 py-12 sm:py-16">
        {items.length ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((article) => (
              <HealthArticleCard key={`${article.slug}-${article.publishedAt}`} article={article} locale={locale} />
            ))}
          </div>
        ) : (
          <div className="rounded-[24px] border border-dashed border-line bg-white p-10 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-bold text-slate-700">
              {ar ? 'ستظهر المقالات هنا بعد نشرها.' : 'Articles will appear here when published.'}
            </p>
          </div>
        )}

        <p className="mx-auto mt-8 max-w-2xl text-center text-[10px] leading-6 text-slate-400">
          {ar
            ? 'هذه المقالات للتثقيف الصحي العام، ولا تقدّم تشخيصًا فرديًا ولا وصفات طبية. استشر مقدم الرعاية بشأن حالتك.'
            : 'These articles are for general health education. They do not provide an individual diagnosis or prescriptions. Consult your care professional about your situation.'}
        </p>
      </section>
    </>
  );
}
