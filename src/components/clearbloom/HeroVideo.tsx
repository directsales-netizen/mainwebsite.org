'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const POSTER = '/clearbloom/hero-underwater-poster.jpg';

export default function HeroVideo() {
  const reduced = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [usePoster, setUsePoster] = useState(false);

  useEffect(() => {
    if (reduced) return;
    const video = videoRef.current;
    if (!video) return;
    const play = video.play();
    if (play) {
      play.catch(() => setUsePoster(true));
    }
  }, [reduced]);

  if (reduced || usePoster) {
    return (
      <div className="cb-hero-media">
        <Image src={POSTER} alt="" fill priority sizes="100vw" />
      </div>
    );
  }

  return (
    <div className="cb-hero-media">
      <video
        ref={videoRef}
        muted
        autoPlay
        loop
        playsInline
        preload="metadata"
        poster={POSTER}
        aria-hidden="true"
        onError={() => setUsePoster(true)}
      >
        <source src="/clearbloom/hero-underwater-loop.mp4" type="video/mp4" />
      </video>
    </div>
  );
}
