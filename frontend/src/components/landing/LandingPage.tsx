import React, { useEffect, useRef, useState } from 'react';
import { GlobeHero } from './GlobeHero';
import { StatsSection } from './StatsSection';
import { ServicesSection } from './ServicesSection';

interface LandingPageProps {
  onLaunchDispatch: () => void;
}

/**
 * Scroll-scrubbed storm highway band — NO loop jump!
 * As the user scrolls through this section, the truck smoothly drives and pulls back in sync.
 */
const HighwayScrollBand: React.FC = () => {
  const trackRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    const video = videoRef.current;
    if (!track || !video) return;

    let rafId = 0;
    let cur = 0;

    const trySeek = () => {
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;
      if (!video.seeking && Math.abs(video.currentTime - cur) > 1 / 60) {
        try {
          video.currentTime = cur;
        } catch {
          // Ignore seek before metadata ready
        }
      }
    };

    const onSeeked = () => {
      if (Math.abs(video.currentTime - cur) > 1 / 60) trySeek();
    };
    video.addEventListener('seeked', onSeeked);

    const loop = () => {
      const rect = track.getBoundingClientRect();
      const total = Math.max(1, track.offsetHeight - window.innerHeight);
      const q = Math.max(0, Math.min(1, -rect.top / total));
      if (Number.isFinite(video.duration) && video.duration > 0) {
        const target = q * Math.max(0, video.duration - 1 / 48);
        cur += (target - cur) * 0.16;
        trySeek();
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      video.removeEventListener('seeked', onSeeked);
    };
  }, []);

  return (
    <section ref={trackRef} className="relative z-[3] w-full h-[210vh] bg-[#040812]">
      <div className="sticky top-0 w-full h-[100svh] overflow-hidden bg-[#040812]">
        <video
          ref={videoRef}
          src="/videos/spotter-highway.mp4"
          poster="/videos/spotter-highway-poster.jpg"
          muted
          playsInline
          preload="auto"
          className="w-full h-full object-cover opacity-90 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, #040812 0%, rgba(4,8,18,0.16) 24%, rgba(4,8,18,0.22) 74%, #040812 100%)',
          }}
        />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <div className="font-mono text-[10px] md:text-[11px] tracking-[0.26em] uppercase text-sky-300/90 mb-2">
            Scroll-Driven • Mountain Passes • Heavy Freight
          </div>
          <h2 className="font-anton uppercase text-[clamp(2.4rem,6vw,5.4rem)] leading-[0.95] text-white drop-shadow-[0_12px_36px_rgba(0,0,0,0.85)]">
            BUILT FOR REAL
            <span className="block text-transparent bg-clip-text bg-gradient-to-r from-[#38bdf8] to-[#2f63ff]">
              STORM CORRIDORS.
            </span>
          </h2>
        </div>
      </div>
    </section>
  );
};

export const LandingPage: React.FC<LandingPageProps> = ({ onLaunchDispatch }) => {
  const [edgeProgress, setEdgeProgress] = useState(1.18);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'auto';
    document.body.style.overflowX = 'clip';

    const update = () => {
      const vh = window.innerHeight || 900;
      const wrapperH = vh * 1.65;
      const e = (wrapperH - window.scrollY) / vh - 0.47;
      setEdgeProgress(e);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const handleScrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const drawnEdge =
    edgeProgress > 0.12
      ? edgeProgress
      : -0.03 + 0.15 * Math.exp((edgeProgress - 0.12) / 0.15);
  const rawFade = Math.max(0, Math.min(1, (-0.12 - edgeProgress) / 0.4));
  const glowOpacity = 1 - (rawFade < 0.5 ? 2 * rawFade * rawFade : 1 - Math.pow(-2 * rawFade + 2, 2) / 2);
  const showGlow = glowOpacity >= 0.004 && edgeProgress <= 1.05;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const rx = Math.max(0.75 * vw, 0.9 * vh);
  const ry = 0.72 * vh;
  const cy = drawnEdge * vh - ry;

  return (
    <div className="relative w-full bg-[#040812] text-white select-text">
      {/* 1. Sticky 165vh wrapper holding the interactive 3D rotating Earth Globe Hero */}
      <div className="relative w-full h-[165vh]">
        <GlobeHero
          edgeProgress={edgeProgress}
          onLaunchDispatch={onLaunchDispatch}
          onScrollTo={handleScrollTo}
        />
      </div>

      {/* 2. Horizon Glow Transition */}
      {showGlow && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[2] pointer-events-none"
          style={{
            opacity: glowOpacity,
            background: `radial-gradient(${rx}px ${ry}px at 50% ${cy}px, rgba(4,8,18,0) 0, rgba(4,8,18,0) ${0.985 * rx}px, rgba(56,189,248,0.55) ${1.0 * rx}px, #2f63ff ${1.09 * rx}px, #38bdf8 ${1.17 * rx}px, #1e3a8a ${1.29 * rx}px, #040812 ${1.55 * rx}px)`,
          }}
        />
      )}

      {/* 3. Pinned Stats Section */}
      <StatsSection onLaunchDispatch={onLaunchDispatch} onScrollTo={handleScrollTo} />

      {/* 3.5 Scroll-Scrubbed Storm Corridor Highway Film (zero looping!) */}
      <HighwayScrollBand />

      {/* 4. Services (Cargo Box Packing + Warp + Rotating Boxes Loop) */}
      <ServicesSection onLaunchDispatch={onLaunchDispatch} />
    </div>
  );
};
