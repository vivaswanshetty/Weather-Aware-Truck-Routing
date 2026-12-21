import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';

interface FreightServiceItem {
  id: string;
  code: string;
  titleLines: [string, string];
  arcNotes: string;
  shortDesc: string;
  accentColor: string;
  metricBadge: string;
}

const FREIGHT_SERVICES: FreightServiceItem[] = [
  {
    id: 'weather',
    code: 'SRV-01',
    titleLines: ['WEATHER', 'RADAR'],
    arcNotes: 'Live Radar / NWS Alerts',
    shortDesc: 'Open-Meteo forecasts and live US National Weather Service alert polygons fused onto every highway mile.',
    accentColor: '#38bdf8',
    metricBadge: '48H FORECAST',
  },
  {
    id: 'routing',
    code: 'SRV-02',
    titleLines: ['CORRIDOR', 'ROUTING'],
    arcNotes: '3 Routes / Safety Rank',
    shortDesc: 'Three distinct highway alternatives ranked safety-first across wind, rain, snow, and travel duration.',
    accentColor: '#2f63ff',
    metricBadge: '3 ALTERNATIVES',
  },
  {
    id: 'rollover',
    code: 'SRV-03',
    titleLines: ['LOAD &', 'ROLLOVER'],
    arcNotes: 'Crosswind / Weight Rules',
    shortDesc: 'Dynamic gross-weight escalation (>30k / >40k lb) and perpendicular crosswind scoring for high-profile rigs.',
    accentColor: '#f59e0b',
    metricBadge: 'XWIND PHYSICS',
  },
  {
    id: 'windows',
    code: 'SRV-04',
    titleLines: ['DEPARTURE', 'WINDOWS'],
    arcNotes: '+0h to +24h / Optimal',
    shortDesc: 'Automated multi-hour simulation picks the safest departure window before your truck leaves the yard.',
    accentColor: '#10b981',
    metricBadge: 'BEST SLOT',
  },
  {
    id: 'ops',
    code: 'SRV-05',
    titleLines: ['DISPATCH', 'OPS & HOS'],
    arcNotes: '11h/10h / Driver Brief',
    shortDesc: 'FMCSA rest-break ETAs, multi-stop waypoints, shareable route URLs, and one-click driver briefs.',
    accentColor: '#a78bfa',
    metricBadge: 'FMCSA HOS',
  },
];

const SPOKE_TAGS = [
  { text: 'WEATHER RADAR', a: 18, rf: 105, rn: 255 },
  { text: '3-ROUTE ENGINE', a: 162, rf: 115, rn: 265 },
  { text: 'CROSSWIND PHYSICS', a: -22, rf: 110, rn: 265 },
  { text: 'NWS ALERTS', a: -158, rf: 108, rn: 255 },
  { text: 'HOS REST OPS', a: 88, rf: 120, rn: 245 },
];

interface ServicesSectionProps {
  onLaunchDispatch: () => void;
}

