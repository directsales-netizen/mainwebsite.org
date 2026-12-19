'use client';

import { useRef } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { fadeVariants, scaleVariants, withReducedMotion, type FadeDirection } from '@/lib/motionPresets';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useRevealFallback } from '@/hooks/useRevealFallback';
import { useRef } from 'react';

interface FadeProps extends Omit<HTMLMotionProps<'div'>, 'variants' | 'initial' | 'animate' | 'whileInView'> {
  /** Covers FadeUp/FadeDown/FadeLeft/FadeRight/ScaleIn from MOTION_SYSTEM.md's Scroll System list via one component. */
  variant?: FadeDirection | 'scale';
  duration?: number;
  /** Re-trigger every time the element re-enters the viewport instead of once. */
  once?: boolean;
  /** IntersectionObserver threshold (0-1) for when the reveal fires. */
  amount?: number;
}

export default function Fade({
  variant = 'up',
  duration,
  once = true,
  amount = 0.2,
  children,
  className,
  style,
  ...props
}: FadeProps) {
  const reduced = useReducedMotion();
  const variants = variant === 'scale' ? scaleVariants(duration) : fadeVariants(variant, duration);
  const ref = useRef<HTMLDivElement>(null);
  const force = useRevealFallback(ref);
  // QA fix (D-06): users who ask for reduced motion get the content immediately, no hidden state.
  if (reduced) return <div className={className}>{children as React.ReactNode}</div>;

  return (
    <motion.div
      ref={ref}
      className={className}
      variants={withReducedMotion(variants, reduced)}
      initial="hidden"
      {...(force ? { animate: 'visible' } : { whileInView: 'visible' })}
      viewport={{ once, amount }}
      style={force ? { ...style, opacity: 1, transform: 'none' } : style}
      {...props}
    >
      {children}
    </motion.div>
  );
}
