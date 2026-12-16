import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, ExternalLink } from 'lucide-react';
import { notFound } from 'next/navigation';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';

type SourceReference = { title: string; url: string };

async function getArticle(slug: string, locale: 'ar' | 'en') {
  return prisma.healthArticle.findFirst({ where: { slug, locale, status: 'PUBLISHED' }, include: { author: { select: { name: true } } } });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const article = await getArticle(slug, locale);
  return article ? { title: `${article.title} | NABD`, description: article.summary } : {};
}

export default async function HealthArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, locale] = await Promise.all([params, getLocale()]);
  const ar = locale === 'ar';
  const article = await getArticle(slug, locale);
  if (!article) notFound();
  const sources = Array.isArray(article.sourceReferences) ? article.sourceReferences as SourceReference[] : [];
  const paragraphs = article.body.split(/\n{2,}/).map((value) => value.trim()).filter(Boolean);
  const Arrow = ar ? ArrowRight : ArrowLeft;

  return (
    <main className="bg-[#f7f9fa] px-4 py-10 sm:px-6 lg:py-14">
      <article className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-9 lg:p-12">
        <Link href="/articles" className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 transition hover:text-red-700"><Arrow className="h-4 w-4" />{ar ? 'مكتبة نبض الصحية' : 'NABD health library'}</Link>
        <div className="mt-7 flex flex-wrap items-center gap-2 text-[10px] font-bold">
          <span className="rounded-full bg-red-50 px-3 py-1 text-red-700">{article.category}</span>
          <span className="inline-flex items-center gap-1 text-slate-400"><CalendarDays className="h-3.5 w-3.5" />{article.publishedAt?.toLocaleDateString(ar ? 'ar' : 'en', { dateStyle: 'long' })}</span>
          <span className="text-slate-400">{ar ? `بقلم ${article.author.name}` : `By ${article.author.name}`}</span>
        </div>
        <h1 className="mt-5 text-3xl font-black leading-tight tracking-tight text-navy-950 sm:text-5xl">{article.title}</h1>
        <p className="mt-5 border-s-4 border-red-500 ps-4 text-base font-semibold leading-8 text-slate-700">{article.summary}</p>
        <div className="prose-nabd mt-8 space-y-5 text-sm leading-8 text-slate-700 sm:text-base">
          {paragraphs.map((paragraph, index) => <p key={index} className="whitespace-pre-wrap">{paragraph}</p>)}
        </div>
        <section className="mt-10 rounded-2xl border border-slate-200 bg-slate-50 p-5">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-navy-950"><BookOpen className="h-4 w-4 text-red-600" />{ar ? 'المراجع' : 'References'}</h2>
          {sources.length ? <ul className="mt-3 space-y-2">{sources.map((source, index) => <li key={`${source.url}-${index}`}><a href={source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold leading-6 text-blue-800 underline underline-offset-2">{source.title}<ExternalLink className="h-3 w-3 shrink-0" /></a></li>)}</ul> : <p className="mt-2 text-xs text-slate-500">{ar ? 'لم تُرفق مراجع لهذا المقال.' : 'No references were attached to this article.'}</p>}
        </section>
        <p className="mt-7 rounded-xl bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-900">{ar ? 'هذا المحتوى للتثقيف الصحي العام ولا يشخّص حالة فردية ولا يستبدل استشارة الطبيب. راجع مقدم الرعاية بشأن حالتك.' : 'This content is for general education. It does not diagnose an individual condition or replace a clinician’s advice.'}</p>
      </article>
    </main>
  );
}
