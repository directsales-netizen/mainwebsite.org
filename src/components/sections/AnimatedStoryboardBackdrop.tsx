'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/design';
import CursorSparkParticles from '@/components/animations/CursorSparkParticles';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const BRAND_BACKGROUND = '/images/premium-technoir-logo-bg.webp';

/**
 * Scroll drift for the fixed wordmark. The image already overscans by 4% on
 * each side and is not additionally scaled, so the shift stays inside that
 * overscan and never exposes an edge. Transform only, one rAF per scroll burst.
 */
const BACKDROP_PARALLAX_MAX_PERCENT = 3.5;
const BACKDROP_PARALLAX_DISTANCE = 1500;

export default function AnimatedStoryboardBackdrop({ placement = 'section' }: { placement?: 'section' | 'storefront' }) {
  const reducedMotion = useReducedMotion();
  const wordmarkRef = useRef<HTMLDivElement>(null);
  const isStorefront = placement === 'storefront';

  useEffect(() => {
    const el = wordmarkRef.current;
    if (!el || reducedMotion) return;
    let raf = 0;
    const apply = () => {
      raf = 0;
      const progress = Math.min(1, Math.max(0, window.scrollY / BACKDROP_PARALLAX_DISTANCE));
      const shift = -BACKDROP_PARALLAX_MAX_PERCENT * progress;
      el.style.transform = `translate3d(0, ${shift.toFixed(3)}%, 0)`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      el.style.transform = '';
    };
  }, [reducedMotion]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none inset-0 overflow-hidden bg-bg-primary [perspective:1000px]',
        isStorefront ? 'fixed z-0' : 'absolute -z-10'
      )}
    >
      <div
        ref={wordmarkRef}
        style={{ backgroundImage: `url(${BRAND_BACKGROUND})` }}
        className={cn(
          'absolute -inset-[4%] bg-cover bg-[center_42%] bg-no-repeat opacity-[0.52] [filter:saturate(1.08)_contrast(1.04)]',
          !reducedMotion && 'will-change-transform',
          !isStorefront && '[mask-image:linear-gradient(to_bottom,transparent_0%,transparent_24%,black_60%)]'
        )}
      />

      <div className={cn('absolute inset-0', isStorefront ? 'bg-bg-primary/68' : 'bg-bg-primary/62')} />
      {isStorefront && <div className="absolute inset-x-0 top-0 h-[24%] bg-bg-primary/80" />}
      <div className="absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-b from-transparent via-bg-primary/95 to-bg-primary" />
      <div className="absolute inset-0 bg-secondary-primary/[0.08]" />
      {isStorefront && <CursorSparkParticles />}
    </div>
  );
}
