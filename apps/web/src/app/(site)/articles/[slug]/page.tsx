import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { notFound } from 'next/navigation';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';
import {
  dbHealthArticleToLocalized,
  formatHealthArticleDate,
  getStaticHealthArticle,
  parseHealthArticleBody,
} from '@/lib/health-articles';
import { JsonLd } from '@/components/seo/json-ld';

type SourceReference = { title: string; url: string };

type ArticleView = {
  slug: string;
  title: string;
  summary: string;
  category: string;
  publishedAt: string | Date | null;
  updatedAt: string | Date | null;
  authorName: string | null;
  image: string | null;
  imageAlt: string | null;
  intro: string | null;
  readMinutes: number | null;
  sections: Array<{ heading: string; paragraphs: string[] }>;
  paragraphs: string[];
  keyPoints: string[];
  seekCare: string[];
  sources: SourceReference[];
  isStatic: boolean;
};

async function getArticle(slug: string, locale: 'ar' | 'en'): Promise<ArticleView | null> {
  // Admin-managed articles in the database take precedence over the bundled
  // editorial seed so edits made in the admin panel are reflected immediately.
  const article = await prisma.healthArticle
    .findFirst({
      where: { slug, locale, status: 'PUBLISHED' },
      include: { author: { select: { name: true } } },
    })
    .catch(() => null);

  if (article) {
    const localized = dbHealthArticleToLocalized(article);
    const parsed = parseHealthArticleBody(article.body);
    const image = article.coverImageUrl || null;
    return {
      slug: article.slug,
      title: article.title,
      summary: article.summary,
      category: article.category,
      publishedAt: article.publishedAt,
      updatedAt: article.updatedAt,
      authorName: article.author.name,
      image,
      imageAlt: image ? localized.imageAlt : null,
      intro: parsed.paragraphs.length > 0 && parsed.sections.length > 0 ? parsed.paragraphs.join('\n\n') : null,
      readMinutes: localized.readMinutes,
      sections: parsed.sections,
      paragraphs: parsed.sections.length > 0 ? [] : parsed.paragraphs,
      keyPoints: localized.keyPoints,
      seekCare: localized.seekCare,
      sources: localized.sources,
      isStatic: false,
    };
  }

  const staticArticle = getStaticHealthArticle(slug, locale);
  if (staticArticle) {
    return {
      slug: staticArticle.slug,
      title: staticArticle.title,
      summary: staticArticle.summary,
      category: staticArticle.category,
      publishedAt: staticArticle.publishedAt,
      updatedAt: staticArticle.publishedAt,
      authorName: null,
      image: staticArticle.image,
      imageAlt: staticArticle.imageAlt,
      intro: staticArticle.intro,
      readMinutes: staticArticle.readMinutes,
      sections: staticArticle.sections,
      paragraphs: [],
      keyPoints: staticArticle.keyPoints,
      seekCare: staticArticle.seekCare,
      sources: staticArticle.sources,
      isStatic: true,
    };
  }

  return null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const article = await getArticle(slug, locale);
  if (!article) return { title: locale === 'ar' ? 'مقال غير موجود' : 'Article not found' };

  return pageMetadata({
    title: article.title,
    description: article.summary,
    path: `/articles/${article.slug}`,
    type: 'article',
    ...(article.image
      ? {
          image: article.image,
          imageWidth: 1400,
          imageHeight: 900,
          imageAlt: article.imageAlt ?? article.title,
        }
      : {}),
  });
}

