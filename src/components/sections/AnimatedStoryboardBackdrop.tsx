'use client';

import { cn } from '@/design';
import CursorSparkParticles from '@/components/animations/CursorSparkParticles';

const BRAND_BACKGROUND = '/images/premium-technoir-logo-bg.webp';

export default function AnimatedStoryboardBackdrop({ placement = 'section' }: { placement?: 'section' | 'storefront' }) {
  const isStorefront = placement === 'storefront';

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none inset-0 overflow-hidden bg-bg-primary [perspective:1000px]',
        isStorefront ? 'fixed z-0' : 'absolute -z-10'
      )}
    >
      <div
        style={{ backgroundImage: `url(${BRAND_BACKGROUND})` }}
        className={cn(
          'absolute -inset-[4%] bg-cover bg-[center_42%] bg-no-repeat opacity-[0.52] [filter:saturate(1.08)_contrast(1.04)]',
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
