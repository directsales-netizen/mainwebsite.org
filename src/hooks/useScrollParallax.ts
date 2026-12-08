'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Scroll parallax for a section (PXL-20261208-001). Every descendant carrying
 * `data-parallax="<speed>"` is shifted with `translate3d(0, scrolled * speed, 0)`:
 * positive speed lags behind the scroll (background feel), negative runs ahead (foreground feel).
 *
 * - transform only (no layout), so no CLS; listeners are passive; one rAF per scroll burst;
 * - `scrolled` = how far the section's top has passed the viewport top, clamped to the section height;
 * - pass `enabled=false` (prefers-reduced-motion) and nothing is attached and no transform is set.
 * Existing GSAP useParallax (src/hooks/useParallax.ts) was reviewed but is yPercent-scrubbed and
 * far too subtle for the hero (max 20% x speed of the element height); this hook is separate on purpose.
 */
export function useScrollParallax(rootRef: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !enabled) return;
    const layers = Array.from(root.querySelectorAll<HTMLElement>('[data-parallax]')).map((el) => ({
      el,
      speed: parseFloat(el.dataset.parallax ?? '0') || 0,
    }));
    if (!layers.length) return;

    let raf = 0;
    let last = Number.NaN;
    const apply = () => {
      raf = 0;
      const rect = root.getBoundingClientRect();
      const scrolled = Math.min(Math.max(-rect.top, 0), rect.height);
      if (scrolled === last) return;
      last = scrolled;
      for (const { el, speed } of layers) {
        el.style.transform = `translate3d(0, ${(scrolled * speed).toFixed(2)}px, 0)`;
      }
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
      for (const { el } of layers) el.style.transform = '';
    };
  }, [rootRef, enabled]);
}
