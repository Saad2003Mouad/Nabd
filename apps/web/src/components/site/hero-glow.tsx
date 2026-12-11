'use client';

import { useEffect, useRef } from 'react';

/** A soft light that follows the pointer across the hero. */
export function HeroGlow() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    const host = node?.parentElement;
    if (!node || !host) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(pointer: fine)').matches) return;

    let frame = 0;

    function onMove(event: PointerEvent) {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const rect = host!.getBoundingClientRect();
        node!.style.setProperty('--mx', `${event.clientX - rect.left}px`);
        node!.style.setProperty('--my', `${event.clientY - rect.top}px`);
      });
    }

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return <div ref={ref} className="hero-cursor-glow pointer-events-none absolute inset-0" aria-hidden />;
}
