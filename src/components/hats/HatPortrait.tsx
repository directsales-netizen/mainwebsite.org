/**
 * Tasteful placeholder "photography" for the three hats — no product images
 * were provided, so this renders an abstract studio-style composition
 * (graphite backdrop, a soft directional highlight, a minimal cap silhouette)
 * instead of anything literal or stock-photo-ish. Pure CSS/SVG, no external
 * assets. Swap for real photography by replacing this component's usage in
 * HatProductCard.tsx / the shop/[slug] detail page with a plain <img>/next/image.
 */

const VARIANTS = {
  obsidian: {
    backdrop: 'radial-gradient(120% 120% at 50% 20%, #1c1c1c 0%, #0a0a0a 60%, #000000 100%)',
    crown: '#121212',
    brim: '#0c0c0c',
    accent: '#cfd6dc',
    highlight: 'rgba(207,214,220,0.14)',
  },
  chrome: {
    backdrop: 'radial-gradient(120% 120% at 50% 20%, #232323 0%, #121212 60%, #050505 100%)',
    crown: '#1a1a1a',
    brim: '#141414',
    accent: '#e4e9ed',
    highlight: 'rgba(56,232,232,0.16)',
  },
  nocturne: {
    backdrop: 'radial-gradient(120% 120% at 50% 20%, #15181c 0%, #0a0c10 60%, #000103 100%)',
    crown: '#141a22',
    brim: '#0e131a',
    accent: '#7f93a6',
    highlight: 'rgba(15,111,184,0.18)',
  },
} as const;

export type HatPortraitVariant = keyof typeof VARIANTS;

export default function HatPortrait({ variant, className }: { variant: HatPortraitVariant; className?: string }) {
  const v = VARIANTS[variant];

  return (
    <div
      role="img"
      aria-hidden="true"
      className={className}
      style={{ background: v.backdrop }}
    >
      <svg viewBox="0 0 400 320" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id={`spot-${variant}`} cx="50%" cy="28%" r="55%">
            <stop offset="0%" stopColor={v.highlight} />
            <stop offset="100%" stopColor="transparent" />
          </radialGradient>
          <linearGradient id={`crown-${variant}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={v.crown} stopOpacity="1" />
            <stop offset="100%" stopColor={v.brim} stopOpacity="1" />
          </linearGradient>
        </defs>

        <rect x="0" y="0" width="400" height="320" fill={`url(#spot-${variant})`} />

        {/* Minimal cap silhouette: crown + curved brim, no literal detail — a form, not a photo. */}
        <path
          d="M 130 190 Q 130 110 200 108 Q 270 110 270 190 L 270 198 L 130 198 Z"
          fill={`url(#crown-${variant})`}
        />
        <path
          d="M 118 198 Q 200 182 282 198 Q 282 212 270 212 L 130 212 Q 118 212 118 198 Z"
          fill={v.brim}
        />
        {/* A single thin accent line — the only "detail," reads as brand restraint rather than ornament. */}
        <line x1="150" y1="150" x2="250" y2="150" stroke={v.accent} strokeWidth="1.5" opacity="0.55" />
      </svg>
    </div>
  );
}
