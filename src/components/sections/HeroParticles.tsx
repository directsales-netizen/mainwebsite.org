'use client';

import { useEffect, useRef } from 'react';
import {
  computeShieldZone,
  getShieldImageRect,
  SHIELD_KEEPOUT_MASK,
  type ShieldZone,
} from '@/lib/heroShieldZone';

/**
 * Dim ambient sparks for the hero. Additive layer between the shader and the content.
 *
 * Motion-activated spiral repel:
 *  - a still pointer applies no force;
 *  - a moving pointer pushes nearby sparks away along a spiral, stronger when
 *    the pointer is faster and closer;
 *  - when the pointer stops or leaves, the displacement eases back to the
 *    undisturbed drift;
 *  - touch drags use the same path. Listeners are passive and never call
 *    preventDefault, so the page still scrolls.
 *
 * Shield halo (Dec 29, 2026): sparks float only in a band around the shield
 * silhouette (public/images/hero-shield-keepout.png). The silhouette is used
 * instead of the bounding ellipse because, on a narrow phone, that ellipse
 * covers the whole hero and would leave nowhere on-screen for the sparks.
 * Sparks spawn in the band, drift gently, and are pushed back out if a cursor
 * swipe carries them toward the emblem. The canvas is masked to the shield
 * silhouette so no spark or glow paints across the emblem face. Glow stays
 * low so the halo reads as a dim perimeter; a moving pointer still lifts
 * nearby sparks slightly while they move.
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

export const SPARK_COLOR = '255, 255, 255';
/** Dimmed so sparks sit in the background. Cursor reaction still lifts them a little. */
export const SPARK_OPACITY = 0.42;
export const REPEL_RADIUS = 240;
export const SWIRL_STRENGTH = 0.95;
export const RETURN_EASING = 0.07;

