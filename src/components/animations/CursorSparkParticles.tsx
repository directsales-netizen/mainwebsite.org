'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { registerGsap } from '@/lib/animationConfig';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface Particle {
  x: number; y: number; depth: number; phase: number; size: number;
  offsetX: number; offsetY: number;
}

/** Decorative only: a bounded canvas loop, no React renders per frame or pointer event. */
export default function CursorSparkParticles({ scrollContainer }: { scrollContainer?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const pathname = usePathname();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const camera = { y: 0 };
    // Motion-activated spiral repel, same idea as the hero sparks: a still pointer
    // does nothing, a fast move pushes nearby sparks away (radial + tangential),
    // and the offset eases back to the drift when the pointer stops or leaves.
    const pointer = { x: -1000, y: -1000, inside: false, travel: 0, lastT: 0 };
    const white = '#ffffff';
    let width = 1;
    let height = 1;
    let particles: Particle[] = [];
    let frame = 0;
    let lastFrame = -Infinity;
    let cancelled = false;
    let tween: { kill(): void; scrollTrigger?: { kill(): void } } | undefined;

    // Stable field across hydration, resizes, and routes; no random render-time positions.
    const fraction = (index: number, salt: number) => {
      const value = Math.sin((index + 1) * 127.1 + salt * 311.7) * 43758.5453;
      return value - Math.floor(value);
    };
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 48;
    const spriteCtx = sprite.getContext('2d');
    if (!spriteCtx) return;
    const gradient = spriteCtx.createRadialGradient(24, 24, 0, 24, 24, 24);
    gradient.addColorStop(0, white);
    gradient.addColorStop(0.08, white);
    gradient.addColorStop(0.25, `${white}66`);
    gradient.addColorStop(1, `${white}00`);
    spriteCtx.fillStyle = gradient;
    spriteCtx.fillRect(0, 0, 48, 48);

    function draw(time: number) {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      const seconds = reduced ? 0 : time / 1000;
      const travel = pointer.inside ? Math.min(pointer.travel, 320) : 0;
      pointer.travel = 0;
      // ~56px of travel in one frame is a full shove; faster swipes cap at 2.2x.
      const shove = travel > 1.25 ? Math.min(travel / 56, 2.2) : 0;
      const nodes: { x: number; y: number; influence: number }[] = [];
      for (const particle of particles) {
        const baseX = particle.x * width;
        const baseY = ((particle.y * height - camera.y * particle.depth + height) % height);
        const dx = baseX - pointer.x;
        const dy = baseY - pointer.y;
        const distance = Math.hypot(dx, dy);
        const near = !reduced && pointer.inside && shove > 0 ? Math.max(0, 1 - distance / 260) : 0;
        const falloff = near * near * (3 - 2 * near);
        let targetX = 0;
        let targetY = 0;
        if (falloff > 0 && distance > 1) {
          const ax = dx / distance;
          const ay = dy / distance;
          const swirl = 1.2 * (0.84 + 0.16 * Math.sin(particle.phase));
          let fx = ax - ay * swirl;
          let fy = ay + ax * swirl;
          const mag = Math.hypot(fx, fy) || 1;
          const push = Math.min(falloff * shove * 78, 130);
          fx /= mag;
          fy /= mag;
          targetX = fx * push;
          targetY = fy * push;
        }
        // Attack is quicker than the return so a swipe reads immediately and then coasts back.
        const follow = shove > 0 ? 0.5 : 0.12;
        particle.offsetX += (targetX - particle.offsetX) * follow;
        particle.offsetY += (targetY - particle.offsetY) * follow;
        const influence = near;
        const drift = reduced ? 0 : Math.sin(seconds * 0.2 + particle.phase) * 5 * particle.depth;
        const x = baseX + particle.offsetX + drift;
        const floatY = reduced ? 0 : Math.cos(seconds * 0.16 + particle.phase) * 9 * particle.depth;
        const y = baseY + particle.offsetY + floatY;
        nodes.push({ x, y, influence });
        const radius = particle.size + influence * 3;
        ctx.globalAlpha = reduced ? 0.22 : 0.27 + Math.sin(seconds * 0.35 + particle.phase) * 0.07 + influence * 0.45;
        ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
        if (particle.depth > 0.75) {
          ctx.strokeStyle = white;
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(x - 2.5, y); ctx.lineTo(x + 2.5, y);
          ctx.moveTo(x, y - 2.5); ctx.lineTo(x, y + 2.5);
          ctx.stroke();
        }
      }
      // Sparse nearest-neighbor links keep the field airy and the work bounded.
      const linkDistance = finePointer ? 135 : 100;
      ctx.strokeStyle = white;
      ctx.lineWidth = 0.6;
      for (let index = 0; index < nodes.length; index++) {
        const node = nodes[index];
        const neighbors: { index: number; distance: number }[] = [];
        for (let next = index + 1; next < nodes.length; next++) {
          const other = nodes[next];
          const distance = Math.hypot(node.x - other.x, node.y - other.y);
          if (distance < linkDistance) neighbors.push({ index: next, distance });
        }
        neighbors.sort((a, b) => a.distance - b.distance);
        for (const neighbor of neighbors.slice(0, 3)) {
          const other = nodes[neighbor.index];
          const proximity = 1 - neighbor.distance / linkDistance;
          ctx.globalAlpha = proximity * (reduced ? 0.12 : 0.2 + Math.max(node.influence, other.influence) * 0.22);
          ctx.beginPath();
          ctx.moveTo(node.x, node.y);
          ctx.lineTo(other.x, other.y);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }

    function resize() {
      if (!canvas || !ctx) return;
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.min(finePointer ? 260 : 88, Math.max(48, Math.round(width * height / 5000)));
      particles = Array.from({ length: count }, (_, index) => ({ x: fraction(index, 1), y: fraction(index, 3), depth: 0.3 + fraction(index, 7) * 0.7, phase: fraction(index, 5) * Math.PI * 2, size: 5 + fraction(index, 2) * 5, offsetX: 0, offsetY: 0 }));
      draw(performance.now());
    }
    function tick(time: number) {
      if (cancelled || document.hidden) return;
      if (time - lastFrame >= 1000 / 30) { draw(time); lastFrame = time; }
      frame = requestAnimationFrame(tick);
    }
    function pointerMove(event: PointerEvent) {
      // Mouse, pen, and a dragging finger. Never preventDefault — the page must still scroll.
      if (pointer.inside) {
        const dist = Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y);
        if (dist >= 0.75) pointer.travel += dist;
      } else {
        pointer.travel = 0;
      }
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.inside = true;
      pointer.lastT = performance.now();
    }
    function pointerLeave() {
      pointer.inside = false;
      pointer.travel = 0;
    }
    function onPointerUp(event: PointerEvent) {
      // A lifted finger releases. A mouse button does not mean the pointer left.
      if (event.pointerType !== 'mouse') pointerLeave();
    }
    function onTouchEnd() { pointerLeave(); }
    // Fallback for a touch sequence that does not also emit pointer events.
    function onTouchMove(event: TouchEvent) {
      if (performance.now() - pointer.lastT < 32) return;
      const touch = event.touches[0];
      if (!touch) return;
      pointerMove({ clientX: touch.clientX, clientY: touch.clientY } as PointerEvent);
    }
    function visibilityChanged() {
      cancelAnimationFrame(frame);
      if (!document.hidden && !reduced) frame = requestAnimationFrame(tick);
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });
    if (!reduced) {
      frame = requestAnimationFrame(tick);
      document.addEventListener('visibilitychange', visibilityChanged);
      window.addEventListener('pointermove', pointerMove, { passive: true });
      window.addEventListener('pointerup', onPointerUp, { passive: true });
      window.addEventListener('pointercancel', pointerLeave, { passive: true });
      window.addEventListener('touchmove', onTouchMove, { passive: true });
      window.addEventListener('touchend', onTouchEnd, { passive: true });
      window.addEventListener('touchcancel', pointerLeave, { passive: true });
      document.documentElement.addEventListener('pointerleave', pointerLeave);
      window.addEventListener('blur', pointerLeave);
      // Use the established GSAP/ScrollTrigger system for scroll-scrubbed depth.
      void registerGsap().then((gsap) => {
        if (cancelled) return;
        const scroller = scrollContainer ? document.querySelector(scrollContainer) : undefined;
        if (scrollContainer && !scroller) return;
        tween = gsap.to(camera, { y: 110, ease: 'none', scrollTrigger: { scroller: scroller ?? undefined, start: 0, end: 'max', scrub: 0.8, invalidateOnRefresh: true } });
      }).catch(() => { /* Cursor glow still works if scroll enhancement cannot initialize. */ });
    }
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      tween?.scrollTrigger?.kill(); tween?.kill();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', pointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', pointerLeave);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', pointerLeave);
      window.removeEventListener('blur', pointerLeave);
      document.documentElement.removeEventListener('pointerleave', pointerLeave);
      document.removeEventListener('visibilitychange', visibilityChanged);
    };
  }, [reduced, pathname, scrollContainer]);

  return <canvas ref={canvasRef} aria-hidden="true" data-background-particles data-motion={reduced ? 'static' : 'interactive'} className="pointer-events-none absolute inset-0 h-full w-full print:hidden" />;
}
