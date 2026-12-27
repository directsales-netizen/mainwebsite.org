'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import HeroVideo from '@/components/clearbloom/HeroVideo';

const SECTIONS = [
  { id: 'surface', label: '01 Surface' },
  { id: 'shallow', label: '02 Shallow' },
  { id: 'ecosystem', label: '03 Ecosystem' },
  { id: 'deep-water', label: '04 Deep Water' },
  { id: 'discovery', label: '05 Discovery' },
];

export default function DepthLanding() {
  const reduced = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduced) return;
    const root = rootRef.current;
    if (!root) return;

    const fish = [...root.querySelectorAll<HTMLElement>('[data-fish]')];
    const layers = [...root.querySelectorAll<HTMLElement>('[data-parallax]')];

    function onPointer(event: PointerEvent) {
      const x = (event.clientX / window.innerWidth - 0.5) * 18;
      const y = (event.clientY / window.innerHeight - 0.5) * 10;
      fish.forEach((node, index) => {
        const drift = (index + 1) * 0.45;
        node.style.setProperty('--fx', `${x * drift}px`);
        node.style.setProperty('--fy', `${y * drift}px`);
      });
    }

    function onScroll() {
      const y = window.scrollY;
      layers.forEach((node) => {
        const speed = Number(node.dataset.parallax ?? '0.12');
        node.style.transform = `translate3d(0, ${y * speed}px, 0)`;
      });
    }

    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [reduced]);

  return (
    <div className="cb-depth" ref={rootRef}>
      <nav className="cb-depth-nav" aria-label="Landing sections">
        {SECTIONS.map((section) => (
          <a key={section.id} href={`#${section.id}`} className="cb-focus">
            {section.label}
          </a>
        ))}
      </nav>

      <section id="surface" className="cb-hero" aria-labelledby="surface-title">
        <HeroVideo />
        <div className="cb-hero-grade" />
        <div className="cb-caustic" aria-hidden="true" />
        <div className="cb-shaft" style={{ left: '12%' }} aria-hidden="true" />
        <span className="cb-fish" data-fish style={{ left: '62%', top: '42%' }} aria-hidden="true" />
        <span className="cb-fish" data-fish style={{ left: '74%', top: '58%' }} aria-hidden="true" />
        <div className="cb-container cb-hero-copy">
          <p className="cb-kicker">01 Surface</p>
          <h1 id="surface-title">Enter a living world beneath the surface.</h1>
          <p className="cb-lead">
            ClearBloom Aquatics is the freshwater section of Premium TechNoir. Scroll to move from the pond surface into plants, fish, and the store.
          </p>
          <div className="cb-actions">
            <a href="#shallow" className="cb-btn cb-focus">
              Begin the descent
            </a>
            <Link href="/clearbloom/shop" className="cb-btn-secondary cb-focus">
              Explore products
            </Link>
          </div>
        </div>
      </section>

      <section id="shallow" className="cb-section" aria-labelledby="shallow-title">
        <span className="cb-plant-layer" style={{ left: '4%' }} aria-hidden="true" />
        <span className="cb-plant-layer" style={{ right: '6%', height: '6.5rem' }} aria-hidden="true" />
        <div className="cb-container cb-grid cb-grid-2">
          <div className="cb-photo" data-parallax="0.08">
            <Image
              src="/clearbloom/water-lettuce-pond.jpg"
              alt="Water lettuce floating at a pond edge"
              fill
              sizes="(min-width: 768px) 50vw, 100vw"
            />
          </div>
          <div className="cb-glass">
            <p className="cb-kicker" style={{ color: 'var(--cb-accent)' }}>02 Shallow</p>
            <h2 id="shallow-title">Natural beauty below the surface.</h2>
            <p className="cb-lead">
              Water lettuce and other pond plants sit at the bright edge of the water. This photo is from the ClearBloom owner. Catalog listings below remain SAMPLE placeholders.
            </p>
          </div>
        </div>
      </section>

      <section id="ecosystem" className="cb-section" aria-labelledby="ecosystem-title">
        <div className="cb-container cb-grid cb-grid-2">
          <div className="cb-glass">
            <p className="cb-kicker" style={{ color: 'var(--cb-accent)' }}>03 Ecosystem</p>
            <h2 id="ecosystem-title">A balanced ecosystem built on life.</h2>
            <p className="cb-lead">
              Plants, duckweed, and guppies share the same water. ClearBloom sells water and pond plants, live fish, and aquarium decorations.
            </p>
          </div>
          <div className="cb-photo" data-parallax="0.1">
            <Image
              src="/clearbloom/plants-guppies.jpg"
              alt="Water lettuce and duckweed above water, with guppies swimming below"
              fill
              sizes="(min-width: 768px) 50vw, 100vw"
            />
          </div>
        </div>
      </section>

      <section id="deep-water" className="cb-section cb-section-deep" aria-labelledby="deep-title">
        <div className="cb-caustic" aria-hidden="true" />
        <div className="cb-container cb-grid cb-grid-2">
          <div className="cb-glass" style={{ background: 'rgba(15, 61, 44, 0.45)', color: '#f4fff8' }}>
            <p className="cb-kicker">04 Deep Water</p>
            <h2 id="deep-title">Discover the depths beyond imagination.</h2>
            <p className="cb-lead">
              Local delivery covers a configurable list of Hialeah and Miami-area ZIP codes. Shipping is available beyond that area. Live fish shipments use overnight handling notes.
            </p>
          </div>
          <div className="cb-glass" style={{ background: 'rgba(15, 61, 44, 0.45)', color: '#f4fff8' }}>
            <h3>SAMPLE catalog</h3>
            <p className="cb-lead">
              Product photos, prices, and care copy are still placeholders. The pond and guppy photographs on this page are real owner images, not product listings.
            </p>
          </div>
        </div>
      </section>

      <section id="discovery" className="cb-section" aria-labelledby="discovery-title">
        <div className="cb-container">
          <div className="cb-glass" style={{ textAlign: 'center' }}>
            <p className="cb-kicker" style={{ color: 'var(--cb-accent)' }}>05 Discovery</p>
            <h2 id="discovery-title">Premium plants, expert care, quality equipment.</h2>
            <p className="cb-lead">Browse the SAMPLE store for plants, fish, and decorations. Real prices and listing photos are still to come.</p>
            <div className="cb-actions" style={{ justifyContent: 'center' }}>
              <Link href="/clearbloom/shop" className="cb-btn cb-focus">
                Explore products
              </Link>
              <Link href="/clearbloom/shop?category=Plants" className="cb-btn-secondary cb-focus">
                Shop plants
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
