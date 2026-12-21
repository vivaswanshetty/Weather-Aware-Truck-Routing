import React, { useEffect, useState } from 'react';
import { GlobeHero } from './GlobeHero';
import { StatsSection } from './StatsSection';
import { WhyUsTrainSection } from './WhyUsTrainSection';
import { ServicesSection } from './ServicesSection';

interface LandingPageProps {
  onLaunchDispatch: () => void;
}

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

      {/* 3.5 Aerial Freight Train "WHY US" Section (watermark-free CloudFront footage) */}
      <WhyUsTrainSection />

      {/* 4. Services (Cargo Box Packing + Warp + Rotating Boxes Loop) */}
      <ServicesSection onLaunchDispatch={onLaunchDispatch} />
    </div>
  );
};
