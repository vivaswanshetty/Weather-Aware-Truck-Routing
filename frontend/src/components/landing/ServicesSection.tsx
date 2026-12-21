import React, { useEffect, useRef, useState } from 'react';
import { CloudLightning, Route, Scale, Clock, BedDouble } from 'lucide-react';

const VIDEO_1080 =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/409763c0-95f4-49d3-a601-dc564d55072b.mp4';
const VIDEO_720 =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/b3718419-7a0a-478d-bfb0-0ff8bef7f3f7.mp4';
const VIDEO_POSTER =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/2307e4bf-be39-42b4-b579-e168aeccabf0.jpg';

const SERVICE_CARDS = [
  {
    icon: CloudLightning,
    title: ['WEATHER', 'INTELLIGENCE'],
    body: 'Live Open-Meteo forecasts and NWS active alert polygons fused directly into every corridor mile.',
  },
  {
    icon: Route,
    title: ['CORRIDOR', 'ROUTING'],
    body: 'Three distinct highway alternatives ranked safety-first across wind, rain, snow, and travel time.',
  },
  {
    icon: Scale,
    title: ['LOAD &', 'ROLLOVER'],
    body: 'Dynamic gross-weight escalation and perpendicular crosswind scoring built for high-profile trailers.',
  },
  {
    icon: Clock,
    title: ['DEPARTURE', 'WINDOWS'],
    body: 'Automated +0h to +24h risk simulation finds the safest departure slot with zero extra effort.',
  },
  {
    icon: BedDouble,
    title: ['DISPATCH', 'OPS & HOS'],
    body: 'FMCSA 11h/10h rest-break ETAs, multi-stop routes, shareable links, and one-click driver briefs.',
  },
];

interface ServicesSectionProps {
  onLaunchDispatch: () => void;
}

