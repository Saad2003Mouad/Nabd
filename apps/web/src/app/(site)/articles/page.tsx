import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays } from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';

export default async function HealthArticlesPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const articles = await prisma.healthArticle.findMany({
    where: { status: 'PUBLISHED', locale },
    orderBy: { publishedAt: 'desc' },
    take: 30,
    select: { slug: true, title: true, summary: true, category: true, publishedAt: true },
  });
  const Arrow = ar ? ArrowLeft : ArrowRight;

  return (
    <main className="min-h-[65vh] bg-[#f7f9fa] px-4 py-12 sm:px-6 lg:py-16">
      <div className="mx-auto max-w-6xl">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-red-100 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700"><BookOpen className="h-3.5 w-3.5" />{ar ? 'مكتبة نبض الصحية' : 'NABD health library'}</span>
          <h1 className="mt-5 text-3xl font-black tracking-tight text-navy-950 sm:text-5xl">{ar ? 'معلومة صحية أوضح، من مصادر موثوقة' : 'Clearer health information, grounded in sources'}</h1>
          <p className="mt-4 text-sm leading-7 text-slate-600 sm:text-base">{ar ? 'مقالات تثقيفية يراجعها فريق المنصة وتعرض مراجعها وتاريخ نشرها. لا تستبدل استشارة مقدم الرعاية.' : 'Educational articles reviewed by the platform team, with sources and publication dates. They do not replace advice from a care professional.'}</p>
        </div>

        {articles.length ? (
          <div className="mt-9 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {articles.map((article) => (
              <Link key={article.slug} href={`/articles/${article.slug}`} className="group flex min-h-56 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-red-200 hover:shadow-lg">
                <span className="w-fit rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-bold text-red-700">{article.category}</span>
                <h2 className="mt-4 text-lg font-extrabold leading-8 text-navy-950 group-hover:text-red-700">{article.title}</h2>
                <p className="mt-2 line-clamp-3 text-xs leading-6 text-slate-600">{article.summary}</p>
                <span className="mt-auto flex items-center justify-between pt-5 text-[10px] font-bold text-slate-400">
                  <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />{article.publishedAt?.toLocaleDateString(ar ? 'ar' : 'en', { dateStyle: 'medium' })}</span>
                  <span className="inline-flex items-center gap-1 text-navy-800">{ar ? 'اقرأ المقال' : 'Read article'}<Arrow className="h-3.5 w-3.5" /></span>
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-9 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-bold text-slate-700">{ar ? 'ستظهر المقالات هنا بعد مراجعتها ونشرها.' : 'Articles will appear here after review and publication.'}</p>
          </div>
        )}
      </div>
    </main>
  );
}
