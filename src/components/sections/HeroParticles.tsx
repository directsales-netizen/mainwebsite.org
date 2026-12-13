'use client';

import { useEffect, useRef } from 'react';

/**
 * White glowing sparks for the hero. Purely additive layer between the shader
 * background and the content: it never touches the shader, scrim, glow or orbs.
 *
 * Derived from the cursor-following particles in main-repo 2d1a4c7
 * (src/components/sections/HeroParticles.tsx, "Add cursor-following light particles to hero"),
 * reworked for PXL-20261208-001, made motion-activated, and (website consolidation) switched
 * from repel back to attraction so the white glow pulls toward the cursor:
 *  - one colour constant (SPARK_COLOR, white) feeds every draw (glow sprite + cursor halo);
 *  - brightness is SPARK_OPACITY (0.78) so the field stays the dimmed white look;
 *  - the glow is a PRE-RENDERED radial-gradient sprite drawn with drawImage (no per-particle
 *    shadowBlur), additive blending ('lighter') so sparks read bright on the dark hero;
 *  - core radius ~1.9–3.6px, cap 150, sizes are devicePixelRatio-aware;
 *  - nearby sparks are pulled toward the pointer (radial pull + a light tangential swirl):
 *    gently while the pointer rests over the hero, harder the faster it moves. A small core
 *    around the cursor fades the pull so sparks gather around it instead of piling onto it.
 *    When the pointer leaves, the extra velocity eases back into the drift;
 *  - the same pull runs for mouse, pen, and a dragging finger. Listeners are passive
 *    and never call preventDefault, so a touch drag still scrolls the page;
 *  - time-based motion (dt-normalised, capped) so speed does not depend on the display refresh rate;
 *  - scroll parallax by depth, drawn with wrap-around so the layer never shows gaps;
 *  - one rAF loop, paused while the hero is off-screen or the tab is hidden.
 *
 * Decorative only: aria-hidden, pointer-events-none, and the parent does not mount it at all
 * when the user prefers reduced motion.
 */

interface Particle {
  x: number;
  y: number;
  /** Gentle drift, never rewritten by the pointer. */
  driftVx: number;
  driftVy: number;
  /** Extra velocity from the cursor pull. Eases back to 0. */
  kickX: number;
  kickY: number;
  r: number;
  depth: number; // 0.3 (far) .. 1 (near)
  alpha: number;
  phase: number;
}

// Spark colour (RGB channels): the ONE place a spark colour is defined. White.
// Every spark draw (particle glow sprite, cursor halo) is built from this constant.
export const SPARK_COLOR = '255, 255, 255';
// Spark brightness (opacity multiplier) for the glow sprite AND the cursor halo: 1 = original brightness.
// Set to 0.78 on Dec 8, 2026 after Daniela asked to "dim the white a little" (~20% dimmer). Colour stays white.
export const SPARK_OPACITY = 0.78;
/** Distance (px) within which the pointer pulls sparks toward it. Force is zero at the edge. */
export const ATTRACT_RADIUS = 280;
/** Tangential swirl as a fraction of the inward pull. Kept low so the motion reads as a pull, not an orbit. */
export const SWIRL_STRENGTH = 0.35;
/** Pull applied while the pointer rests over the hero, as a fraction of a full-speed shove. */
const IDLE_PULL = 0.18;
/** px around the pointer where the pull fades out, so sparks gather around the cursor rather than onto it. */
const CORE_RADIUS = 36;
/**
 * How fast pull velocity eases back toward the drift, per 60fps frame (0–1).
 * Applied as `1 - (1 - RETURN_EASING) ^ dt` so it stays smooth at any refresh rate.
 * Low enough that sparks coast back instead of snapping.
 */
export const RETURN_EASING = 0.09;

const MAX_PARTICLES = 150; // hard cap
const AREA_PER_PARTICLE = 9000; // px² per particle, keeps density even
// Kick (px) added at falloff 1 when the pointer travels TRAVEL_FOR_FULL px since the last frame.
// Tied to distance travelled, not to "was the pointer down", so a still pointer adds nothing
// and a fast swipe — a lot of travel in one frame — shoves harder than a slow drift.
const PULL_GAIN = 14;
const TRAVEL_FOR_FULL = 56;
const SHOVE_CAP = 2.2;
const TRAVEL_DEADZONE = 1.25; // px since last frame; below this the pointer counts as still
const KICK_MAX = 8; // px per frame, so a swipe shoves sparks into a swirl instead of across the hero
const SEPARATION = 18; // px; soft push so a swirl cannot pack sparks into one blob
const GLOW_RADIUS_FACTOR = 7; // glow radius = particle radius * factor
const SCROLL_PARALLAX = 0.35; // extra upward drift (px per scrolled px) at depth 1

