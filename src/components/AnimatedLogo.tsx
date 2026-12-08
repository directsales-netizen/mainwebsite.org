/**
 * Animated brand mark: a triangle orbiting inside a hexagon (company logo from
 * the ixyflow/main repo / old Vercel live site, copied Dec 7, 2026).
 * Inlined as SVG so there is no extra request. The <style> block is scoped by
 * the `ptn-logo-` class prefix; the animations are pure CSS (no JS) and stop
 * under prefers-reduced-motion, leaving the static logo. Decorative: the parent
 * link supplies the accessible name, so this SVG is aria-hidden.
 */
const LOGO_CSS = `
.ptn-logo-spin-cw   { transform-origin: 100px 100px; transform-box: view-box; animation: ptn-logo-rot-cw 16s linear infinite; }
.ptn-logo-spin-ccw  { transform-origin: 100px 100px; transform-box: view-box; animation: ptn-logo-rot-ccw 12s linear infinite; }
.ptn-logo-orbit     { transform-origin: 100px 100px; transform-box: view-box; animation: ptn-logo-rot-cw 24s linear infinite; }
.ptn-logo-pulse     { transform-origin: 100px 100px; transform-box: view-box; animation: ptn-logo-pulse 2.6s ease-in-out infinite; }
.ptn-logo-glow      { transform-origin: 100px 100px; transform-box: view-box; animation: ptn-logo-glow-pulse 3.2s ease-in-out infinite; }
@keyframes ptn-logo-rot-cw  { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes ptn-logo-rot-ccw { from { transform: rotate(0deg); } to { transform: rotate(-360deg); } }
@keyframes ptn-logo-pulse { 0%, 100% { opacity: 0.85; transform: scale(1); } 50% { opacity: 1; transform: scale(1.12); } }
@keyframes ptn-logo-glow-pulse { 0%, 100% { opacity: 0.5; } 50% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .ptn-logo-spin-cw, .ptn-logo-spin-ccw, .ptn-logo-orbit, .ptn-logo-pulse, .ptn-logo-glow { animation: none !important; }
}`;

export default function AnimatedLogo({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 200"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={className ? `shrink-0 ${className}` : 'shrink-0'}
    >
      <style>{LOGO_CSS}</style>
      <defs>
        <linearGradient id="ptn-logo-face" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7FF5F5" />
          <stop offset="45%" stopColor="#38E8E8" />
          <stop offset="100%" stopColor="#0F6FB8" />
        </linearGradient>
        <linearGradient id="ptn-logo-face-dim" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38E8E8" />
          <stop offset="100%" stopColor="#0F6FB8" />
        </linearGradient>
        <radialGradient id="ptn-logo-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38E8E8" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#38E8E8" stopOpacity="0" />
        </radialGradient>
        <filter id="ptn-logo-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>

      <circle cx="100" cy="100" r="92" fill="url(#ptn-logo-glow)" className="ptn-logo-glow" />

      <g className="ptn-logo-orbit" opacity="0.35">
        <circle cx="100" cy="100" r="86" fill="none" stroke="#38E8E8" strokeWidth="0.6" strokeDasharray="1.5 10" />
      </g>

      <g className="ptn-logo-spin-cw">
        <polygon
          points="100,10 172,50 172,130 100,170 28,130 28,50"
          fill="none"
          stroke="url(#ptn-logo-face)"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      </g>

      <g className="ptn-logo-spin-ccw" opacity="0.55">
        <polygon
          points="100,32 148,58 148,122 100,148 52,122 52,58"
          fill="none"
          stroke="url(#ptn-logo-face-dim)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>

      <g className="ptn-logo-spin-cw" style={{ animationDuration: '20s' }} opacity="0.9">
        <path d="M 100 46 L 128 118 L 100 100 L 72 118 Z" fill="url(#ptn-logo-face)" filter="url(#ptn-logo-blur)" opacity="0.25" />
        <path d="M 100 46 L 128 118 L 100 100 L 72 118 Z" fill="none" stroke="url(#ptn-logo-face)" strokeWidth="2" strokeLinejoin="round" />
      </g>

      <circle cx="100" cy="100" r="8" fill="url(#ptn-logo-face)" className="ptn-logo-pulse" />
      <circle cx="100" cy="100" r="8" fill="none" stroke="#38E8E8" strokeWidth="0.75" opacity="0.5" className="ptn-logo-glow" />
    </svg>
  );
}
