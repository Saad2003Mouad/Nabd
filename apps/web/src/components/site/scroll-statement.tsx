'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@nabd/ui-web';

/**
 * Large editorial statement whose words ignite as the section travels
 * through the viewport. One rect read per frame, throttled with rAF.
 */
export function ScrollStatement({
  words,
  className,
}: {
  words: Array<{ text: string; accent?: boolean }>;
  className?: string;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [lit, setLit] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setLit(words.length);
      return;
    }

    let frame = 0;

    const measure = () => {
      frame = 0;
      const rect = node.getBoundingClientRect();
      const start = window.innerHeight * 0.92;
      const end = window.innerHeight * 0.28;
      const total = Math.max(1, rect.height + (start - end));
      const progress = Math.min(1, Math.max(0, (start - rect.top) / total));
      const next = Math.min(words.length, Math.floor(progress * (words.length + 2)));
      setLit((current) => (current === next ? current : next));
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [words.length]);

  return (
    <p
      ref={ref}
      className={cn(
        'display-xl mx-auto max-w-[19ch] text-balance text-[clamp(2.1rem,5.4vw,4.6rem)] leading-[1.14]',
        className,
      )}
    >
      {words.map((word, index) => (
        <span
          key={`${word.text}-${index}`}
          className={cn(
            'inline-block transition-[color,opacity,text-shadow] duration-500 ease-out',
            word.accent
              ? index < lit
                ? 'text-coral-500 drop-shadow-[0_10px_30px_rgba(255,107,107,0.25)]'
                : 'text-coral-500/15'
              : index < lit
                ? 'text-navy-900'
                : 'text-navy-900/12',
          )}
        >
          {word.text}
          {index < words.length - 1 ? '\u00A0' : ''}
        </span>
      ))}
    </p>
  );
}
