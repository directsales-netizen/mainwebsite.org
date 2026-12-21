/**
 * Shield exclusion zone for the hero (Daniela, Dec 21, 2026: "the shield should not be
 * covered by the glowing motion activated particles, they should surround it").
 *
 * The shield mark is public/images/hero-shield-logo.jpeg (2094x1338), drawn by Hero.tsx with
 * next/image fill + object-cover object-[center_36%] inside a layer that extends 10% above and
 * below the hero section (-top-[10%] -bottom-[10%]). This maps an ellipse fitted around the
 * shield emblem (including the swoosh) from image pixels into hero/canvas CSS pixels, so the
 * zone tracks the rendered shield on every viewport size.
 *
 * Image-space ellipse (measured from the JPEG): centre (1010, 500), radii (700, 680).
 * It encloses the shield outline: left swoosh tip ~x=425, right rim ~x=1595, bottom tip ~y=1075,
 * top corners run off the top edge of the image.
 */

export const SHIELD_IMAGE_W = 2094;
export const SHIELD_IMAGE_H = 1338;
export const SHIELD_ELLIPSE_IMG = {
  cx: 1010,
  cy: 500,
  rx: 700,
  ry: 680,
} as const;
/** Hero.tsx shield layer: -top-[10%] -bottom-[10%] (motion allowed). */
export const SHIELD_LAYER_EXTEND = 0.1;
/** object-[center_36%]: 36% of the vertical overflow is cropped from the top. */
export const SHIELD_OBJECT_POS_Y = 0.36;
/** Shield layer data-parallax='0.04': moves down by scrolled * 0.04. */
export const SHIELD_PARALLAX = 0.04;

export interface ShieldZone {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/**
 * @param width  hero section width (CSS px)
 * @param height hero section height (CSS px)
 * @param scrolled how far the hero has scrolled past the top (CSS px), for the shield's 0.04 parallax
 */
export function computeShieldZone(
  width: number,
  height: number,
  scrolled = 0,
): ShieldZone {
  const boxH = height * (1 + 2 * SHIELD_LAYER_EXTEND);
  const scale = Math.max(width / SHIELD_IMAGE_W, boxH / SHIELD_IMAGE_H);
  const renderedW = SHIELD_IMAGE_W * scale;
  const renderedH = SHIELD_IMAGE_H * scale;
  const offsetX = (width - renderedW) * 0.5;
  const offsetY =
    -SHIELD_LAYER_EXTEND * height + (boxH - renderedH) * SHIELD_OBJECT_POS_Y;
  // Breathe animation: scale up to 1.012 about the layer centre and rise up to 5px. Pad for it.
  const breathe = 1.012;
  return {
    cx: offsetX + SHIELD_ELLIPSE_IMG.cx * scale,
    cy:
      offsetY +
      SHIELD_ELLIPSE_IMG.cy * scale +
      Math.max(0, scrolled) * SHIELD_PARALLAX -
      5,
    rx: SHIELD_ELLIPSE_IMG.rx * scale * breathe + 6,
    ry: SHIELD_ELLIPSE_IMG.ry * scale * breathe + 6,
  };
}

/** Normalised elliptical distance: < 1 inside the zone, 1 on its edge. */
export function shieldDistance(z: ShieldZone, x: number, y: number): number {
  const nx = (x - z.cx) / z.rx;
  const ny = (y - z.cy) / z.ry;
  return Math.sqrt(nx * nx + ny * ny);
}
