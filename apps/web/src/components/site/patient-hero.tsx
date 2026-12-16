import Image from 'next/image';
import { FileHeart } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

/**
 * Hero visual: the approved NABD patient artwork, used exactly as supplied.
 * A soft white halo keeps the artwork's whites clean while the surrounding
 * hero gradient blends away the image edges — no cards or grid behind it.
 */
export function PatientHero({ locale }: { locale: Locale }) {
  const ar = locale === 'ar';

  return (
    <div className="relative mx-auto w-full max-w-[560px] select-none">
      {/* organic white halo, no box */}
      <div
        className="pointer-events-none absolute inset-[2%] rounded-full bg-[radial-gradient(closest-side,#ffffff_0%,#ffffff_58%,rgba(255,255,255,0.72)_76%,transparent_100%)] blur-2xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-x-[8%] top-[6%] h-[70%] rounded-full bg-[radial-gradient(closest-side,rgba(53,183,244,0.16),transparent_72%)] blur-2xl"
        aria-hidden
      />
      <div className="pointer-events-none absolute bottom-[12%] end-0 h-40 w-40 rounded-full bg-red-300/15 blur-[60px]" aria-hidden />

      <div className="relative z-10">
        <Image
          src="/images/hero/patient-app.webp"
          alt={
            ar
              ? 'مريض يستخدم تطبيق نبض للوصول إلى الأطباء والمواعيد وخدماته الصحية'
              : 'A patient using the NABD app to reach doctors, appointments, and health services'
          }
          width={1240}
          height={1240}
          priority
          sizes="(max-width: 1023px) 88vw, 540px"
          className="h-auto w-full object-contain mix-blend-multiply"
          style={{
            maskImage:
              'linear-gradient(to bottom, transparent 0%, #000 3%, #000 80%, transparent 98%), linear-gradient(to right, transparent 0%, #000 6%, #000 94%, transparent 100%)',
            maskComposite: 'intersect',
            WebkitMaskComposite: 'source-in',
          }}
        />
      </div>

      <div className="relative z-10 -mt-1 flex items-center justify-center gap-1.5 text-[9px] font-semibold text-slate-400">
        <FileHeart className="h-3 w-3" />
        {ar ? 'معاينة توضيحية من تجربة نبض' : 'An illustrative preview of the NABD experience'}
      </div>
    </div>
  );
}
