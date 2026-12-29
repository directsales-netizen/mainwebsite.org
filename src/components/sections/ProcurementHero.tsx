'use client';

import { useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { ChevronDown, ShieldCheck } from 'lucide-react';
import { buttonVariants, cn, flex, spacing } from '@/design';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useMousePosition } from '@/hooks/useMousePosition';
import { useMagnetic } from '@/hooks/useMagnetic';
import { useScrollParallax } from '@/hooks/useScrollParallax';
import { HeroReveal, HeroRevealItem } from '@/components/animations/HeroReveal';
import HoverTilt from '@/components/animations/HoverTilt';
import FloatingElement from '@/components/animations/FloatingElement';
import ProcurementSupplyVisual from './ProcurementSupplyVisual';

const HeroShaderBackground = dynamic(() => import('./HeroShaderBackground'), { ssr: false });
const HeroParticles = dynamic(() => import('./HeroParticles'), { ssr: false });

export default function ProcurementHero() {
  const prefersReducedMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const mouse = useMousePosition(sectionRef);
  const magneticCtaRef = useMagnetic<HTMLAnchorElement>();
  useScrollParallax(sectionRef, !prefersReducedMotion);

  return (
    <section ref={sectionRef} className="relative min-h-[calc(100svh-5rem)] overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-24 bg-gradient-to-b from-bg-primary/75 to-transparent"
      />
      <div
        data-parallax="0.3"
        className={cn('absolute inset-x-0 bottom-0 opacity-40', prefersReducedMotion ? 'top-0' : '-top-[32%] will-change-transform')}
      >
        <HeroShaderBackground reducedMotion={Boolean(prefersReducedMotion)} />
      </div>
      {/* Particles sit behind the shield. The canvas also masks the shield silhouette
          so sparks stay around the emblem and never paint across its face. */}
      {!prefersReducedMotion && <HeroParticles />}
      <div
        aria-hidden="true"
        data-parallax={prefersReducedMotion ? undefined : '0.04'}
        className={cn(
          'pointer-events-none absolute inset-x-0 overflow-hidden',
          prefersReducedMotion ? 'inset-y-0' : '-top-[10%] -bottom-[10%] will-change-transform',
        )}
      >
        <div
          className={cn(
            'absolute inset-0 [mask-image:linear-gradient(to_bottom,black_0%,black_58%,transparent_100%)]',
            !prefersReducedMotion && 'hero-shield-breathe',
          )}
        >
          <Image
            src="/images/hero-shield-logo.jpeg"
            alt=""
            fill
            sizes="100vw"
            className="hero-shield-depth object-cover object-[center_36%] opacity-[0.36] mix-blend-screen"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-bg-primary/60 via-bg-primary/20 to-transparent" />
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-bg-primary/45 via-bg-primary/20 to-transparent" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -bottom-16 h-64 bg-gradient-to-b from-transparent via-bg-primary/25 to-transparent"
      />
      {!prefersReducedMotion && (
        <div
          aria-hidden="true"
          className="hero-shield-cutout pointer-events-none absolute inset-0 opacity-35 transition-opacity duration-500"
          style={{
            background: `radial-gradient(520px circle at ${50 + mouse.x * 25}% ${50 + mouse.y * 25}%, rgba(47,231,242,0.07), transparent 62%)`,
          }}
        />
      )}
      {!prefersReducedMotion && (
        <div aria-hidden="true" className="hero-shield-cutout pointer-events-none absolute inset-0">
          <div data-parallax="0.15" className="pointer-events-none absolute inset-0 will-change-transform">
            <FloatingElement distance={16} duration={3} className="pointer-events-none absolute -left-10 top-1/4 h-40 w-40 rounded-full bg-accent-primary/[0.06] blur-3xl" />
            <FloatingElement distance={22} duration={2.4} delay={0.6} className="pointer-events-none absolute right-0 top-1/3 h-56 w-56 rounded-full bg-secondary-primary/[0.06] blur-3xl desktop:right-10" />
          </div>
        </div>
      )}

      <div data-parallax="-0.12" className={cn(spacing.containerPadding, 'relative mx-auto grid min-h-[calc(100svh-5rem)] max-w-[1440px] grid-cols-1 items-center gap-12 py-20 tablet:py-24 desktop:grid-cols-[1.1fr_0.9fr] desktop:py-24')}>
        <HeroReveal>
          <HeroRevealItem className={cn(flex.center, 'glass-depth w-fit gap-2 rounded-full border border-white/10 bg-bg-secondary/70 px-4 py-1.5 backdrop-blur-md')}>
            <ShieldCheck size={16} className="text-accent-primary" aria-hidden="true" />
            <span className="text-label-sm font-body font-medium uppercase tracking-[0.16em] text-accent-primary">Hialeah, Florida</span>
          </HeroRevealItem>
          <HeroRevealItem>
            <h1 className="mt-7 max-w-5xl text-[clamp(2.4rem,5.4vw,4.8rem)] font-heading font-bold leading-none text-neutral-white">
              Commercial &amp; Institutional Procurement
            </h1>
          </HeroRevealItem>
          <HeroRevealItem>
            <p className="mt-7 max-w-xl text-body-lg font-body leading-8 text-neutral-silver">
              Direct sourcing and bulk fulfillment for businesses, labs, clinics, facilities, schools, and public agencies.
            </p>
          </HeroRevealItem>
          <HeroRevealItem className="mt-10 flex flex-col gap-4 tablet:flex-row">
            <Link
              ref={magneticCtaRef}
              href="/quote"
              className={cn(buttonVariants.primary, 'inline-flex items-center justify-center rounded-full px-8 py-4 text-body-md will-change-transform')}
            >
              Request a Quote
            </Link>
            <Link href="/capabilities" className={cn(buttonVariants.ghost, 'inline-flex items-center justify-center rounded-full px-8 py-4 text-body-md')}>
              View capabilities
            </Link>
          </HeroRevealItem>
        </HeroReveal>

        <motion.div
          initial={prefersReducedMotion ? {} : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease: 'easeOut', delay: 0.1 }}
          className="w-full justify-self-center desktop:justify-self-end"
        >
          <HoverTilt maxTilt={6} className="mx-auto w-full max-w-[34rem] desktop:mr-0">
            <ProcurementSupplyVisual />
          </HoverTilt>
        </motion.div>
      </div>

      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 text-neutral-silver/60"
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          <ChevronDown size={22} />
        </motion.div>
      )}
    </section>
  );
}
