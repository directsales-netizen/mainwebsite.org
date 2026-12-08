'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/design';
import CursorSparkParticles from '@/components/animations/CursorSparkParticles';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const BRAND_BACKGROUND = '/images/premium-technoir-logo-bg.webp';

// Scroll parallax (PXL-20261208-001): the fixed backdrop drifts over the first
// 1500px of scroll. Main keeps the wordmark still (no cursor follow, no 1.06
// scale), so the only overscan is the 4% inset — a 5% shift would uncover the
// top edge. 3.5% stays inside that overscan. Transform only, so no CLS.
// Off entirely under reduced motion.
const BACKDROP_DRIFT = 3.5; // percent of the backdrop height, upward
const BACKDROP_DRIFT_DISTANCE = 1500; // px of page scroll over which the drift completes

export default function AnimatedStoryboardBackdrop({ placement = 'section' }: { placement?: 'section' | 'storefront' }) {
  const reducedMotion = useReducedMotion();
  const driftRef = useRef<HTMLDivElement>(null);
  const isStorefront = placement === 'storefront';

  useEffect(() => {
    const layer = driftRef.current;
    if (!layer || reducedMotion) return;

    let raf = 0;
    let last = Number.NaN;
    const apply = () => {
      raf = 0;
      const scrolled = Math.min(Math.max(window.scrollY, 0), BACKDROP_DRIFT_DISTANCE);
      if (scrolled === last) return;
      last = scrolled;
      const shift = (-BACKDROP_DRIFT * scrolled) / BACKDROP_DRIFT_DISTANCE;
      layer.style.transform = `translate3d(0, ${shift.toFixed(3)}%, 0)`;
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
      layer.style.transform = '';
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
      <div ref={driftRef} className="absolute inset-0 will-change-transform">
        <div
          style={{ backgroundImage: `url(${BRAND_BACKGROUND})` }}
          className={cn(
            'absolute -inset-[4%] bg-cover bg-[center_42%] bg-no-repeat opacity-[0.52] [filter:saturate(1.08)_contrast(1.04)]',
            !isStorefront && '[mask-image:linear-gradient(to_bottom,transparent_0%,transparent_24%,black_60%)]'
          )}
        />
      </div>

      <div className={cn('absolute inset-0', isStorefront ? 'bg-bg-primary/68' : 'bg-bg-primary/62')} />
      {isStorefront && <div className="absolute inset-x-0 top-0 h-[24%] bg-bg-primary/80" />}
      <div className="absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-b from-transparent via-bg-primary/95 to-bg-primary" />
      <div className="absolute inset-0 bg-secondary-primary/[0.08]" />
      {isStorefront && <CursorSparkParticles />}
    </div>
  );
}
