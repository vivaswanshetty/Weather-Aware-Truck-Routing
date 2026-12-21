import React, { useEffect, useRef, useState } from 'react';
import { Plane, Ship, FileCheck2, Warehouse, Construction } from 'lucide-react';

const SERVICE_CARDS = [
  {
    icon: Plane,
    title: ['WEATHER', 'INTELLIGENCE'],
    body: 'Live Open-Meteo forecasts and NWS active alert polygons fused directly into every corridor mile.',
  },
  {
    icon: Ship,
    title: ['CORRIDOR', 'ROUTING'],
    body: 'Three distinct highway alternatives ranked safety-first across wind, rain, snow, and travel time.',
  },
  {
    icon: FileCheck2,
    title: ['LOAD &', 'ROLLOVER'],
    body: 'Dynamic gross-weight escalation and perpendicular crosswind scoring built for high-profile trailers.',
  },
  {
    icon: Warehouse,
    title: ['DEPARTURE', 'WINDOWS'],
    body: 'Automated +0h to +24h risk simulation finds the safest departure slot with zero extra effort.',
  },
  {
    icon: Construction,
    title: ['DISPATCH', 'OPS & HOS'],
    body: 'FMCSA 11h/10h rest-break ETAs, multi-stop routes, shareable links, and one-click driver briefs.',
  },
];

interface ServicesSectionProps {
  onLaunchDispatch: () => void;
}

export const ServicesSection: React.FC<ServicesSectionProps> = ({ onLaunchDispatch }) => {
  const trackRef = useRef<HTMLElement>(null);
  const [progress, setProgress] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(0);
  const lastScrollRef = useRef({ y: 0, t: performance.now(), smooth: 0 });

  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const total = Math.max(1, track.offsetHeight - window.innerHeight);
      const r = Math.max(0, Math.min(1, -rect.top / total));
      setProgress(r);

      const now = performance.now();
      const dy = Math.abs(window.scrollY - lastScrollRef.current.y);
      const dt = Math.max(0.016, (now - lastScrollRef.current.t) / 1000);
      const instant = Math.min(99, dy / dt / 32);
      const smooth = lastScrollRef.current.smooth + (instant - lastScrollRef.current.smooth) * 0.14;
      lastScrollRef.current = { y: window.scrollY, t: now, smooth };
      setSpeedKmh(Math.round(smooth));
    };

    const loop = () => {
      onScroll();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Horizontal translation for the giant text and cards strip
  const lettersX = 40 - progress * 115; // vw
  const stripX = 52 - progress * 140; // vw (slides cleanly across screen)

  return (
    <section
      id="services"
      ref={trackRef}
      className="relative z-[4] w-full bg-[#040812] text-white"
      style={{ height: '300vh' }}
    >
      <div className="sticky top-0 w-full h-[100svh] overflow-hidden flex flex-col justify-between bg-[#040812]">
        {/* Speed Readout (JetBrains Mono) */}
        <div className="absolute top-6 left-6 md:left-10 z-30 font-mono text-[11px] tracking-[0.14em] text-sky-400">
          {String(speedKmh).padStart(2, '0')} KM/H
        </div>

        {/* Upper Stage: Giant "OUR SERVICES" Letters Behind Sleek Dark Freight Truck */}
        <div className="relative flex-1 flex items-end justify-center overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute bottom-[4%] left-0 whitespace-nowrap font-anton uppercase text-[clamp(8rem,22vw,20rem)] leading-[0.8] text-white/[0.06] pointer-events-none select-none will-change-transform"
            style={{ transform: `translateX(${lettersX}vw)` }}
          >
            OUR SERVICES
          </div>

          <img
            src="/images/spotter-truck.jpg"
            alt="Sleek dark commercial semi-truck hauling a navy container"
            className="relative z-10 w-[88%] max-w-[920px] max-h-[54vh] object-contain object-bottom mix-blend-lighten select-none pointer-events-none"
            style={{
              transform: `scale(${1.06 - progress * 0.08}) translateY(${(1 - progress) * 18}px)`,
            }}
          />

          {/* Subtle cobalt horizon rim line at ground plane */}
          <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-sky-400/50 to-transparent z-20" />
        </div>

        {/* Lower Obsidian Band: Horizontal Scrolling Lead + 5 Service Cards */}
        <div className="relative z-20 bg-[#050914] border-t border-white/10 pt-8 pb-10 md:pt-10 md:pb-12">
          <div
            className="flex items-start gap-12 md:gap-20 pl-6 md:pl-16 pr-24 w-max will-change-transform"
            style={{ transform: `translateX(${Math.max(-68, Math.min(18, stripX))}vw)` }}
          >
            {/* Lead Block */}
            <div className="flex flex-col md:flex-row items-start gap-6 md:gap-12 shrink-0">
              <h2 className="font-anton uppercase text-[clamp(2.4rem,4.4vw,4rem)] leading-[0.96] whitespace-nowrap">
                <span className="block text-white">EVERYTHING YOUR</span>
                <span className="block text-white">FREIGHT NEEDS.</span>
                <span className="block text-transparent bg-clip-text bg-gradient-to-r from-[#38bdf8] to-[#2f63ff]">
                  UNDER ONE GROUP.
                </span>
              </h2>
              <div className="max-w-[260px] space-y-3 font-archivo text-[12.5px] leading-[1.52] text-slate-400">
                <p>
                  From storm avoidance to rollover physics and live NWS advisories, every dispatch decision runs inside one command view.
                </p>
                <p>
                  One network means full visibility from origin to destination — before your truck ever rolls out.
                </p>
              </div>
            </div>

            {/* 5 Service Cards with Cobalt -> White Sweep */}
            {SERVICE_CARDS.map((card, idx) => {
              const Icon = card.icon;
              const sweepStart = 0.08 + idx * 0.14;
              const s = Math.max(0, Math.min(100, ((progress - sweepStart) / 0.24) * 100));
              const textGrad = `linear-gradient(90deg, #f8fafc ${s - 18}%, #38bdf8 ${s}%, rgba(148,163,184,0.35) ${s + 24}%)`;

              return (
                <div
                  key={card.title.join(' ')}
                  className="w-[240px] md:w-[270px] shrink-0 pl-7 border-l border-white/15"
                >
                  <Icon className="w-8 h-8 text-sky-400 mb-5" strokeWidth={1.5} />
                  <h3
                    className="font-anton uppercase text-[24px] md:text-[27px] leading-[1.04] bg-clip-text text-transparent"
                    style={{ backgroundImage: textGrad }}
                  >
                    <span className="block">{card.title[0]}</span>
                    <span className="block">{card.title[1]}</span>
                  </h3>
                  <p className="mt-3 font-archivo text-[12.5px] leading-[1.5] text-slate-400">
                    {card.body}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Bottom Centered Launch CTA Pill */}
          <div className="mt-8 flex justify-center">
            <button
              onClick={onLaunchDispatch}
              className="h-10 px-6 rounded-full border border-sky-400/60 bg-sky-500/10 hover:bg-[#2f63ff] text-sky-200 hover:text-white font-archivo font-medium text-[11px] tracking-[0.14em] uppercase transition-all shadow-[0_0_24px_rgba(47,99,255,0.28)] cursor-pointer"
            >
              Launch Live Dispatch →
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
