'use client';

import { useEffect, useRef } from 'react';

/**
 * Dimmed white sparks for the hero. Additive layer between the shader and the content.
 *
 * Derived from the cursor-following particles in main-repo 2d1a4c7, reworked for
 * PXL-20261208-001 (pre-rendered glow sprite, no per-particle shadowBlur, cap 150,
 * core radius ~1.9–3.6px) and then changed from cursor attraction to a
 * motion-activated spiral repel:
 *  - a still pointer applies no force;
 *  - a moving pointer pushes nearby sparks away along a spiral (radial push plus
 *    a tangential swirl), stronger when the pointer is faster and closer;
 *  - when the pointer stops or leaves, the displacement eases back to the
 *    undisturbed drift (exponential, no snap);
 *  - touch drags use the same path. Listeners are passive and never call
 *    preventDefault, so the page still scrolls.
 *
 * One rAF loop. Paused while the hero is off-screen or the tab is hidden.
 * The parent does not mount this at all when the user prefers reduced motion.
 */

interface Particle {
  x: number;
  y: number;
  driftX: number;
  driftY: number;
  /** Cursor displacement from the drifting home position. Eases back to 0. */
  ox: number;
  oy: number;
  ovx: number;
  ovy: number;
  r: number;
  depth: number;
  alpha: number;
  phase: number;
  /** Smoothed 0–1 "being pushed" amount, for a slight brightness lift while moving. */
  glow: number;
}

// Spark colour (RGB channels): the ONE place a spark colour is defined. White.
// Every spark draw (particle glow sprite, cursor halo) is built from this constant.
export const SPARK_COLOR = '255, 255, 255';
// Spark brightness for the glow sprite AND the cursor halo. 0.78 dims the white
// without changing the colour (requested Dec 8, 2026).
export const SPARK_OPACITY = 0.78;
/** Distance (px) at which the spiral repel falls to zero. */
export const REPEL_RADIUS = 240;
/** Tangential swirl relative to the outward push. 0 is a straight push; 1 is an equal swirl. */
export const SWIRL_STRENGTH = 0.95;
/**
 * Fraction of the cursor offset removed per 60fps frame (dt-normalised).
 * Higher returns to the idle drift faster. Exponential, so it never snaps.
 */
export const RETURN_EASING = 0.07;

const MAX_PARTICLES = 150;
const AREA_PER_PARTICLE = 9000;
const GLOW_RADIUS_FACTOR = 7;
const SCROLL_PARALLAX = 0.35;
/** Impulse (px/frame) at full falloff, depth 1, and speed scale 1. */
const REPEL_IMPULSE = 2.8;
/** Pointer speed (px per 60fps frame) that counts as a full-strength swipe. */
const SPEED_FULL = 14;
/** Below this speed (px/frame) the pointer is treated as still and applies no force. */
const SPEED_GATE = 1.6;
/** Hard cap on how far a spark can be shoved from its drifting home. */
const MAX_OFFSET = 120;
/** Separation distance that keeps sparks from stacking on top of each other. */
const SEPARATION = 16;