export const ServicesSection: React.FC<ServicesSectionProps> = ({ onLaunchDispatch }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const introVideoRef = useRef<HTMLVideoElement>(null);
  const loopVideoRef = useRef<HTMLVideoElement>(null);

  const [activeIdx, setActiveIdx] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'intro' | 'loop'>('idle');
  const [introProgress, setIntroProgress] = useState(0);

  // Trigger real box-packing + warp intro the moment Services scrolls into view
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setPhase((prev) => {
            if (prev !== 'idle') return prev;
            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (reduced) {
              loopVideoRef.current?.play().catch(() => {});
              return 'loop';
            }
            const iv = introVideoRef.current;
            if (iv) {
              iv.currentTime = 0;
              iv.play().catch(() => {
                loopVideoRef.current?.play().catch(() => {});
                setPhase('loop');
              });
            }
            return 'intro';
          });
        }
      },
      { threshold: 0.25 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Track intro playback progress for spoke tags emerging during warp burst
  useEffect(() => {
    if (phase !== 'intro') return;
    let rafId = 0;
    const tick = () => {
      const iv = introVideoRef.current;
      if (iv && Number.isFinite(iv.duration) && iv.duration > 0) {
        setIntroProgress(Math.min(1, iv.currentTime / iv.duration));
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [phase]);

  // Ensure orbiting boxes video loops smoothly when active
  useEffect(() => {
    if (phase === 'loop') {
      loopVideoRef.current?.play().catch(() => {});
    }
  }, [phase]);

  // Keyboard arrows to cycle services once in the orbiting loop
  useEffect(() => {
    if (phase !== 'loop') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setActiveIdx((i) => (i + 1) % FREIGHT_SERVICES.length);
      if (e.key === 'ArrowLeft') setActiveIdx((i) => (i - 1 + FREIGHT_SERVICES.length) % FREIGHT_SERVICES.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  const enterLoop = () => {
    introVideoRef.current?.pause();
    setIntroProgress(1);
    setPhase('loop');
    loopVideoRef.current?.play().catch(() => {});
  };

  const handleReplay = () => {
    setIntroProgress(0);
    setPhase('intro');
    const iv = introVideoRef.current;
    if (iv) {
      iv.currentTime = 0;
      iv.play().catch(() => enterLoop());
    }
  };

  const N = FREIGHT_SERVICES.length;
  const active = FREIGHT_SERVICES[activeIdx];
  const prev = FREIGHT_SERVICES[(activeIdx - 1 + N) % N];
  const next = FREIGHT_SERVICES[(activeIdx + 1) % N];

  // Straight 3D perspective spoke tags emerging during warp burst (last ~25% of box intro)
  const spokeVis = phase === 'intro' && introProgress > 0.72 && introProgress < 0.99;
  const spokeAlpha = spokeVis
    ? Math.min(1, (introProgress - 0.72) / 0.08) * (1 - Math.max(0, (introProgress - 0.90) / 0.09))
    : 0;
  const spokeExpand = Math.max(0.25, Math.min(1.65, (introProgress - 0.72) / 0.24));

  return (
    <section
      id="services"
      ref={sectionRef}
      className="relative z-[4] w-full h-[100svh] min-h-[600px] overflow-hidden bg-[#040812] text-white"
    >
      {/* Full-bleed Looping Orbiting Boxes Video (real rendered footage from 21.2s -> 30s) */}
      <video
        ref={loopVideoRef}
        src="/videos/spotter-boxes-loop.mp4"
        poster="/videos/spotter-boxes-loop-poster.jpg"
        loop
        muted
        playsInline
        preload="auto"
        className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
      />

      {/* Full-bleed Box Packing + Dive + Warp Intro Video (plays once, then fades seamlessly into orbiting loop) */}
      <video
        ref={introVideoRef}
        src="/videos/spotter-box.mp4"
        poster="/videos/spotter-box-poster.jpg"
        muted
        playsInline
        preload="auto"
        onEnded={enterLoop}
        className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none transition-opacity duration-700"
        style={{
          opacity: phase === 'loop' ? 0 : 1,
        }}
      />

      {/* Soft seamless top & bottom edge fades (ZERO hard divider line!) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-36 z-10 bg-gradient-to-b from-[#040812]/80 via-[#040812]/30 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-56 z-10 bg-gradient-to-t from-[#040812]/95 via-[#040812]/55 to-transparent"
      />

      {/* Floating Header overlaid directly over the video (no solid bar/line!) */}
      <div className="absolute top-0 inset-x-0 z-30 flex items-center justify-between px-6 md:px-12 pt-7">
        <div>
          <div className="font-mono text-[10px] tracking-[0.22em] uppercase text-sky-400">
            Spotter Cargo Suite • {active.code}
          </div>
          <h2 className="font-anton uppercase text-2xl md:text-4xl tracking-[0.02em] text-white leading-none mt-1 drop-shadow-[0_4px_20px_rgba(0,0,0,0.8)]">
            OUR SERVICES
          </h2>
        </div>

        <button
          onClick={phase === 'intro' ? enterLoop : handleReplay}
          className="h-8 px-3.5 rounded-full bg-black/40 hover:bg-[#2f63ff] border border-white/20 font-mono text-[10px] tracking-[0.12em] uppercase text-slate-100 flex items-center gap-1.5 backdrop-blur-md cursor-pointer transition-colors"
        >
          {phase === 'intro' ? (
            <span>Skip Intro →</span>
          ) : (
            <>
              <RotateCcw className="w-3 h-3 text-sky-300" />
              <span>Replay</span>
            </>
          )}
        </button>
      </div>

      {/* 3D Perspective Spoke Tags emerging during warp burst */}
      {spokeAlpha > 0.01 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 overflow-hidden flex items-center justify-center"
          style={{ opacity: spokeAlpha }}
        >
          {SPOKE_TAGS.map((tag) => {
            const rad = (tag.a * Math.PI) / 180;
            const dist = (tag.rf + (tag.rn - tag.rf) * spokeExpand) * 1.15;
            const tx = Math.cos(rad) * dist;
            const ty = -Math.sin(rad) * dist;
            const flip = Math.cos(rad) < 0 ? 180 : 0;
            return (
              <div
                key={tag.text}
                className="absolute px-4 py-1.5 rounded-sm bg-[#061224]/85 border border-sky-400/60 text-sky-100 font-anton tracking-[0.06em] uppercase text-lg md:text-2xl shadow-[0_0_24px_rgba(56,189,248,0.5)] whitespace-nowrap backdrop-blur-sm"
                style={{
                  transform: `translate(${tx}px, ${ty}px) rotate(${-tag.a + flip}deg) scale(${0.7 + spokeExpand * 0.4})`,
                }}
              >
                {tag.text}
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive Overlay (appears smoothly once orbiting boxes loop starts) */}
      {phase === 'loop' && (
        <>
          {/* Curved SVG Arc Labels flanking the glowing orbiting boxes ring */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 728"
            className="hidden md:block pointer-events-none absolute inset-0 z-20 w-full h-full"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <path id="spotterArcLeft" d="M 230 330 Q 370 215 520 220" fill="none" />
              <path id="spotterArcRight" d="M 920 220 Q 1070 215 1210 330" fill="none" />
            </defs>
            <text
              fill="rgba(224,242,254,0.82)"
              fontFamily="Archivo, sans-serif"
              fontWeight="700"
              fontSize="20"
              letterSpacing="1.5"
            >
              <textPath href="#spotterArcLeft" startOffset="50%" textAnchor="middle">
                {prev.arcNotes.toUpperCase()}
              </textPath>
            </text>
            <text
              fill="rgba(224,242,254,0.82)"
              fontFamily="Archivo, sans-serif"
              fontWeight="700"
              fontSize="20"
              letterSpacing="1.5"
            >
              <textPath href="#spotterArcRight" startOffset="50%" textAnchor="middle">
                {next.arcNotes.toUpperCase()}
              </textPath>
            </text>
          </svg>

          {/* Left Pager Dots */}
          <div className="hidden md:flex flex-col gap-3 absolute left-8 top-1/2 -translate-y-1/2 z-30">
            {FREIGHT_SERVICES.map((svc, idx) => {
              const isAct = idx === activeIdx;
              return (
                <button
                  key={svc.id}
                  onClick={() => setActiveIdx(idx)}
                  title={svc.titleLines.join(' ')}
                  className="w-6 h-6 flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`rounded-full transition-all duration-300 ${
                      isAct
                        ? 'w-4 h-4 border-2 border-sky-400 bg-sky-400/25 shadow-[0_0_12px_#38bdf8]'
                        : 'w-2 h-2 border border-white/60 hover:border-sky-300'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Prev / Next Carousel Buttons */}
          <button
            onClick={() => setActiveIdx((activeIdx - 1 + N) % N)}
            aria-label="Previous service"
            className="absolute left-3 md:left-20 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-black/40 hover:bg-[#2f63ff] border border-white/20 flex items-center justify-center backdrop-blur-md cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-4 h-4 text-sky-200" />
          </button>
          <button
            onClick={() => setActiveIdx((activeIdx + 1) % N)}
            aria-label="Next service"
            className="absolute right-3 md:right-10 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-black/40 hover:bg-[#2f63ff] border border-white/20 flex items-center justify-center backdrop-blur-md cursor-pointer transition-colors"
          >
            <ChevronRight className="w-4 h-4 text-sky-200" />
          </button>

          {/* Bottom Floating Active Service Spotlight + CTA (NO solid box border!) */}
          <div className="absolute bottom-0 inset-x-0 z-30 px-6 md:px-12 pb-8 flex flex-col md:flex-row items-center md:items-end justify-between gap-5">
            <div className="max-w-xl text-center md:text-left">
              <div className="flex items-center justify-center md:justify-start gap-2 mb-1.5">
                <span
                  className="px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase text-[#040812]"
                  style={{ backgroundColor: active.accentColor }}
                >
                  {active.metricBadge}
                </span>
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-sky-200">
                  {active.code}
                </span>
              </div>
              <h3 className="font-anton uppercase text-3xl md:text-5xl leading-[0.94] text-white drop-shadow-[0_6px_20px_rgba(0,0,0,0.85)]">
                {active.titleLines.join(' ')}
              </h3>
              <p className="mt-2 font-archivo text-xs md:text-sm text-slate-200/90 leading-relaxed drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
                {active.shortDesc}
              </p>
            </div>

            <div className="flex flex-col items-center gap-2.5 shrink-0">
              <div className="flex md:hidden items-center gap-2">
                {FREIGHT_SERVICES.map((svc, idx) => (
                  <button
                    key={svc.id}
                    onClick={() => setActiveIdx(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === activeIdx ? 'w-6 bg-sky-400' : 'w-2 bg-white/40'
                    }`}
                  />
                ))}
              </div>
              <button
                onClick={onLaunchDispatch}
                className="h-11 px-7 rounded-full bg-[#2f63ff] hover:bg-sky-500 text-white font-archivo font-semibold text-xs tracking-[0.12em] uppercase flex items-center gap-2 shadow-[0_0_32px_rgba(47,99,255,0.55)] transition-all cursor-pointer"
              >
                <span>Launch Live Dispatch</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Subtle intro caption while box packs */}
      {phase === 'intro' && (
        <div className="pointer-events-none absolute bottom-8 inset-x-0 z-30 flex justify-center">
          <span className="font-mono text-[11px] tracking-[0.2em] uppercase text-sky-200/90 px-3.5 py-1.5 rounded-full bg-black/45 backdrop-blur-md border border-white/10">
            {introProgress < 0.72 ? 'Packing Spotter Cargo Suite…' : 'Entering Core Network…'}
          </span>
        </div>
      )}
    </section>
  );
};
