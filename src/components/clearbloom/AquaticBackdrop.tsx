'use client';

import { useReducedMotion } from '@/hooks/useReducedMotion';

const BUBBLES = [
  { left: '8%', size: 8, dur: 11, delay: 0 },
  { left: '18%', size: 12, dur: 13, delay: 1.4 },
  { left: '29%', size: 7, dur: 10, delay: 0.6 },
  { left: '41%', size: 14, dur: 15, delay: 2.1 },
  { left: '54%', size: 9, dur: 12, delay: 0.3 },
  { left: '66%', size: 11, dur: 14, delay: 1.8 },
  { left: '77%', size: 8, dur: 9, delay: 2.6 },
  { left: '88%', size: 13, dur: 16, delay: 0.9 },
];

export default function AquaticBackdrop({ plants = true }: { plants?: boolean }) {
  const reduced = useReducedMotion();

  return (
    <div className="cb-water" aria-hidden="true">
      <div className="cb-wave cb-wave-a" />
      <div className="cb-wave cb-wave-b" />
      {!reduced &&
        BUBBLES.map((bubble) => (
          <span
            key={bubble.left}
            className="cb-bubble"
            style={{
              left: bubble.left,
              ['--size' as string]: `${bubble.size}px`,
              ['--dur' as string]: `${bubble.dur}s`,
              ['--delay' as string]: `${bubble.delay}s`,
            }}
          />
        ))}
      {plants && (
        <>
          <span className="cb-plant" style={{ left: '6%' }} />
          <span className="cb-plant" style={{ left: '86%', animationDelay: '1.2s' }} />
        </>
      )}
    </div>
  );
}