function makeSprite(cssSize: number, dpr: number, stops: Array<[number, number]>): HTMLCanvasElement {
  const px = Math.max(2, Math.round(cssSize * dpr));
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const g = canvas.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
    for (const [at, a] of stops) grad.addColorStop(at, `rgba(${SPARK_COLOR}, ${(a * SPARK_OPACITY).toFixed(4)})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, px, px);
  }
  return canvas;
}

function wrap(v: number, size: number): number {
  const span = size + 40;
  return ((((v + 20) % span) + span) % span) - 20;
}

function smoothFalloff(dist: number, radius: number): number {
  if (dist >= radius || dist <= 0) return 0;
  const t = 1 - dist / radius;
  return t * t * (3 - 2 * t);
}

function clampVelocity(p: Particle, max: number) {
  const mag = Math.hypot(p.ovx, p.ovy);
  if (mag > max) {
    const scale = max / mag;
    p.ovx *= scale;
    p.ovy *= scale;
  }
}

export default function HeroParticles() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduceQuery.matches) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    const particles: Particle[] = [];
    let raf = 0;
    let running = false;
    let visible = true;
    let lastT = 0;
    let scrollOffset = 0;
    let spark: HTMLCanvasElement | null = null;
    let halo: HTMLCanvasElement | null = null;
    let haloX = 0;
    let haloY = 0;
    let haloAlpha = 0;
    let pointerEventsSeen = false;

    const pointer = {
      x: -9999,
      y: -9999,
      speed: 0,
      smoothSpeed: 0,
      inside: false,
      havePos: false,
      lastEvent: 0,
    };

    const buildSprites = () => {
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
        driftX: (Math.random() - 0.5) * 0.22 * depth,
        driftY: (Math.random() - 0.5) * 0.22 * depth,
        ox: 0,
        oy: 0,
        ovx: 0,
        ovy: 0,
        r: 1.2 + depth * 2.4, // depth 0.3–1 → about 1.9–3.6px
        depth,
        alpha: 0.55 + depth * 0.45,
        phase: Math.random() * Math.PI * 2,
        glow: 0,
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
      const target = Math.min(MAX_PARTICLES, Math.max(12, Math.round((width * height) / AREA_PER_PARTICLE)));
      if (particles.length > target) particles.length = target;
      while (particles.length < target) particles.push(seed());
      for (const p of particles) {
        if (p.x > width + 20) p.x = Math.random() * width;
        if (p.y > height + 20) p.y = Math.random() * height;
      }
    };

    const placePointer = (clientX: number, clientY: number, now: number) => {
      const rect = host.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (pointer.havePos) {
        const dtMs = Math.max(8, now - pointer.lastEvent);
        const dist = Math.hypot(x - pointer.x, y - pointer.y);
        pointer.speed = dist / (dtMs / 16.667);
      } else {
        pointer.speed = 0;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.lastEvent = now;
      pointer.havePos = true;
      pointer.inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
    };

    // Pointer events cover mouse, pen, and touch. Passive: the browser keeps scrolling.
    const onPointerMove = (event: PointerEvent) => {
      pointerEventsSeen = true;
      placePointer(event.clientX, event.clientY, performance.now());
    };
    const onPointerDown = (event: PointerEvent) => {
      pointerEventsSeen = true;
      pointer.havePos = false;
      pointer.speed = 0;
      placePointer(event.clientX, event.clientY, performance.now());
      pointer.speed = 0;
    };
    const onPointerUp = (event: PointerEvent) => {
      // A lifted finger has left. A mouse button release does not (hover continues).
      if (event.pointerType !== 'mouse') pointer.inside = false;
    };
    const onPointerLeave = () => {
      pointer.inside = false;
    };
    // Fallback for a browser that emits touch moves without pointer events.
    // Ignored once pointer events are flowing, so speed is never double-counted.
    // passive: true and no preventDefault — vertical scrolling must keep working.
    const onTouchMove = (event: TouchEvent) => {
      if (pointerEventsSeen) return;
      const touch = event.touches[0];
      if (!touch) return;
      placePointer(touch.clientX, touch.clientY, performance.now());
    };
    const onTouchEnd = () => {
      if (pointerEventsSeen) return;
      pointer.inside = false;
    };
    const onScroll = () => {
      scrollOffset = Math.max(0, Math.min(window.scrollY, height));
    };

    // Unwrapped screen position. Drawing uses the same coordinates and lets the
    // canvas clip, so a spark shoved past an edge slides back instead of popping
    // to the opposite side. Base positions recycle just outside the canvas.
    const visualOf = (p: Particle) => {
      const parallax = scrollOffset * SCROLL_PARALLAX * p.depth;
      return {
        x: p.x + p.ox,
        y: p.y + p.oy - parallax,
      };
    };

    const frame = (t: number) => {
      if (!running || !spark) return;
      const dt = lastT ? Math.min((t - lastT) / 16.667, 2.5) : 1;
      lastT = t;

      if (t - pointer.lastEvent > 48) pointer.speed *= Math.pow(0.55, dt);
      pointer.smoothSpeed += (pointer.speed - pointer.smoothSpeed) * Math.min(1, 0.45 * dt);

      const speedNorm = Math.min(Math.max(pointer.smoothSpeed, 0) / SPEED_FULL, 1.8);
      const speedScale = pointer.smoothSpeed >= SPEED_GATE ? Math.min(speedNorm * speedNorm, 1.8) : 0;
      const pushing = pointer.inside && speedScale > 0;
      const ease = 1 - Math.pow(1 - RETURN_EASING, dt);

      for (const p of particles) {
        p.x += (p.driftX + Math.sin(t / 2400 + p.phase) * 0.06 * p.depth) * dt;
        p.y += (p.driftY + Math.cos(t / 2800 + p.phase) * 0.06 * p.depth) * dt;
        p.x = wrap(p.x, width);
        p.y = wrap(p.y, height);

        let influence = 0;
        if (pushing) {
          const vis = visualOf(p);
          const dx = vis.x - pointer.x;
          const dy = vis.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < REPEL_RADIUS && dist > 0.5) {
            // Soft dead-zone at the pointer so a spark crossing it does not flip violently.
            const core = Math.min(1, dist / 22);
            influence = smoothFalloff(dist, REPEL_RADIUS) * core;
            const ux = dx / dist;
            const uy = dy / dist;
            const tx = -uy;
            const ty = ux;
            const impulse = influence * speedScale * p.depth * REPEL_IMPULSE * dt;
            p.ovx += (ux + tx * SWIRL_STRENGTH) * impulse;
            p.ovy += (uy + ty * SWIRL_STRENGTH) * impulse;
          }
        }
        p.glow += (influence * Math.min(1, speedScale) - p.glow) * Math.min(1, 0.25 * dt);
      }

      // Gentle separation so a swirl cannot pack sparks into one blob.
      const count = particles.length;
      for (let i = 0; i < count; i++) {
        const a = particles[i];
        const av = visualOf(a);
        for (let j = i + 1; j < count; j++) {
          const b = particles[j];
          const bv = visualOf(b);
          const dx = bv.x - av.x;
          const dy = bv.y - av.y;
          const d2 = dx * dx + dy * dy;
          if (d2 >= SEPARATION * SEPARATION || d2 < 0.25) continue;
          const dist = Math.sqrt(d2);
          const push = (1 - dist / SEPARATION) * 0.22 * dt;
          const ux = dx / dist;
          const uy = dy / dist;
          a.ovx -= ux * push;
          a.ovy -= uy * push;
          b.ovx += ux * push;
          b.ovy += uy * push;
        }
      }

      for (const p of particles) {
        // Nudge anything sitting on the rim back inward so a swipe cannot pin sparks to the edge.
        const vis = visualOf(p);
        const margin = 28;
        if (vis.x < margin) p.ovx += Math.min(1.5, 1 - vis.x / margin) * 0.35 * dt;
        else if (vis.x > width - margin) p.ovx -= Math.min(1.5, 1 - (width - vis.x) / margin) * 0.35 * dt;
        if (vis.y < margin) p.ovy += Math.min(1.5, 1 - vis.y / margin) * 0.35 * dt;
        else if (vis.y > height - margin) p.ovy -= Math.min(1.5, 1 - (height - vis.y) / margin) * 0.35 * dt;

        clampVelocity(p, 14);
        p.ox += p.ovx * dt;
        p.oy += p.ovy * dt;
        p.ox *= 1 - ease;
        p.oy *= 1 - ease;
        p.ovx *= 1 - ease;
        p.ovy *= 1 - ease;
        const mag = Math.hypot(p.ox, p.oy);
        if (mag > MAX_OFFSET) {
          const scale = MAX_OFFSET / mag;
          p.ox *= scale;
          p.oy *= scale;
          p.ovx *= 0.55;
          p.ovy *= 0.55;
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      const haloTarget = pushing ? Math.min(1, (pointer.smoothSpeed - SPEED_GATE) / SPEED_FULL) : 0;
      if (haloAlpha < 0.03 && haloTarget > 0) {
        haloX = pointer.x;
        haloY = pointer.y;
      }
      haloAlpha += (haloTarget - haloAlpha) * Math.min(1, 0.2 * dt);
      if (halo && haloAlpha > 0.02) {
        if (pointer.inside) {
          haloX += (pointer.x - haloX) * Math.min(1, 0.28 * dt);
          haloY += (pointer.y - haloY) * Math.min(1, 0.28 * dt);
        }
        ctx.globalAlpha = haloAlpha * 0.85;
        ctx.drawImage(halo, haloX - 128, haloY - 128, 256, 256);
      }

      for (const p of particles) {
        const vis = visualOf(p);
        const drawX = vis.x;
        const drawY = vis.y;
        const twinkle = 0.8 + 0.2 * Math.sin(t / 900 + p.phase);
        const alpha = Math.min(1, p.alpha * twinkle + p.glow * 0.18);
        const glowR = p.r * GLOW_RADIUS_FACTOR * (1 + p.glow * 0.35);
        ctx.globalAlpha = alpha;
        ctx.drawImage(spark, drawX - glowR, drawY - glowR, glowR * 2, glowR * 2);
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (running || !visible || document.hidden || reduceQuery.matches) return;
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

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(host);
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
    const onReduce = () => {
      if (reduceQuery.matches) {
        stop();
        ctx.clearRect(0, 0, width, height);
      } else {
        start();
      }
    };

    const passive: AddEventListenerOptions = { passive: true };
    window.addEventListener('pointermove', onPointerMove, passive);
    window.addEventListener('pointerdown', onPointerDown, passive);
    window.addEventListener('pointerup', onPointerUp, passive);
    window.addEventListener('pointercancel', onPointerUp, passive);
    window.addEventListener('touchmove', onTouchMove, passive);
    window.addEventListener('touchend', onTouchEnd, passive);
    window.addEventListener('touchcancel', onTouchEnd, passive);
    host.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('blur', onPointerLeave);
    window.addEventListener('scroll', onScroll, passive);
    document.addEventListener('visibilitychange', onVisibility);
    reduceQuery.addEventListener('change', onReduce);

    return () => {
      stop();
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      host.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      reduceQuery.removeEventListener('change', onReduce);
    };
  }, []);

  return <canvas ref={canvasRef} data-hero-particles aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}