/** Builds a white radial-gradient glow once; drawn many times with drawImage. */
function makeSprite(cssSize: number, dpr: number, stops: Array<[number, number]>): HTMLCanvasElement {
  const px = Math.max(2, Math.round(cssSize * dpr));
  const c = document.createElement('canvas');
  c.width = px;
  c.height = px;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
    // Both pre-rendered sprites (spark glow, cursor halo) go through here, so SPARK_OPACITY scales every glow stop.
    for (const [at, a] of stops) grad.addColorStop(at, `rgba(${SPARK_COLOR}, ${(a * SPARK_OPACITY).toFixed(4)})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, px, px);
  }
  return c;
}

export default function HeroParticles() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    const particles: Particle[] = [];
    let raf = 0;
    let running = false;
    let visible = true;
    let lastT = 0;
    // Pointer speed is px/ms. `active` is true only while the pointer is inside the hero.
    const pointer = {
      x: -9999,
      y: -9999,
      active: false,
      speed: 0,
      // Pixels the pointer actually moved since the last frame. A burst of events
      // in one frame adds up, so a fast swipe is one strong shove, not one quiet frame.
      travel: 0,
      lastT: 0,
      lastMoveT: 0,
      hx: -9999,
      hy: -9999,
      haloAlpha: 0,
    };
    // Set whenever a PointerEvent was just handled, so the touch fallback does not double-count.
    let lastPointerEventAt = 0;
    let scrollOffset = 0;
    let spark: HTMLCanvasElement | null = null;
    let halo: HTMLCanvasElement | null = null;

    const buildSprites = () => {
      // Core is bright, then a soft falloff: reads as a glowing point without shadowBlur.
      spark = makeSprite(64, dpr, [
        [0, 1],
        [0.1, 0.95],
        [0.25, 0.45],
        [0.5, 0.14],
        [1, 0],
      ]);
      halo = makeSprite(256, dpr, [
        [0, 0.16],
        [0.4, 0.07],
        [1, 0],
      ]);
    };

    const seed = (): Particle => {
      const depth = 0.3 + Math.random() * 0.7;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        driftVx: (Math.random() - 0.5) * 0.3 * depth,
        driftVy: (Math.random() - 0.5) * 0.3 * depth,
        kickX: 0,
        kickY: 0,
        // depth 0.3..1 → radius 1.92..3.6px
        r: 1.2 + depth * 2.4,
        depth,
        alpha: 0.55 + depth * 0.45,
        phase: Math.random() * Math.PI * 2,
      };
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextDpr !== dpr || !spark) {
        dpr = nextDpr;
        buildSprites();
      }
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.min(MAX_PARTICLES, Math.round((width * height) / AREA_PER_PARTICLE));
      if (particles.length > target) particles.length = target;
      while (particles.length < target) particles.push(seed());
    };

    const releasePointer = () => {
      pointer.active = false;
      pointer.speed = 0;
      pointer.travel = 0;
    };

    const updateFromClient = (clientX: number, clientY: number) => {
      const rect = host.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
      if (!inside) {
        releasePointer();
        return;
      }
      const now = performance.now();
      if (pointer.active) {
        const dtMs = Math.max(8, Math.min(64, now - pointer.lastT));
        const dist = Math.hypot(x - pointer.x, y - pointer.y);
        // Sub-pixel noise (a resting mouse, a held finger) must not count as motion.
        if (dist >= 0.75) {
          pointer.travel += dist;
          const instant = dist / dtMs;
          pointer.speed += (instant - pointer.speed) * 0.55;
        }
      } else {
        // Entering the hero is not a swipe, even if the last point was far away.
        pointer.speed = 0;
        pointer.travel = 0;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.lastT = now;
      pointer.lastMoveT = now;
      pointer.active = true;
      if (pointer.hx < -9000) {
        pointer.hx = x;
        pointer.hy = y;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      lastPointerEventAt = performance.now();
      updateFromClient(e.clientX, e.clientY);
    };
    const onPointerUp = (e: PointerEvent) => {
      // A lifted finger or pen should release. A mouse button does not leave the hero.
      if (e.pointerType !== 'mouse') releasePointer();
    };
    // Touch fallback for clients that emit touch events without pointer events.
    // Passive and never preventDefault: a drag that starts on the hero still scrolls.
    const onTouchMove = (e: TouchEvent) => {
      if (performance.now() - lastPointerEventAt < 40) return;
      const touch = e.touches[0];
      if (!touch) return;
      updateFromClient(touch.clientX, touch.clientY);
    };
    const onScroll = () => {
      scrollOffset = Math.max(0, Math.min(window.scrollY, height));
    };

    const wrap = (v: number, size: number) => {
      const span = size + 20;
      return ((((v + 10) % span) + span) % span) - 10;
    };

    const separate = (dt: number) => {
      const minSq = SEPARATION * SEPARATION;
      const halfW = width * 0.5;
      const halfH = height * 0.5;
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          // Shortest path across the wrap, so sparks do not pack up along the seam.
          if (dx > halfW) dx -= width;
          else if (dx < -halfW) dx += width;
          if (dy > halfH) dy -= height;
          else if (dy < -halfH) dy += height;
          const distSq = dx * dx + dy * dy;
          if (distSq >= minSq || distSq < 0.04) continue;
          const dist = Math.sqrt(distSq);
          const nudge = ((SEPARATION - dist) / SEPARATION) * 0.55 * dt;
          const ux = dx / dist;
          const uy = dy / dist;
          a.x += ux * nudge;
          a.y += uy * nudge;
          b.x -= ux * nudge;
          b.y -= uy * nudge;
        }
      }
    };

    const frame = (t: number) => {
      if (!running || !spark) return;
      // dt in 60 fps frames, capped so a slow frame cannot teleport particles.
      const dt = lastT ? Math.min((t - lastT) / 16.667, 2.5) : 1;
      lastT = t;
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      // A held-still pointer stops sending moves. Drop any leftover speed so the
      // next frame does not invent a shove, and let existing kick ease out below.
      if (pointer.active && t - pointer.lastMoveT > 48) {
        pointer.speed *= Math.pow(0.8, dt);
        if (pointer.speed < 0.04) pointer.speed = 0;
      }

      // Shove scales with how far the pointer travelled since the last frame.
      const travel = pointer.active ? Math.min(pointer.travel, 320) : 0;
      pointer.travel = 0;
      const shove = travel > TRAVEL_DEADZONE ? Math.min(travel / TRAVEL_FOR_FULL, SHOVE_CAP) : 0;

      // Faint halo only while the pointer is moving. Kept small so it does not
      // fill the clearing the sparks leave behind. Dimmed via the sprite (SPARK_OPACITY).
      const haloTarget = shove > 0 ? Math.min(shove * 0.22, 0.28) : 0;
      pointer.haloAlpha += (haloTarget - pointer.haloAlpha) * Math.min(1, 0.18 * dt);
      if (pointer.haloAlpha > 0.02 && halo && pointer.hx > -9000) {
        if (pointer.active) {
          pointer.hx += (pointer.x - pointer.hx) * Math.min(1, 0.35 * dt);
          pointer.hy += (pointer.y - pointer.hy) * Math.min(1, 0.35 * dt);
        }
        ctx.globalAlpha = pointer.haloAlpha;
        ctx.drawImage(halo, pointer.hx - 72, pointer.hy - 72, 144, 144);
      } else if (!pointer.active) {
        pointer.hx = -9999;
      }

      const ease = 1 - Math.pow(1 - RETURN_EASING, dt);
      for (const p of particles) {
        const wobbleX = Math.sin(t / 2400 + p.phase) * 0.06 * p.depth;
        const wobbleY = Math.cos(t / 2800 + p.phase) * 0.06 * p.depth;

        // Visual Y includes scroll parallax, so the pull matches what is on screen.
        const visualY = wrap(p.y - scrollOffset * SCROLL_PARALLAX * p.depth, height);
        const drive = pointer.active ? IDLE_PULL + shove : 0;
        if (drive > 0) {
          const dx = pointer.x - p.x;
          const dy = pointer.y - visualY;
          const dist = Math.hypot(dx, dy);
          if (dist < ATTRACT_RADIUS && dist > 0.5) {
            const near = 1 - dist / ATTRACT_RADIUS;
            // Smoothstep falloff: full near the pointer, zero at the radius, no hard ring.
            const falloff = near * near * (3 - 2 * near);
            const core = Math.min(1, dist / CORE_RADIUS);
            const push = falloff * core * drive * PULL_GAIN * p.depth;
            const inv = 1 / dist;
            // Unit force toward the pointer: swirl changes the angle (tangent / radial), not the overall gain.
            const ax = dx * inv;
            const ay = dy * inv;
            const swirl = SWIRL_STRENGTH * (0.84 + 0.16 * Math.sin(p.phase));
            let fx = ax - ay * swirl;
            let fy = ay + ax * swirl;
            const fMag = Math.hypot(fx, fy) || 1;
            fx /= fMag;
            fy /= fMag;
            p.kickX += fx * push;
            p.kickY += fy * push;
          }
        }

        // Ease the pull velocity away. Drift itself is untouched, so sparks settle
        // back into it with no snap once the pointer stops or leaves.
        p.kickX += (0 - p.kickX) * ease;
        p.kickY += (0 - p.kickY) * ease;
        const kickMag = Math.hypot(p.kickX, p.kickY);
        const kickMax = KICK_MAX * p.depth;
        if (kickMag > kickMax) {
          const scale = kickMax / kickMag;
          p.kickX *= scale;
          p.kickY *= scale;
        }

        p.x += (p.driftVx + wobbleX + p.kickX) * dt;
        p.y += (p.driftVy + wobbleY + p.kickY) * dt;

        // If a shove is carrying a spark into the frame, nudge it across so wrap
        // catches it instead of letting a crowd settle on the edge.
        const edge = 32;
        if (p.x < edge && p.kickX < 0) p.x -= (edge - p.x) * 0.45;
        else if (p.x > width - edge && p.kickX > 0) p.x += (p.x - (width - edge)) * 0.45;
        if (p.y < edge && p.kickY < 0) p.y -= (edge - p.y) * 0.45;
        else if (p.y > height - edge && p.kickY > 0) p.y += (p.y - (height - edge)) * 0.45;
      }

      // Nudge overlapping sparks apart, then wrap so nothing sits pinned on the frame.
      separate(dt);
      for (const p of particles) {
        p.x = wrap(p.x, width);
        p.y = wrap(p.y, height);
        const drawY = wrap(p.y - scrollOffset * SCROLL_PARALLAX * p.depth, height);
        const twinkle = 0.8 + 0.2 * Math.sin(t / 900 + p.phase);
        // Influence was computed against the pre-move position; recompute lightly for the boost.
        let influence = 0;
        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = drawY - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < ATTRACT_RADIUS) influence = 1 - dist / ATTRACT_RADIUS;
        }
        const boost = influence * Math.min(IDLE_PULL + shove, 1);
        const a = Math.min(1, p.alpha * twinkle + boost * 0.35);
        const glowR = p.r * GLOW_RADIUS_FACTOR * (1 + boost * 0.5);
        ctx.globalAlpha = a;
        ctx.drawImage(spark, p.x - glowR, drawY - glowR, glowR * 2, glowR * 2);
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (running || !visible || document.hidden) return;
      running = true;
      lastT = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    resize();
    onScroll();
    start();

    // Guard: older/locked-down browsers may lack these observers; the sparks still run (never hide content).
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(host);
    // Pause when the hero is off-screen or the tab is hidden: no wasted frames.
    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible) start();
            else stop();
          })
        : null;
    io?.observe(host);
    const onVisibility = () => (document.hidden ? stop() : start());

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', releasePointer, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', releasePointer, { passive: true });
    window.addEventListener('touchcancel', releasePointer, { passive: true });
    window.addEventListener('blur', releasePointer);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stop();
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', releasePointer);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', releasePointer);
      window.removeEventListener('touchcancel', releasePointer);
      window.removeEventListener('blur', releasePointer);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />;
}