const MAX_PARTICLES = 80;
const AREA_PER_PARTICLE = 6200;
const GLOW_RADIUS_FACTOR = 4.6;
const SCROLL_PARALLAX = 0.22;
const REPEL_IMPULSE = 2.8;
const SPEED_FULL = 14;
const SPEED_GATE = 1.6;
const MAX_OFFSET = 88;
const SEPARATION = 16;
const MASK_CELL = 5;
const MASK_BLOCK = 28;
/** Clearance from the shield silhouette, in CSS px, before a spark centre may rest. */
const HALO_INNER = 22;
/** How far outside the silhouette the resting halo extends, in CSS px. */
const HALO_OUTER = 108;
const HALO_DRAW_OUTER = 128;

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
    let maskReady = false;
    let cols = 0;
    let rows = 0;
    let blocked = new Uint8Array(0);
    let dist = new Float32Array(0);

    const pointer = {
      x: -9999,
      y: -9999,
      speed: 0,
      smoothSpeed: 0,
      inside: false,
      havePos: false,
      lastEvent: 0,
    };

    const keepout = new Image();
    keepout.decoding = 'async';
    keepout.onload = () => {
      maskReady = true;
      if (width > 0) resize();
    };
    keepout.src = SHIELD_KEEPOUT_MASK;

    const maskCanvas = document.createElement('canvas');
    const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });

    const buildSprites = () => {
      spark = makeSprite(64, dpr, [
        [0, 0.86],
        [0.12, 0.58],
        [0.34, 0.22],
        [0.64, 0.06],
        [1, 0],
      ]);
      halo = makeSprite(256, dpr, [
        [0, 0.08],
        [0.4, 0.03],
        [1, 0],
      ]);
    };

    let zone: ShieldZone = computeShieldZone(1, 1);
    const refreshZone = () => {
      const scrolled = Math.min(Math.max(-host.getBoundingClientRect().top, 0), height);
      zone = computeShieldZone(width, height, scrolled);
      host.style.setProperty('--hero-shield-cx', zone.cx.toFixed(1) + 'px');
      host.style.setProperty('--hero-shield-cy', zone.cy.toFixed(1) + 'px');
      host.style.setProperty('--hero-shield-rx', zone.rx.toFixed(1) + 'px');
      host.style.setProperty('--hero-shield-ry', zone.ry.toFixed(1) + 'px');
    };

    const cellIndex = (x: number, y: number) => {
      const cx = Math.max(0, Math.min(cols - 1, Math.floor(x / MASK_CELL)));
      const cy = Math.max(0, Math.min(rows - 1, Math.floor(y / MASK_CELL)));
      return cy * cols + cx;
    };

    const isBlocked = (x: number, y: number) => {
      if (!maskReady || cols === 0) return true;
      if (x < -20 || y < -20 || x > width + 20 || y > height + 20) return false;
      return blocked[cellIndex(x, y)] === 1;
    };

    const distAt = (x: number, y: number) => {
      if (!maskReady || cols === 0) return 0;
      return dist[cellIndex(x, y)];
    };

    const inHalo = (x: number, y: number) => {
      if (isBlocked(x, y)) return false;
      const d = distAt(x, y);
      return d >= HALO_INNER && d <= HALO_OUTER;
    };

    /** Approximate outward direction from the shield, from the distance field. */
    const outward = (x: number, y: number) => {
      const step = MASK_CELL;
      const dx = distAt(x + step, y) - distAt(x - step, y);
      const dy = distAt(x, y + step) - distAt(x, y - step);
      const len = Math.hypot(dx, dy);
      if (len < 0.001) return { x: 0, y: 1 };
      return { x: dx / len, y: dy / len };
    };

    const rebuildMask = () => {
      if (!maskCtx || !maskReady || width < 2 || height < 2) return;
      maskCanvas.width = width;
      maskCanvas.height = height;
      maskCtx.clearRect(0, 0, width, height);
      const rect = getShieldImageRect();
      const hostRect = host.getBoundingClientRect();
      if (rect) {
        maskCtx.drawImage(
          keepout,
          rect.left - hostRect.left,
          rect.top - hostRect.top,
          rect.width,
          rect.height,
        );
      }
      const pixels = maskCtx.getImageData(0, 0, width, height).data;
      cols = Math.max(1, Math.ceil(width / MASK_CELL));
      rows = Math.max(1, Math.ceil(height / MASK_CELL));
      blocked = new Uint8Array(cols * rows);
      dist = new Float32Array(cols * rows);
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const px = Math.min(width - 1, gx * MASK_CELL + (MASK_CELL >> 1));
          const py = Math.min(height - 1, gy * MASK_CELL + (MASK_CELL >> 1));
          const alpha = pixels[(py * width + px) * 4 + 3];
          blocked[gy * cols + gx] = alpha >= MASK_BLOCK ? 1 : 0;
          dist[gy * cols + gx] = blocked[gy * cols + gx] ? 0 : 1e6;
        }
      }
      // Two-pass chamfer distance, in CSS px, from the nearest blocked cell.
      const diag = MASK_CELL * 1.4142;
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const i = gy * cols + gx;
          if (gx > 0) dist[i] = Math.min(dist[i], dist[i - 1] + MASK_CELL);
          if (gy > 0) dist[i] = Math.min(dist[i], dist[i - cols] + MASK_CELL);
          if (gx > 0 && gy > 0) dist[i] = Math.min(dist[i], dist[i - cols - 1] + diag);
          if (gx + 1 < cols && gy > 0) dist[i] = Math.min(dist[i], dist[i - cols + 1] + diag);
        }
      }
      for (let gy = rows - 1; gy >= 0; gy--) {
        for (let gx = cols - 1; gx >= 0; gx--) {
          const i = gy * cols + gx;
          if (gx + 1 < cols) dist[i] = Math.min(dist[i], dist[i + 1] + MASK_CELL);
          if (gy + 1 < rows) dist[i] = Math.min(dist[i], dist[i + cols] + MASK_CELL);
          if (gx + 1 < cols && gy + 1 < rows) dist[i] = Math.min(dist[i], dist[i + cols + 1] + diag);
          if (gx > 0 && gy + 1 < rows) dist[i] = Math.min(dist[i], dist[i + cols - 1] + diag);
        }
      }
    };

    const randomInHalo = (): { x: number; y: number } => {
      for (let i = 0; i < 80; i++) {
        const x = Math.random() * width;
        const y = Math.random() * height;
        if (inHalo(x, y)) return { x, y };
      }
      for (let i = 0; i < 40; i++) {
        const x = Math.random() * width;
        const y = Math.random() * height;
        if (!isBlocked(x, y) && distAt(x, y) >= HALO_INNER) return { x, y };
      }
      // Last resort: walk the distance field for any free cell just outside the shield.
      for (let gy = 0; gy < rows; gy++) {
        for (let gx = 0; gx < cols; gx++) {
          const i = gy * cols + gx;
          if (!blocked[i] && dist[i] >= HALO_INNER && dist[i] <= HALO_OUTER) {
            return { x: gx * MASK_CELL + 2, y: gy * MASK_CELL + 2 };
          }
        }
      }
      return { x: 8, y: 8 };
    };

    const seed = (): Particle => {
      const depth = 0.3 + Math.random() * 0.7;
      const pos = randomInHalo();
      return {
        x: pos.x,
        y: pos.y,
        driftX: (Math.random() - 0.5) * 0.18 * depth,
        driftY: (Math.random() - 0.5) * 0.18 * depth,
        ox: 0,
        oy: 0,
        ovx: 0,
        ovy: 0,
        r: 1.1 + depth * 1.8,
        depth,
        alpha: 0.36 + depth * 0.18,
        phase: Math.random() * Math.PI * 2,
        glow: 0,
      };
    };

    const reseat = (p: Particle) => {
      const pos = randomInHalo();
      p.x = pos.x;
      p.y = pos.y;
      p.ox = 0;
      p.oy = 0;
      p.ovx = 0;
      p.ovy = 0;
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
      refreshZone();
      rebuildMask();
      if (!maskReady) return;
      let haloSamples = 0;
      const GRID = 28;
      for (let gy = 0; gy < GRID; gy++) {
        for (let gx = 0; gx < GRID; gx++) {
          const sx = ((gx + 0.5) / GRID) * width;
          const sy = ((gy + 0.5) / GRID) * height;
          if (inHalo(sx, sy)) haloSamples++;
        }
      }
      const haloArea = Math.max(width * height * 0.08, (width * height * haloSamples) / (GRID * GRID));
      const target = Math.min(MAX_PARTICLES, Math.max(18, Math.round(haloArea / AREA_PER_PARTICLE)));
      if (particles.length > target) particles.length = target;
      while (particles.length < target) particles.push(seed());
      for (const p of particles) {
        if (!inHalo(p.x, p.y)) reseat(p);
      }
    };

    const placePointer = (clientX: number, clientY: number, now: number) => {
      const rect = host.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (pointer.havePos) {
        const dtMs = Math.max(8, now - pointer.lastEvent);
        const moved = Math.hypot(x - pointer.x, y - pointer.y);
        pointer.speed = moved / (dtMs / 16.667);
      } else {
        pointer.speed = 0;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.lastEvent = now;
      pointer.havePos = true;
      pointer.inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
    };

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
      if (event.pointerType !== 'mouse') pointer.inside = false;
    };
    const onPointerLeave = () => {
      pointer.inside = false;
    };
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
      if (width > 0) {
        refreshZone();
        rebuildMask();
      }
    };

    const applyShieldMask = (
      rect: { left: number; top: number; width: number; height: number },
      hostRect: DOMRect,
    ) => {
      const x = rect.left - hostRect.left;
      const y = rect.top - hostRect.top;
      const image = `linear-gradient(#fff 0 0), url("${SHIELD_KEEPOUT_MASK}")`;
      canvas.style.webkitMaskImage = image;
      canvas.style.maskImage = image;
      canvas.style.webkitMaskSize = `100% 100%, ${rect.width}px ${rect.height}px`;
      canvas.style.maskSize = `100% 100%, ${rect.width}px ${rect.height}px`;
      canvas.style.webkitMaskPosition = `0 0, ${x}px ${y}px`;
      canvas.style.maskPosition = `0 0, ${x}px ${y}px`;
      canvas.style.webkitMaskRepeat = 'no-repeat';
      canvas.style.maskRepeat = 'no-repeat';
      canvas.style.webkitMaskComposite = 'xor';
      canvas.style.maskComposite = 'exclude';
    };

    const visualOf = (p: Particle) => {
      const parallax = scrollOffset * SCROLL_PARALLAX * p.depth;
      return {
        x: p.x + p.ox,
        y: p.y + p.oy - parallax,
      };
    };

    const keepOutside = (p: Particle, parallax: number) => {
      const x = p.x;
      const y = p.y - parallax;
      if (!isBlocked(x, y) && distAt(x, y) >= HALO_INNER && distAt(x, y) <= HALO_OUTER) return;
      const dir = outward(x, y);
      if (isBlocked(x, y) || distAt(x, y) < HALO_INNER) {
        p.x += dir.x * 2.4;
        p.y += dir.y * 2.4;
        p.driftX += dir.x * 0.04;
        p.driftY += dir.y * 0.04;
      } else if (distAt(x, y) > HALO_OUTER) {
        p.x -= dir.x * 1.6;
        p.y -= dir.y * 1.6;
      }
      if (p.x < 4 || p.x > width - 4 || p.y < 4 || p.y > height - 4 || isBlocked(p.x, p.y - parallax)) {
        reseat(p);
      }
    };

    const frame = (t: number) => {
      if (!running || !spark) return;
      if (!maskReady) {
        raf = requestAnimationFrame(frame);
        return;
      }
      const dt = lastT ? Math.min((t - lastT) / 16.667, 2.5) : 1;
      lastT = t;

      if (t - pointer.lastEvent > 48) pointer.speed *= Math.pow(0.55, dt);
      pointer.smoothSpeed += (pointer.speed - pointer.smoothSpeed) * Math.min(1, 0.45 * dt);

      const speedNorm = Math.min(Math.max(pointer.smoothSpeed, 0) / SPEED_FULL, 1.8);
      const speedScale = pointer.smoothSpeed >= SPEED_GATE ? Math.min(speedNorm * speedNorm, 1.8) : 0;
      const pushing = pointer.inside && speedScale > 0;
      const ease = 1 - Math.pow(1 - RETURN_EASING, dt);

      for (const p of particles) {
        p.x += (p.driftX + Math.sin(t / 2400 + p.phase) * 0.05 * p.depth) * dt;
        p.y += (p.driftY + Math.cos(t / 2800 + p.phase) * 0.05 * p.depth) * dt;
        const parallax = scrollOffset * SCROLL_PARALLAX * p.depth;
        keepOutside(p, parallax);

        const hx = p.x;
        const hy = p.y - parallax;
        const d = distAt(hx, hy);
        if (d < HALO_INNER + 28) {
          const dir = outward(hx, hy);
          const soft = Math.max(0, 1 - (d - HALO_INNER) / 28);
          p.ovx += dir.x * 0.55 * soft * dt;
          p.ovy += dir.y * 0.55 * soft * dt;
          p.ovx += -dir.y * 0.35 * soft * dt;
          p.ovy += dir.x * 0.35 * soft * dt;
        }

        let influence = 0;
        if (pushing) {
          const vis = visualOf(p);
          const dx = vis.x - pointer.x;
          const dy = vis.y - pointer.y;
          const gap = Math.hypot(dx, dy);
          if (gap < REPEL_RADIUS && gap > 0.5) {
            const core = Math.min(1, gap / 22);
            influence = smoothFalloff(gap, REPEL_RADIUS) * core;
            const ux = dx / gap;
            const uy = dy / gap;
            const tx = -uy;
            const ty = ux;
            const impulse = influence * speedScale * p.depth * REPEL_IMPULSE * dt;
            p.ovx += (ux + tx * SWIRL_STRENGTH) * impulse;
            p.ovy += (uy + ty * SWIRL_STRENGTH) * impulse;
          }
        }
        p.glow += (influence * Math.min(1, speedScale) - p.glow) * Math.min(1, 0.25 * dt);
      }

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
          const gap = Math.sqrt(d2);
          const push = (1 - gap / SEPARATION) * 0.22 * dt;
          const ux = dx / gap;
          const uy = dy / gap;
          a.ovx -= ux * push;
          a.ovy -= uy * push;
          b.ovx += ux * push;
          b.ovy += uy * push;
        }
      }

      for (const p of particles) {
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

        const parallax = scrollOffset * SCROLL_PARALLAX * p.depth;
        let vx = p.x + p.ox;
        let vy = p.y + p.oy - parallax;
        if (isBlocked(vx, vy) || distAt(vx, vy) < HALO_INNER * 0.7) {
          const dir = outward(vx, vy);
          for (let step = 0; step < 10 && (isBlocked(vx, vy) || distAt(vx, vy) < HALO_INNER * 0.7); step++) {
            vx += dir.x * 4;
            vy += dir.y * 4;
          }
          p.ox = vx - p.x;
          p.oy = vy - (p.y - parallax);
          const inward = p.ovx * -dir.x + p.ovy * -dir.y;
          if (inward > 0) {
            p.ovx += dir.x * inward;
            p.ovy += dir.y * inward;
          }
        } else if (distAt(vx, vy) > HALO_DRAW_OUTER) {
          const dir = outward(vx, vy);
          vx -= dir.x * 6;
          vy -= dir.y * 6;
          p.ox = vx - p.x;
          p.oy = vy - (p.y - parallax);
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      const haloTarget = pushing ? Math.min(0.5, (pointer.smoothSpeed - SPEED_GATE) / SPEED_FULL) : 0;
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
        ctx.globalAlpha = haloAlpha * 0.16;
        ctx.drawImage(halo, haloX - 128, haloY - 128, 256, 256);
      }

      for (const p of particles) {
        const vis = visualOf(p);
        if (isBlocked(vis.x, vis.y) || distAt(vis.x, vis.y) < HALO_INNER) continue;
        const twinkle = 0.92 + 0.08 * Math.sin(t / 900 + p.phase);
        const alpha = Math.min(0.62, p.alpha * twinkle + p.glow * 0.16);
        const glowR = p.r * GLOW_RADIUS_FACTOR * (1 + p.glow * 0.12);
        ctx.globalAlpha = alpha;
        ctx.drawImage(spark, vis.x - glowR, vis.y - glowR, glowR * 2, glowR * 2);
      }

      // Erase the shield silhouette so spark glow never paints over the emblem.
      const rect = getShieldImageRect();
      if (rect) {
        const hostRect = host.getBoundingClientRect();
        const pad = 8;
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'destination-out';
        ctx.drawImage(
          keepout,
          rect.left - hostRect.left - pad,
          rect.top - hostRect.top - pad,
          rect.width + pad * 2,
          rect.height + pad * 2,
        );
        applyShieldMask(rect, hostRect);
      } else {
        canvas.style.maskImage = '';
        canvas.style.webkitMaskImage = '';
      }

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
