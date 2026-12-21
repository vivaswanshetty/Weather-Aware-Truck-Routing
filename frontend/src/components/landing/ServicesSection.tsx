import React, { useEffect, useRef, useState, useCallback } from 'react';
import { RotateCcw, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { CargoRingCarousel, FREIGHT_SERVICES } from './CargoRingCarousel';

interface ServicesSectionProps {
  onLaunchDispatch: () => void;
}

export const ServicesSection: React.FC<ServicesSectionProps> = ({ onLaunchDispatch }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [introDone, setIntroDone] = useState(false);
  const [replayToken, setReplayToken] = useState(0);
  const [isInView, setIsInView] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setIsInView(true);
      },
      { threshold: 0.25 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const handleIntroComplete = useCallback(() => {
    setIntroDone(true);
  }, []);

  const handleReplay = () => {
    setIntroDone(false);
    setReplayToken((n) => n + 1);
  };

  const N = FREIGHT_SERVICES.length;
  const active = FREIGHT_SERVICES[activeIdx];
  const prev = FREIGHT_SERVICES[(activeIdx - 1 + N) % N];
  const next = FREIGHT_SERVICES[(activeIdx + 1) % N];

  return (
    <section
      id="services"
      ref={sectionRef}
      className="relative z-[4] w-full min-h-[100svh] h-[100svh] overflow-hidden bg-[#040812] text-white flex flex-col justify-between"
    >
      {/* Atmospheric Cobalt & Sky Studio Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          background:
            'radial-gradient(68% 60% at 50% 48%, rgba(47,99,255,0.22) 0%, rgba(56,189,248,0.08) 40%, rgba(4,8,18,0) 78%)',
        }}
      />

      {/* Top Header Strip */}
      <div className="relative z-20 flex items-center justify-between px-6 md:px-12 pt-7">
        <div>
          <div className="font-mono text-[10px] tracking-[0.22em] uppercase text-sky-400">
            Spotter Cargo Suite • {active.code}
          </div>
          <h2 className="font-anton uppercase text-2xl md:text-4xl tracking-[0.02em] text-white leading-none mt-1">
            OUR SERVICES
          </h2>
        </div>

        <button
          onClick={handleReplay}
          className="h-8 px-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/15 font-mono text-[10px] tracking-[0.12em] uppercase text-slate-200 flex items-center gap-1.5 backdrop-blur-md cursor-pointer transition-colors"
          title="Replay cargo crate packing intro"
        >
          <RotateCcw className="w-3 h-3 text-sky-400" />
          <span>Replay Crate</span>
        </button>
      </div>

      {/* Main 3D Stage: Luggage Box Packing Intro → Interactive 3D Ring Carousel */}
      <div className="relative z-10 flex-1 w-full min-h-0">
        <CargoRingCarousel
          activeIdx={activeIdx}
          onActiveChange={setActiveIdx}
          introDone={introDone}
          onIntroComplete={handleIntroComplete}
          replayToken={replayToken}
          isInView={isInView}
        />

        {/* Curved SVG Arc Labels (Oat & Ember signature!) */}
        {introDone && (
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 728"
            className="hidden md:block pointer-events-none absolute inset-0 w-full h-full"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <path id="spotterArcLeft" d="M 300 320 Q 430 220 560 225" fill="none" />
              <path id="spotterArcRight" d="M 880 225 Q 1010 220 1140 320" fill="none" />
            </defs>
            <text
              fill="rgba(226,232,240,0.72)"
              fontFamily="Archivo, sans-serif"
              fontWeight="700"
              fontSize="21"
              letterSpacing="1"
            >
              <textPath href="#spotterArcLeft" startOffset="50%" textAnchor="middle">
                {prev.arcNotes.toUpperCase()}
              </textPath>
            </text>
            <text
              fill="rgba(226,232,240,0.72)"
              fontFamily="Archivo, sans-serif"
              fontWeight="700"
              fontSize="21"
              letterSpacing="1"
            >
              <textPath href="#spotterArcRight" startOffset="50%" textAnchor="middle">
                {next.arcNotes.toUpperCase()}
              </textPath>
            </text>
          </svg>
        )}

        {/* Left Pager Dots (Oat & Ember style) */}
        {introDone && (
          <div className="hidden md:flex flex-col gap-3 absolute left-8 top-1/2 -translate-y-1/2 z-20">
            {FREIGHT_SERVICES.map((svc, idx) => {
              const isAct = idx === activeIdx;
              return (
                <button
                  key={svc.id}
                  onClick={() => setActiveIdx(idx)}
                  title={`${svc.titleLines.join(' ')}`}
                  className="w-6 h-6 flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`rounded-full transition-all duration-300 ${
                      isAct
                        ? 'w-4 h-4 border-2 border-sky-400 bg-sky-400/20 shadow-[0_0_12px_#38bdf8]'
                        : 'w-2 h-2 border border-white/50 hover:border-sky-300'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        )}

        {/* Subtle Prev / Next Buttons */}
        {introDone && (
          <>
            <button
              onClick={() => setActiveIdx((activeIdx - 1 + N) % N)}
              aria-label="Previous service"
              className="absolute left-3 md:left-20 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 border border-white/15 flex items-center justify-center backdrop-blur-md cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4 text-sky-300" />
            </button>
            <button
              onClick={() => setActiveIdx((activeIdx + 1) % N)}
              aria-label="Next service"
              className="absolute right-3 md:right-10 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 border border-white/15 flex items-center justify-center backdrop-blur-md cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4 text-sky-300" />
            </button>
          </>
        )}
      </div>

      {/* Bottom Active Service Info + Mobile Pager + Glowing CTA */}
      <div className="relative z-20 px-6 md:px-12 pb-7 pt-2 flex flex-col md:flex-row items-center justify-between gap-4 border-t border-white/10 bg-[#040812]/80 backdrop-blur-md">
        <div className="max-w-xl text-center md:text-left">
          <div className="flex items-center justify-center md:justify-start gap-2 mb-1">
            <span
              className="px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase text-[#040812]"
              style={{ backgroundColor: active.accentColor }}
            >
              {active.metricBadge}
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-slate-300">
              {active.titleLines.join(' ')}
            </span>
          </div>
          <p className="font-archivo text-xs md:text-sm text-slate-300/85 leading-relaxed">
            {active.shortDesc}
          </p>
        </div>

        <div className="flex flex-col items-center gap-2 shrink-0">
          {/* Mobile pager dots */}
          <div className="flex md:hidden items-center gap-2">
            {FREIGHT_SERVICES.map((svc, idx) => (
              <button
                key={svc.id}
                onClick={() => setActiveIdx(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === activeIdx ? 'w-6 bg-sky-400' : 'w-2 bg-white/30'
                }`}
              />
            ))}
          </div>
          <button
            onClick={onLaunchDispatch}
            className="h-11 px-7 rounded-full bg-[#2f63ff] hover:bg-sky-500 text-white font-archivo font-semibold text-xs tracking-[0.12em] uppercase flex items-center gap-2 shadow-[0_0_28px_rgba(47,99,255,0.45)] transition-all cursor-pointer"
          >
            <span>Launch Live Dispatch</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
};