export default async function HealthArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const ar = locale === 'ar';
  const article = await getArticle(slug, locale);
  if (!article) notFound();

  const Back = ar ? ArrowRight : ArrowLeft;
  const publishedIso = article.publishedAt ? new Date(article.publishedAt).toISOString() : undefined;
  const updatedIso = article.updatedAt ? new Date(article.updatedAt).toISOString() : undefined;

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'MedicalWebPage',
    '@id': `${SITE_URL}/articles/${article.slug}#article`,
    url: `${SITE_URL}/articles/${article.slug}`,
    headline: article.title,
    description: article.summary,
    inLanguage: ar ? 'ar' : 'en',
    datePublished: publishedIso,
    dateModified: updatedIso,
    ...(article.image
      ? { image: [article.image.startsWith('http') ? article.image : `${SITE_URL}${article.image}`] }
      : {}),
    author: article.isStatic
      ? { '@type': 'Organization', name: ar ? 'نبض | NABD' : 'NABD', url: SITE_URL }
      : { '@type': 'Person', name: article.authorName ?? 'NABD' },
    publisher: { '@id': `${SITE_URL}/#organization` },
    about: { '@type': 'MedicalCondition', name: article.category },
    isPartOf: { '@id': `${SITE_URL}/#website` },
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: ar ? 'الرئيسية' : 'Home', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: ar ? 'المقالات الصحية' : 'Health articles', item: `${SITE_URL}/articles` },
      { '@type': 'ListItem', position: 3, name: article.title, item: `${SITE_URL}/articles/${article.slug}` },
    ],
  };

  return (
    <>
      <main className="relative isolate overflow-hidden py-10 sm:py-14">
        <div className="pointer-events-none absolute -start-24 top-0 h-72 w-72 rounded-full bg-blue-200/25 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -end-24 top-56 h-72 w-72 rounded-full bg-red-200/15 blur-3xl" aria-hidden />

        <div className="relative mx-auto max-w-[960px] px-5 sm:px-6">
          <Link
            href="/articles"
            className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-500 transition hover:text-navy-900"
          >
            <Back className="h-4 w-4" />
            {ar ? 'مكتبة نبض الصحية' : 'NABD health library'}
          </Link>

          <article className="mt-5 overflow-hidden rounded-[28px] border border-line bg-white shadow-card">
            {article.image ? (
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-sand-100">
                {/^https?:\/\//i.test(article.image) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={article.image}
                    alt={article.imageAlt ?? article.title}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <Image
                    src={article.image}
                    alt={article.imageAlt ?? article.title}
                    fill
                    priority
                    sizes="(max-width: 960px) 100vw, 912px"
                    className="object-cover"
                  />
                )}
                <span className="absolute bottom-3 end-3 rounded-full bg-navy-950/70 px-2.5 py-1 text-[9px] font-bold text-white backdrop-blur">
                  {ar ? 'صورة توضيحية' : 'Illustrative image'}
                </span>
              </div>
            ) : null}

            <header className="border-b border-line/80 bg-gradient-to-b from-sand-50/80 to-white px-5 py-7 sm:px-9 sm:py-9">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[9.5px] font-bold">
                <span className="rounded-full bg-blue-50 px-3 py-1 text-blue-700 ring-1 ring-blue-100">
                  {article.category}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {formatHealthArticleDate(article.publishedAt, locale)}
                </span>
                {article.readMinutes ? (
                  <span className="text-slate-400">
                    {ar ? `${article.readMinutes} دقائق قراءة` : `${article.readMinutes} min read`}
                  </span>
                ) : null}
                {article.authorName ? (
                  <span className="text-slate-400">
                    {ar ? `بقلم ${article.authorName}` : `By ${article.authorName}`}
                  </span>
                ) : null}
              </div>

              <h1 className="display-xl title-gradient mt-5 text-balance text-3xl leading-tight sm:text-[2.55rem]">
                {article.title}
              </h1>
              <p className="mt-4 border-s-[3px] border-blue-500 ps-4 text-sm font-semibold leading-8 text-slate-600">
                {article.summary}
              </p>
              <p className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-emerald-200/70 bg-emerald-50/60 px-3 py-1.5 text-[9px] font-bold text-emerald-700">
                <ShieldCheck className="h-3 w-3" />
                {article.isStatic
                  ? ar
                    ? 'محتوى تثقيفي عام بمصادر — لا يشخّص حالة فردية'
                    : 'Educational content with sources — not an individual diagnosis'
                  : ar
                    ? 'محتوى تثقيفي مراجع — لا يشخّص حالة فردية'
                    : 'Reviewed educational content — not an individual diagnosis'}
              </p>
            </header>

            <div className="px-5 py-7 sm:px-9 sm:py-9">
              {article.intro ? (
                <p className="rounded-[20px] border border-blue-100 bg-blue-50/50 px-5 py-4 text-sm leading-8 text-navy-900 sm:text-[15px]">
                  {article.intro}
                </p>
              ) : null}

              {article.sections.map((section, sectionIndex) => (
                <section key={`${section.heading}-${sectionIndex}`} className="mt-8 first:mt-0">
                  {section.heading ? (
                    <h2 className="text-lg font-extrabold text-navy-950 sm:text-xl">{section.heading}</h2>
                  ) : null}
                  {section.paragraphs.map((paragraph, paragraphIndex) => (
                    <p key={paragraphIndex} className="mt-3 text-sm leading-8 text-slate-700 sm:text-[15px]">
                      {paragraph}
                    </p>
                  ))}
                </section>
              ))}

              {article.paragraphs.length ? (
                <div className="mt-8 space-y-5 first:mt-0">
                  {article.paragraphs.map((paragraph, index) => (
                    <p key={index} className="whitespace-pre-wrap text-sm leading-8 text-slate-700 sm:text-[15px]">
                      {paragraph}
                    </p>
                  ))}
                </div>
              ) : null}

              {article.keyPoints.length ? (
                <section className="mt-9 rounded-[20px] border border-blue-100 bg-blue-50/60 p-5">
                  <h2 className="flex items-center gap-2 text-sm font-extrabold text-navy-950">
                    <CheckCircle2 className="h-4 w-4 text-blue-600" />
                    {ar ? 'أهم النقاط' : 'Key points'}
                  </h2>
                  <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {article.keyPoints.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-[12px] leading-6 text-slate-700">
                        <CheckCircle2 className="mt-1 h-3.5 w-3.5 shrink-0 text-blue-600" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {article.seekCare.length ? (
                <section className="mt-4 rounded-[20px] border border-red-200/70 bg-red-50/60 p-5">
                  <h2 className="flex items-center gap-2 text-sm font-extrabold text-navy-950">
                    <ShieldAlert className="h-4 w-4 text-red-600" />
                    {ar ? 'اطلب رعاية عاجلة إذا لاحظت' : 'Seek urgent care if you notice'}
                  </h2>
                  <ul className="mt-3 space-y-2">
                    {article.seekCare.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-[12px] leading-6 text-red-950/80">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" aria-hidden />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <section className="mt-9 rounded-[20px] border border-line bg-sand-50/60 p-5">
                <h2 className="flex items-center gap-2 text-sm font-extrabold text-navy-950">
                  <BookOpen className="h-4 w-4 text-blue-600" />
                  {ar ? 'المراجع' : 'References'}
                </h2>
                {article.sources.length ? (
                  <ul className="mt-3 space-y-2">
                    {article.sources.map((source, index) => (
                      <li key={`${source.url}-${index}`}>
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold leading-6 text-blue-800 underline decoration-blue-300 underline-offset-2 hover:text-blue-900"
                        >
                          {source.title}
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-slate-500">
                    {ar ? 'لم تُرفق مراجع لهذا المقال.' : 'No references were attached to this article.'}
                  </p>
                )}
              </section>

              <p className="mt-6 rounded-xl border border-amber-200/70 bg-amber-50/70 px-4 py-3 text-[11px] leading-6 text-amber-900">
                {ar
                  ? 'هذا المحتوى للتثقيف الصحي العام ولا يشخّص حالة فردية ولا يستبدل استشارة الطبيب. راجع مقدم الرعاية بشأن حالتك، وفي الطوارئ اتصل بخدمات الطوارئ المحلية.'
                  : 'This content is for general education. It does not diagnose an individual condition or replace a clinician’s advice. Consult your care professional about your situation, and contact local emergency services in an emergency.'}
              </p>
            </div>
          </article>
        </div>
      </main>
      <JsonLd data={[articleSchema, breadcrumbSchema]} />
    </>
  );
}
