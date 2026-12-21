'use client';

import { cn } from '@/design';
import CursorSparkParticles from '@/components/animations/CursorSparkParticles';

const BRAND_BACKGROUND = '/images/premium-technoir-shield-bg.webp';

/**
 * Site-wide brand artwork behind the storefront.
 *
 * The artwork is deliberately STATIC: no scroll drift, no cursor follow, no
 * scale (an earlier scroll-parallax drift was removed in the website
 * consolidation). The only motion on this layer is the white cursor-attracted
 * glow particles drawn on top of it (CursorSparkParticles, storefront only).
 *
 * The artwork's built-in "Premium TechNoir" wordmark sits in its lower third;
 * the bottom gradient below keeps it covered so the title appears only in the
 * footer lockup (f4ab684, "Keep background wordmark in footer only").
 */
export default function AnimatedStoryboardBackdrop({ placement = 'section' }: { placement?: 'section' | 'storefront' }) {
  const isStorefront = placement === 'storefront';

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none inset-0 overflow-hidden bg-bg-primary',
        isStorefront ? 'fixed z-0' : 'absolute -z-10'
      )}
    >
      <div
        style={{ backgroundImage: `url(${BRAND_BACKGROUND})` }}
        className={cn(
          'absolute -inset-[4%] bg-cover bg-center bg-no-repeat opacity-[0.7] [filter:saturate(1.08)_contrast(1.04)]',
          'absolute -inset-[4%] bg-cover bg-[center_42%] bg-no-repeat opacity-[0.52] [filter:saturate(1.08)_contrast(1.04)]',
          !isStorefront && '[mask-image:linear-gradient(to_bottom,transparent_0%,transparent_24%,black_60%)]'
        )}
      />

      <div className={cn('absolute inset-0', isStorefront ? 'bg-bg-primary/68' : 'bg-bg-primary/62')} />
      {isStorefront && <div className="absolute inset-x-0 top-0 h-[24%] bg-gradient-to-b from-bg-primary/80 to-transparent" />}
      <div className="absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-b from-transparent via-bg-primary/95 to-bg-primary" />
      <div className="absolute inset-0 bg-secondary-primary/[0.08]" />
      {isStorefront && <CursorSparkParticles />}
    </div>
  );
}