export const ServicesSection: React.FC<ServicesSectionProps> = ({ onLaunchDispatch }) => {
  const trackRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const lettersRef = useRef<HTMLDivElement>(null);

  const [settled, setSettled] = useState(false);
  const [stripProgress, setStripProgress] = useState(0);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [videoBox, setVideoBox] = useState({ left: 0, top: 0, width: 1920, height: 1080, edgePx: 484 });
  const [trackHeightPx, setTrackHeightPx] = useState<number | undefined>(undefined);
  const [isMobileSrc] = useState(() => (typeof window !== 'undefined' ? window.innerWidth <= 900 : false));

  useEffect(() => {
    const video = videoRef.current;
    const track = trackRef.current;
    const strip = stripRef.current;
    const letters = lettersRef.current;
    if (!video || !track) return;

    let rafId = 0;
    let curTime = 0;
    let targetTime = 0;
    let lastY = window.scrollY;
    let lastT = performance.now();
    let smoothSpeed = 0;
    let aScreens = 2.4;
    let bScreens = 1.8;

    const layout = () => {
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const vh = document.documentElement.clientHeight || window.innerHeight;
      const isPhone = vw <= 768 || vw <= vh;

      let left = 0;
      let top = 0;
      let width = vw;
      let height = vh;

      if (isPhone) {
        width = vw * 1.55;
        height = (width * 1080) / 1920;
        left = vw * 0.5 - width * 0.4;
        top = vh * 0.36 - height * 0.448;
      } else {
        const s = Math.max(vw / 1920, vh / 1080);
        width = 1920 * s;
        height = 1080 * s;
        left = (vw - width) / 2;
        top = (vh - height) / 2;
      }

      const edgePx = top + 0.448 * height;
      setVideoBox({ left, top, width, height, edgePx });

      const stripW = strip?.scrollWidth || vw * 1.8;
      aScreens = 2.4;
      bScreens = Math.max(1.4, ((stripW + 0.45 * vw) / vw) * 1.1);
      setTrackHeightPx(Math.round((1 + aScreens + bScreens) * vh));
    };

    layout();
    window.addEventListener('resize', layout);

    const trySeek = () => {
      if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return;
      if (!video.seeking && Math.abs(video.currentTime - curTime) > 1 / 60) {
        try {
          video.currentTime = curTime;
        } catch {
          // Ignore seek errors before metadata finishes
        }
      }
    };

    const onSeeked = () => {
      if (Math.abs(video.currentTime - curTime) > 1 / 60) {
        trySeek();
      }
    };
    video.addEventListener('seeked', onSeeked);

    const loop = (now: number) => {
      const vh = document.documentElement.clientHeight || window.innerHeight;
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const trackTop = track.getBoundingClientRect().top + window.scrollY;
      const scrollY = window.scrollY;

      // Scrub video across A screens (reach-stacker loads container onto black truck & pulls back)
      const q = Math.max(0, Math.min(1, (scrollY - trackTop) / (aScreens * vh)));
      if (Number.isFinite(video.duration) && video.duration > 0) {
        targetTime = q * Math.max(0, video.duration - 1 / 48);
        curTime += (targetTime - curTime) * 0.2;
        trySeek();
      }

      setSettled(q >= 0.92);

      // Horizontal slide for giant "OUR SERVICES" letters & dark service strip
      const r = Math.max(0, Math.min(1, (scrollY - trackTop - aScreens * vh) / (bScreens * vh)));
      setStripProgress(r);

      if (strip) {
        const stripW = strip.scrollWidth || vw * 1.8;
        const tx = vw - r * (stripW + 0.45 * vw);
        strip.style.transform = `translateX(${tx}px)`;
      }
      if (letters) {
        const lw = letters.scrollWidth || vw * 1.4;
        const lx = vw - r * (lw + vw);
        letters.style.transform = `translateX(${lx}px)`;
      }

      // Live smoothed KM/H scroll-speed readout
      const dt = Math.max(0.016, (now - lastT) / 1000);
      const dy = Math.abs(scrollY - lastY);
      const instant = Math.min(99, dy / dt / 32);
      smoothSpeed += (instant - smoothSpeed) * 0.1;
      lastY = scrollY;
      lastT = now;
      setSpeedKmh(Math.round(smoothSpeed));

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', layout);
      video.removeEventListener('seeked', onSeeked);
    };
  }, []);

  const stripTop = videoBox.edgePx;

  return (
    <section
      id="services"
      ref={trackRef}
      className="relative z-[4] w-full bg-[#040812]"
      style={{ height: trackHeightPx ? `${trackHeightPx}px` : '520vh' }}
    >
      <div
        className="sticky top-0 w-full h-[100svh] overflow-hidden"
        style={{
          background: `linear-gradient(to bottom, #ffffff 0%, #ffffff ${Math.max(40, Math.min(92, (videoBox.edgePx / (typeof window !== 'undefined' ? window.innerHeight : 900)) * 100 + 40))}%, #0a0f18 100%)`,
        }}
      >
        {/* Subtle dark-to-white top seam blend coming from StatsSection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-20 z-[5] bg-gradient-to-b from-[#040812]/80 via-[#040812]/25 to-transparent"
        />

        {/* Layer 1: REAL Scrubbed Reach-Stacker / Crane Loading Black Truck Video */}
        <video
          ref={videoRef}
          src={isMobileSrc ? VIDEO_720 : VIDEO_1080}
          poster={VIDEO_POSTER}
          muted
          playsInline
          preload="auto"
          className="absolute pointer-events-none select-none z-[1]"
          style={{
            left: `${videoBox.left}px`,
            top: `${videoBox.top}px`,
            width: `${videoBox.width}px`,
            height: `${videoBox.height}px`,
            objectFit: 'cover',
          }}
        />

        {/* Layer 2: Giant "OUR SERVICES" letters sliding BEHIND the crane, container & truck (mix-blend-mode: darken) */}
        <div
          ref={lettersRef}
          aria-hidden="true"
          className="absolute left-0 z-[2] whitespace-nowrap font-anton uppercase leading-[0.8] text-[#e2e8f0] pointer-events-none select-none will-change-transform"
          style={{
            top: `${Math.max(12, videoBox.edgePx - Math.min(264, (typeof window !== 'undefined' ? window.innerHeight : 900) * 0.28))}px`,
            fontSize: 'clamp(7rem, 22vw, 20.5rem)',
            mixBlendMode: 'darken',
          }}
        >
          OUR SERVICES
        </div>

        {/* Layer 3: Scroll-speed KM/H Readout */}
        <div
          className="absolute top-6 left-6 md:left-10 z-[10] font-mono text-[11px] font-semibold tracking-[0.1em] text-[#0b1220] px-2.5 py-1 rounded-full bg-white/75 backdrop-blur-md border border-slate-900/10 transition-opacity duration-500"
          style={{ opacity: settled ? 1 : 0 }}
        >
          {String(speedKmh).padStart(2, '0')} KM/H
        </div>

        {/* Layer 4: Dark Band Overlay with Lead + 5 Service Cards + Launch CTA */}
        <div
          className="absolute left-0 right-0 bottom-0 z-[6] bg-[#0a0f18] text-white overflow-hidden transition-opacity duration-500"
          style={{
            top: `${stripTop}px`,
            opacity: settled ? 1 : Math.max(0, (stripProgress - 0.001) * 10),
            pointerEvents: settled ? 'auto' : 'none',
          }}
        >
          {/* Subtle cobalt rim along ground edge */}
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-400/70 to-transparent" />

          <div
            ref={stripRef}
            className="absolute top-8 md:top-14 left-0 flex items-start gap-14 md:gap-24 pr-16 w-max will-change-transform"
          >
            {/* Lead Block */}
            <div className="flex flex-col md:flex-row items-start gap-6 md:gap-12 shrink-0">
              <h2 className="font-anton uppercase text-[clamp(2.3rem,4.3vw,3.9rem)] leading-[0.96] whitespace-nowrap">
                <span className="block text-white">EVERYTHING YOUR</span>
                <span className="block text-white">FREIGHT NEEDS.</span>
                <span className="block text-transparent bg-clip-text bg-gradient-to-r from-[#38bdf8] to-[#2f63ff]">
                  UNDER ONE ROOF.
                </span>
              </h2>
              <div className="max-w-[260px] space-y-3 font-archivo text-[12.5px] leading-[1.52] text-slate-300/75">
                <p>
                  From storm avoidance to rollover physics and live NWS advisories, every dispatch decision runs inside one command view.
                </p>
                <p>
                  One network means full visibility from origin to destination — before your truck ever rolls out.
                </p>
              </div>
            </div>

            {/* 5 Service Cards with Cobalt/Sky -> White Sweep */}
            {SERVICE_CARDS.map((card, idx) => {
              const Icon = card.icon;
              const start = 0.04 + idx * 0.14;
              const s = Math.max(-20, Math.min(130, ((stripProgress - start) / 0.28) * 120));
              const textGrad = `linear-gradient(90deg, #ffffff ${s - 28}%, #38bdf8 ${s - 2}%, rgba(148,163,184,0.35) ${s + 24}%)`;

              return (
                <div
                  key={card.title.join(' ')}
                  className={`w-[240px] md:w-[270px] shrink-0 ${
                    idx > 0 ? 'pl-7 border-l border-white/15' : ''
                  }`}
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
          <div className="absolute inset-x-0 bottom-7 md:bottom-9 flex justify-center">
            <button
              onClick={onLaunchDispatch}
              className={`h-10 px-7 rounded-full border border-sky-400/70 bg-sky-500/10 hover:bg-[#2f63ff] text-sky-100 hover:text-white font-archivo font-medium text-[11px] tracking-[0.14em] uppercase transition-all duration-500 shadow-[0_0_24px_rgba(47,99,255,0.35)] cursor-pointer ${
                settled ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
              }`}
            >
              Launch Live Dispatch →
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
