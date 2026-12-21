import React, { useEffect, useRef, useState } from 'react';

interface StatItem {
  target: number;
  decimals: number;
  suffix: string;
  caption: string;
  staticText?: string;
}

const STATS: StatItem[] = [
  { target: 2500, decimals: 0, suffix: '+', caption: 'Routes analyzed per month' },
  { target: 98.2, decimals: 1, suffix: '%', caption: 'Weather-safe arrival rate' },
  { target: 8, decimals: 0, suffix: '+', caption: 'Years in freight telemetry' },
  { target: 60, decimals: 0, suffix: '+', caption: 'US corridors monitored' },
  { target: 24, decimals: 0, suffix: '/7', caption: 'Live NWS & radar tracking', staticText: '24/7' },
];

function formatStat(val: number, decimals: number, suffix: string): string {
  if (decimals > 0) return `${val.toFixed(decimals)}${suffix}`;
  const formatted = Math.round(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
  return `${formatted}${suffix}`;
}

interface StatsSectionProps {
  onLaunchDispatch: () => void;
  onScrollTo: (id: string) => void;
}

export const StatsSection: React.FC<StatsSectionProps> = ({ onLaunchDispatch, onScrollTo }) => {
  const [photoVisible, setPhotoVisible] = useState(false);
  const [headlineVisible, setHeadlineVisible] = useState(false);
  const [counts, setCounts] = useState<string[]>(STATS.map((s) => (s.staticText ? s.staticText : formatStat(0, s.decimals, s.suffix))));
  const [revealed, setRevealed] = useState<boolean[]>(STATS.map(() => false));

  const photoRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const statRefs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setPhotoVisible(true);
      setHeadlineVisible(true);
      setRevealed(STATS.map(() => true));
      setCounts(STATS.map((s) => s.staticText || formatStat(s.target, s.decimals, s.suffix)));
      return;
    }

    const opts = { threshold: 0, rootMargin: '0px 0px -15% 0px' };
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        if (el === photoRef.current) setPhotoVisible(true);
        if (el === headlineRef.current) setHeadlineVisible(true);
        const idx = statRefs.current.indexOf(el as HTMLLIElement);
        if (idx >= 0) {
          setRevealed((prev) => (prev[idx] ? prev : prev.map((v, i) => (i === idx ? true : v))));
          const stat = STATS[idx];
          if (!stat.staticText) {
            const start = performance.now();
            const dur = 1500;
            const tick = (now: number) => {
              const k = Math.min(1, (now - start) / dur);
              const eased = 1 - Math.pow(1 - k, 3);
              setCounts((prev) =>
                prev.map((v, i) => (i === idx ? formatStat(stat.target * eased, stat.decimals, stat.suffix) : v))
              );
              if (k < 1) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }
          obs.unobserve(el);
        }
      });
    }, opts);

    if (photoRef.current) obs.observe(photoRef.current);
    if (headlineRef.current) obs.observe(headlineRef.current);
    statRefs.current.forEach((el) => el && obs.observe(el));

    return () => obs.disconnect();
  }, []);

  return (
    <section
      id="about"
      className="relative z-[3] w-full bg-transparent text-slate-100"
    >
      {/* Solid dark base fades in gracefully under the rising horizon glow */}
      <div className="bg-gradient-to-b from-transparent via-[#040812]/90 to-[#040812]">
        <div className="max-w-[1440px] mx-auto px-6 md:px-16 py-20 lg:py-0 lg:grid lg:grid-cols-12 lg:gap-12">
          {/* Pinned Left Column: Aerial Night Port Crane Photo + 4-Line Condensed Headline */}
          <div className="lg:col-span-5 lg:sticky lg:top-16 lg:self-start lg:py-20">
            <div
              ref={photoRef}
              className="relative w-full aspect-[440/246] rounded-lg overflow-hidden bg-[#0b2230] border border-white/10 shadow-2xl"
              style={{
                clipPath: photoVisible ? 'inset(0 0 0 0)' : 'inset(100% 0 0 0)',
                transition: 'clip-path 1.1s cubic-bezier(.7,0,.2,1)',
              }}
            >
              <img
                src="/images/spotter-port-crane.jpg"
                alt="Night aerial container port with illuminated gantry cranes"
                className="w-full h-full object-cover"
                style={{
                  transform: photoVisible ? 'scale(1)' : 'scale(1.12)',
                  transition: 'transform 1.6s cubic-bezier(.2,.7,.2,1)',
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-tr from-[#040812]/50 via-transparent to-sky-500/10 pointer-events-none" />
            </div>

            <h2
              ref={headlineRef}
              className="mt-10 font-anton uppercase text-[clamp(3.2rem,6.8vw,6.1rem)] leading-[0.98] tracking-[0.015em] text-white"
            >
              {['WE MOVE', 'FREIGHT.', 'WE OWN', 'THE OUTCOME.'].map((line, i) => (
                <span
                  key={line}
                  className={`block whitespace-nowrap ${headlineVisible ? 'kv-glitch-in' : 'opacity-0'}`}
                  style={{ animationDelay: `${i * 120}ms` }}
                >
                  {line}
                </span>
              ))}
            </h2>
          </div>

          {/* Right Scrolling Column: Intro + 5 Counting Stats */}
          <div className="lg:col-span-7 mt-12 lg:mt-0 lg:py-24 lg:pl-12">
            <div className="max-w-[480px] space-y-5 font-archivo text-[16px] md:text-[18px] leading-[1.42] text-slate-400">
              <p>
                With every routing, weather, and risk signal under one roof, your freight moves the way your schedule demands.
              </p>
              <p>
                From crosswind rollover thresholds to live NWS severe weather polygons and HOS rest planning, Spotter brings real-time dispatch clarity to every US lane.
              </p>
              <div className="pt-2 flex items-center gap-6 font-archivo text-[15px]">
                <button
                  onClick={() => onScrollTo('services')}
                  className="text-white underline underline-offset-[0.28em] decoration-sky-400/70 hover:text-sky-400 transition-colors cursor-pointer"
                >
                  Our services
                </button>
                <button
                  onClick={onLaunchDispatch}
                  className="text-white underline underline-offset-[0.28em] decoration-sky-400/70 hover:text-sky-400 transition-colors cursor-pointer"
                >
                  Open live dispatch
                </button>
              </div>
            </div>

            <ul className="mt-16 lg:mt-24 max-w-[460px] lg:ml-auto">
              {STATS.map((stat, i) => (
                <li
                  key={stat.caption}
                  ref={(el) => { statRefs.current[i] = el; }}
                  className="relative py-8"
                  style={{
                    opacity: revealed[i] ? 1 : 0,
                    transform: revealed[i] ? 'translateY(0)' : 'translateY(14px)',
                    transition: 'opacity 0.7s ease, transform 0.7s cubic-bezier(.2,.7,.2,1)',
                  }}
                >
                  {i > 0 && (
                    <span
                      aria-hidden="true"
                      className="block absolute top-0 left-0 right-0 h-px bg-white/15 origin-left"
                      style={{
                        transform: revealed[i] ? 'scaleX(1)' : 'scaleX(0)',
                        transition: 'transform 0.9s cubic-bezier(.7,0,.2,1) 60ms',
                      }}
                    />
                  )}
                  <div className="font-anton text-[clamp(3.6rem,5.8vw,5.2rem)] leading-none tabular-nums text-transparent bg-clip-text bg-gradient-to-r from-[#38bdf8] to-[#2f63ff]">
                    {counts[i]}
                  </div>
                  <div className="mt-2 font-archivo text-[15px] md:text-[17px] text-slate-400">
                    {stat.caption}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
