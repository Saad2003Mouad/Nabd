import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, ShieldCheck } from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import {
  formatHealthArticleDate,
  getStaticHealthArticles,
  type LocalizedHealthArticle,
} from '@/lib/health-articles';
import { PageHero } from '@/components/site/page-hero';
import { HealthArticleCard } from '@/components/site/health-article-card';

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

type ListingArticle = {
  slug: string;
  title: string;
  summary: string;
  category: string;
  publishedAt: string | Date | null;
  staticArticle?: LocalizedHealthArticle;
};

export default async function HealthArticlesPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;

  const dbArticles = await prisma.healthArticle.findMany({
    where: { status: 'PUBLISHED', locale },
    orderBy: { publishedAt: 'desc' },
    take: 30,
    select: { slug: true, title: true, summary: true, category: true, publishedAt: true },
  });

  const staticArticles = getStaticHealthArticles(locale);
  const dbSlugs = new Set(dbArticles.map((article) => article.slug));

  const items: ListingArticle[] = [
    ...dbArticles.map((article) => ({
      slug: article.slug,
      title: article.title,
      summary: article.summary,
      category: article.category,
      publishedAt: article.publishedAt,
    })),
    ...staticArticles
      .filter((article) => !dbSlugs.has(article.slug))
      .map((article) => ({
        slug: article.slug,
        title: article.title,
        summary: article.summary,
        category: article.category,
        publishedAt: article.publishedAt,
        staticArticle: article,
      })),
  ].sort((a, b) => {
    const aTime = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
    const bTime = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
    return bTime - aTime;
  });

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
            {items.map((item) => {
              if (item.staticArticle) {
                return <HealthArticleCard key={item.slug} article={item.staticArticle} locale={locale} />;
              }

              return (
                <Link
                  key={item.slug}
                  href={`/articles/${item.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-[26px] border border-line bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-float"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-[linear-gradient(135deg,#071923_0%,#0b4a6d_55%,#0f9be0_100%)] p-5">
                    <div className="absolute -end-2 -top-4 h-32 w-auto opacity-90">
                      <Image
                        src="/brand/nabd-logo-light.png"
                        alt=""
                        width={1098}
                        height={381}
                        className="h-24 w-auto object-contain"
                      />
                    </div>
                    <span className="absolute bottom-4 start-4 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-[10px] font-bold text-navy-900 shadow-sm backdrop-blur">
                      <BookOpen className="h-3 w-3" />
                      {item.category}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-5 sm:p-6">
                    <h2 className="text-balance text-[17px] font-bold leading-7 text-navy-950 transition group-hover:text-blue-700">
                      {item.title}
                    </h2>
                    <p className="mt-2 line-clamp-3 text-[12px] leading-6 text-slate-500">{item.summary}</p>
                    <span className="mt-5 flex items-center justify-between gap-3 border-t border-line/80 pt-4 text-[10px] font-bold text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5" />
                        {formatHealthArticleDate(item.publishedAt, locale)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-navy-800">
                        {ar ? 'اقرأ المقال' : 'Read article'}
                        <Arrow className="h-3.5 w-3.5" />
                      </span>
                    </span>
                  </div>
                </Link>
              );
            })}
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
