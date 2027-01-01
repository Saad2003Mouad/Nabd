import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CalendarDays } from 'lucide-react';
import type { Locale } from '@/lib/i18n';
import { formatHealthArticleDate, type LocalizedHealthArticle } from '@/lib/health-articles';

export function HealthArticleCard({
  article,
  locale,
}: {
  article: LocalizedHealthArticle;
  locale: Locale;
}) {
  const ar = locale === 'ar';
  const Arrow = ar ? ArrowLeft : ArrowRight;
  const remoteImage = /^https?:\/\//i.test(article.image);

  return (
    <Link
      href={`/articles/${article.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-[26px] border border-line bg-white shadow-card transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-float"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-sand-100">
        {remoteImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={article.image}
            alt={article.imageAlt}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
          />
        ) : (
          <Image
            src={article.image}
            alt={article.imageAlt}
            fill
            sizes="(max-width: 767px) 100vw, (max-width: 1199px) 50vw, 33vw"
            className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
          />
        )}
        <span className="absolute start-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/92 px-3 py-1.5 text-[10px] font-bold text-navy-900 shadow-sm ring-1 ring-white/70 backdrop-blur">
          {article.category}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <h3 className="text-balance text-[17px] font-bold leading-7 text-navy-950 transition group-hover:text-blue-700">
          {article.title}
        </h3>
        <p className="mt-2 line-clamp-3 text-[12px] leading-6 text-slate-500">{article.summary}</p>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-line/80 pt-4 text-[10px] font-bold text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {formatHealthArticleDate(article.publishedAt, locale)}
          </span>
          <span className="inline-flex items-center gap-1 text-navy-800">
            {ar ? 'اقرأ المقال' : 'Read article'}
            <Arrow
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5"
              aria-hidden
            />
          </span>
        </div>
      </div>
    </Link>
  );
}
