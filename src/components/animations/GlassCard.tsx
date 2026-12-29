'use client';

import { motion, type HTMLMotionProps } from 'framer-motion';
import { cn } from '@/design';
import { easeOut } from '@/lib/easing';

interface GlassCardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  /** Aqua glow border + shadow + shimmer sweep on hover. Default on. */
  glow?: boolean;
  children?: React.ReactNode;
}

/** Glassmorphism card: translucent + backdrop-blur, hover lift, glow border, shimmer sweep. */
export default function GlassCard({ className, glow = true, children, ...props }: GlassCardProps) {
  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.3, ease: easeOut }}
      className={cn(
        'glass-depth group relative overflow-hidden rounded-xl border border-white/10 bg-bg-secondary/70 backdrop-blur-xl transition-shadow duration-300',
        glow && 'hover:border-accent-primary/25 hover:shadow-[0_26px_52px_rgba(0,0,0,0.58),0_4px_12px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.11)]',
        className
      )}
      {...props}
    >
      {glow && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/10 to-transparent transition-transform duration-700 group-hover:translate-x-full"
        />
      )}
      {children}
    </motion.div>
  );
}
