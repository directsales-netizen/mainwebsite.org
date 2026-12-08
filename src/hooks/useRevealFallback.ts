'use client';

import { useEffect, useState, type RefObject } from 'react';

/**
 * QA fix (D-06): safety net for scroll/viewport reveals that start hidden (opacity 0).
 * If the reveal has not fired on its own (IntersectionObserver missing or never firing,
 * animation library failing, etc.), force the content visible once the element is in or
 * near the viewport. Re-checks on scroll/resize so content revealed by scrolling later is
 * also covered. Never hides anything.
 */
export function useRevealFallback(ref: RefObject<HTMLElement | null>, delayMs = 1500) {
  const [force, setForce] = useState(false);

  useEffect(() => {
    if (force) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      const el = ref.current;
      if (!el || timer) return;
      const r = el.getBoundingClientRect();
      const near = r.top < window.innerHeight * 1.25 && r.bottom > -window.innerHeight * 0.25;
      if (!near) return;
      timer = setTimeout(() => {
        const node = ref.current;
        if (!node) return;
        let op = 1;
        for (let a: HTMLElement | null = node; a && a !== document.documentElement; a = a.parentElement) {
          op *= parseFloat(getComputedStyle(a).opacity || '1');
        }
        if (op < 0.1) setForce(true);
      }, delayMs);
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [ref, delayMs, force]);

  return force;
}
