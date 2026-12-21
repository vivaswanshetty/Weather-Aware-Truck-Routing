import React, { useEffect, useRef } from 'react';
import { LAND_DOTS } from '../../data/landDots';

interface Pin {
  name: string;
  lat: number;
  lon: number;
}

const PINS: Pin[] = [
  { name: 'Chicago', lat: 41.88, lon: -87.63 },
  { name: 'New York', lat: 40.71, lon: -74.01 },
  { name: 'Rotterdam', lat: 51.92, lon: 4.48 },
  { name: 'Lagos', lat: 6.45, lon: 3.39 },
  { name: 'Santos', lat: -23.96, lon: -46.33 },
];

const ARCS: [number, number][] = [
  [0, 1], // Chicago -> New York
  [1, 2], // New York -> Rotterdam
  [2, 3], // Rotterdam -> Lagos
  [2, 4], // Rotterdam -> Santos
  [3, 4], // Lagos -> Santos
];

function toVec(latDeg: number, lonDeg: number): [number, number, number] {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
}

const DOT_VECS: [number, number, number][] = [];
for (let i = 0; i < LAND_DOTS.length; i += 2) {
  DOT_VECS.push(toVec(LAND_DOTS[i + 1] / 10, LAND_DOTS[i] / 10));
}

const PIN_VECS = PINS.map((p) => toVec(p.lat, p.lon));

function buildArc(a: [number, number, number], b: [number, number, number], steps = 56) {
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const omega = Math.acos(dot);
  const sinO = Math.sin(omega) || 1e-6;
  const liftMax = 0.07 + 0.36 * (omega / Math.PI);
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const w1 = Math.sin((1 - t) * omega) / sinO;
    const w2 = Math.sin(t * omega) / sinO;
    const r = 1 + liftMax * Math.sin(Math.PI * t);
    pts.push([
      (w1 * a[0] + w2 * b[0]) * r,
      (w1 * a[1] + w2 * b[1]) * r,
      (w1 * a[2] + w2 * b[2]) * r,
    ]);
  }
  return pts;
}

const ARC_PTS = ARCS.map(([i, j]) => buildArc(PIN_VECS[i], PIN_VECS[j]));

const TILT = (9 * Math.PI) / 180;
const COS_T = Math.cos(TILT);
const SIN_T = Math.sin(TILT);

function project(v: [number, number, number], cosL: number, sinL: number): [number, number, number] {
  const x1 = v[0] * cosL + v[2] * sinL;
  const z1 = -v[0] * sinL + v[2] * cosL;
  const y2 = v[1] * COS_T - z1 * SIN_T;
  const z2 = v[1] * SIN_T + z1 * COS_T;
  return [x1, y2, z2];
}

interface GlobeHeroProps {
  edgeProgress: number; // e from horizon glow (1.18 -> negative)
  onLaunchDispatch: () => void;
  onScrollTo: (id: string) => void;
}

export const GlobeHero: React.FC<GlobeHeroProps> = ({ edgeProgress, onLaunchDispatch, onScrollTo }) => {
  const [globeMode, setGlobeMode] = React.useState<'dots' | 'earth'>('earth');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startTimeRef = useRef<number>(performance.now());
  const edgeRef = useRef<number>(edgeProgress);
  edgeRef.current = edgeProgress;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    const draw = (now: number) => {
      const e = edgeRef.current;
      if (e < -0.1) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const vw = rect.width;
      const vh = rect.height;
      if (vw <= 0 || vh <= 0) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const targetW = Math.round(vw * dpr);
      const targetH = Math.round(vh * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      const t = (now - startTimeRef.current) / 1000;
      const introAlpha = reduced ? 1 : 1 - Math.pow(1 - Math.min(1, t / 1.1), 3);
      const scrollDim = 0.42 + 0.58 * Math.max(0, Math.min(1, e / 0.7));
      ctx.globalAlpha = introAlpha * scrollDim;

      const isPort = vw <= vh;
      const uv = isPort ? Math.max(0.55, (1.18 * vw) / 820) : Math.max(vw / 1440, vh / 900);
      const cx = isPort ? vw * 0.56 : vw - 1440 * uv + 1140 * uv;
      const cy = isPort ? vh * 0.54 : Math.min(0, (vh - 900 * uv) / 2) + 520 * uv;
      const R = 395 * uv;

      // 1. Outer cobalt/sky atmospheric haze hugging the dark Earth
      const haze = ctx.createRadialGradient(cx - 0.05 * R, cy + 0.08 * R, 0.88 * R, cx, cy, 1.52 * R);
      haze.addColorStop(0, 'rgba(47, 99, 255, 0.55)');
      haze.addColorStop(0.16, 'rgba(56, 189, 248, 0.26)');
      haze.addColorStop(0.45, 'rgba(47, 99, 255, 0.12)');
      haze.addColorStop(1, 'rgba(4, 8, 18, 0)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, vw, vh);

      // 2. Dark obsidian sphere body
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      const bodyGrad = ctx.createRadialGradient(cx + 0.28 * R, cy - 0.38 * R, 0.05 * R, cx + 0.08 * R, cy - 0.1 * R, 1.25 * R);
      bodyGrad.addColorStop(0, '#0e2240');
      bodyGrad.addColorStop(0.48, '#081428');
      bodyGrad.addColorStop(0.84, '#050b16');
      bodyGrad.addColorStop(1, '#02050c');
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.clip();

      // 3. Inner limb glow (cobalt + cyan)
      const limb = ctx.createRadialGradient(cx, cy, 0.72 * R, cx, cy, R);
      limb.addColorStop(0, 'rgba(47, 99, 255, 0)');
      limb.addColorStop(0.75, 'rgba(47, 99, 255, 0.14)');
      limb.addColorStop(1, 'rgba(56, 189, 248, 0.52)');
      ctx.fillStyle = limb;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

      // View rotation (real Earth left-to-right drift, starts centered on Atlantic / US)
      const viewLon = ((-46 - (reduced ? 0 : t * 2.8)) * Math.PI) / 180;
      const cosL = Math.cos(viewLon);
      const sinL = Math.sin(viewLon);

      // 4. Staggered real-Earth land dots in 5 depth buckets
      const buckets: Path2D[] = [new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D()];
      const baseDotR = Math.max(0.9, 1.75 * uv);
      for (let i = 0; i < DOT_VECS.length; i++) {
        const [x, y, z] = project(DOT_VECS[i], cosL, sinL);
        if (z <= 0.02) continue;
        const r = baseDotR * (0.5 + 0.5 * Math.sqrt(z));
        const b = Math.min(4, Math.floor(z * 5.5));
        const sx = cx + R * x;
        const sy = cy - R * y;
        buckets[b].moveTo(sx + r, sy);
        buckets[b].arc(sx, sy, r, 0, Math.PI * 2);
      }

      for (let b = 0; b < 5; b++) {
        ctx.fillStyle =
          b >= 3
            ? `rgba(125, 211, 252, ${0.32 + b * 0.13})`
            : `rgba(148, 163, 184, ${0.14 + b * 0.14})`;
        ctx.fill(buckets[b]);
      }

      ctx.restore();

      // 5. Crisp orbital rim stroke & specular highlight arc
      ctx.lineWidth = Math.max(1, 1.4 * uv);
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, R - 0.8, -2.4, -0.3);
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.stroke();

      // 6. Raised great-circle cobalt/cyan route arcs + traveling light packet
      ARC_PTS.forEach((pts, idx) => {
        const prog = reduced ? 1 : Math.max(0, Math.min(1, (t - (0.9 + idx * 0.18)) / 1.1));
        if (prog <= 0) return;
        const maxIdx = Math.floor(prog * (pts.length - 1));
        ctx.beginPath();
        let started = false;
        for (let k = 0; k <= maxIdx; k++) {
          const [x, y, z] = project(pts[k], cosL, sinL);
          const visible = z > 0 || x * x + y * y > 1.0;
          if (!visible) {
            started = false;
            continue;
          }
          const sx = cx + R * x;
          const sy = cy - R * y;
          if (!started) {
            ctx.moveTo(sx, sy);
            started = true;
          } else {
            ctx.lineTo(sx, sy);
          }
        }
        ctx.lineWidth = Math.max(1.2, 1.45 * uv);
        ctx.strokeStyle = idx < 2 ? 'rgba(56, 189, 248, 0.92)' : 'rgba(47, 99, 255, 0.85)';
        ctx.shadowColor = idx < 2 ? 'rgba(56, 189, 248, 0.7)' : 'rgba(47, 99, 255, 0.7)';
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Animated pulse photon traveling along the drawn arc
        if (!reduced && prog >= 1) {
          const pIdx = Math.floor(((t * 0.35 + idx * 0.27) % 1) * (pts.length - 1));
          const [px, py, pz] = project(pts[pIdx], cosL, sinL);
          if (pz > 0 || px * px + py * py > 1.0) {
            ctx.beginPath();
            ctx.arc(cx + R * px, cy - R * py, Math.max(2.2, 3.0 * uv), 0, Math.PI * 2);
            ctx.fillStyle = '#e0f2fe';
            ctx.shadowColor = '#38bdf8';
            ctx.shadowBlur = 12;
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        }
      });

      // 7. Freight hub pins & mono city labels
      const labelSize = isPort ? Math.max(9.5, 11.5 * uv) : 12 * uv;
      ctx.font = `500 ${labelSize}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      PIN_VECS.forEach((pv, i) => {
        const pinProg = reduced ? 1 : Math.max(0, Math.min(1, (t - (0.75 + i * 0.14)) / 0.6));
        const [x, y, z] = project(pv, cosL, sinL);
        if (z <= 0.04 || pinProg <= 0) return;
        const alpha = Math.min(1, z * 4.5) * pinProg * introAlpha * scrollDim;
        const sx = cx + R * x;
        const sy = cy - R * y;
        const pr = Math.max(3, 4.4 * uv);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(sx, sy, pr, 0, Math.PI * 2);
        ctx.fillStyle = i < 2 ? '#38bdf8' : '#2f63ff';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.shadowColor = 'rgba(0,0,0,0.9)';
        ctx.shadowBlur = 6;
        ctx.fillText(PINS[i].name.toUpperCase(), sx, sy - pr - 6);
        ctx.restore();
      });

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Scroll-driven glitch-out wipe & copy lift as horizon glow rises
  const k = Math.max(0, Math.min(1, (0.95 - edgeProgress) / 0.42));
  const navAlpha = 1 - Math.max(0, Math.min(1, (0.85 - edgeProgress) / 0.4));
  const j = k > 0 && k < 1 ? (((Math.floor(k * 16) * 9301 + 49297) % 233280) / 233280 - 0.5) : 0;

  return (
    <section
      id="top"
      className="relative w-full h-[100svh] overflow-hidden bg-[#040812] text-slate-100 select-none"
      style={{
        position: edgeProgress < -0.06 ? 'fixed' : 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1,
        visibility: edgeProgress < -0.06 ? 'hidden' : 'visible',
      }}
    >
      {/* Subtle deep-space grid atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(148,163,184,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.4) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      {/* Real Earth Orbital View OR Live 3D Rotating Dotted Globe Canvas */}
      {globeMode === 'earth' ? (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none overflow-hidden transition-opacity duration-500"
          style={{ opacity: 0.45 + 0.55 * Math.max(0, Math.min(1, edgeProgress / 0.7)) }}
        >
          <img
            src="/images/spotter-earth.jpg"
            alt="Real planet Earth from orbit showing North America city lights and storm swirls"
            className="absolute right-[-12vw] md:right-[-4vw] top-1/2 -translate-y-1/2 w-[110vw] md:w-[68vw] max-w-[980px] aspect-square object-contain mix-blend-lighten select-none"
          />
        </div>
      ) : null}
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 w-full h-full pointer-events-none transition-opacity duration-500 ${
          globeMode === 'dots' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Hero Frame */}
      <div className="relative z-10 h-full max-w-[1440px] mx-auto px-6 md:px-14 flex flex-col justify-between py-8 md:py-10">
        {/* Top Row: Geometric Logo Mark + Vertical/Compact Mono Nav */}
        <div
          className="flex items-start justify-between transition-opacity duration-150"
          style={{ opacity: navAlpha }}
        >
          <a href="#top" className="inline-flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/40 flex items-center justify-center shadow-[0_0_20px_rgba(56,189,248,0.25)]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Spotter logo">
                <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
                <path d="M15 18H9" />
                <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
                <circle cx="17" cy="18" r="2" />
                <circle cx="7" cy="18" r="2" />
              </svg>
            </div>
            <span className="font-anton text-[20px] tracking-[0.06em] text-white uppercase leading-none">
              SPOTTER
            </span>
          </a>

          <ul className="flex md:flex-col items-end gap-4 md:gap-2 font-mono text-[12px] tracking-[0.12em] uppercase text-slate-300">
            <li>
              <button onClick={() => onScrollTo('about')} className="hover:text-sky-400 transition-colors cursor-pointer">
                About
              </button>
            </li>
            <li>
              <button onClick={() => onScrollTo('services')} className="hover:text-sky-400 transition-colors cursor-pointer">
                Services
              </button>
            </li>
            <li>
              <button onClick={onLaunchDispatch} className="text-sky-400 hover:text-white transition-colors cursor-pointer font-semibold">
                Dispatch ↗
              </button>
            </li>
          </ul>
        </div>

        {/* Center-Left Copy Block */}
        <div
          className="max-w-[580px] my-auto md:ml-[8vw]"
          style={{
            opacity: 1 - k,
            transform: `translateY(${-5 * k}vh)`,
          }}
        >
          <div className="font-archivo font-bold text-sm md:text-[18px] tracking-[0.12em] uppercase text-sky-400 mb-2 kv-fade-up" style={{ animationDelay: '120ms' }}>
            One Weather-Aware Network
          </div>

          <h1 className="font-anton uppercase text-[clamp(3.6rem,9.2vw,7.4rem)] leading-[0.94] tracking-[-0.005em] text-white">
            {['EVERY LEG', 'OF THE', 'ROUTE'].map((line, i) => {
              const offset = (i % 2 === 0 ? 1 : -1) * j * 0.09;
              return (
                <span
                  key={line}
                  className="block whitespace-nowrap kv-glitch-in"
                  style={{
                    animationDelay: `${220 + i * 130}ms`,
                    transform: k > 0 ? `translateX(${offset}em)` : undefined,
                    clipPath: k > 0 ? `inset(0 ${k * k * 100}% 0 0)` : undefined,
                    textShadow:
                      k > 0
                        ? `${-1.6 * offset}em 0 0 rgba(47,99,255,${0.7 * k + 0.15}), ${0.8 * offset}em 0 0 rgba(56,189,248,0.35)`
                        : undefined,
                  }}
                >
                  {line}
                </span>
              );
            })}
          </h1>

          <p className="mt-5 font-archivo text-[15px] md:text-[18px] leading-[1.48] text-slate-300/90 max-w-[440px] kv-fade-up" style={{ animationDelay: '780ms' }}>
            Real-time storm radar, load-adjusted rollover analysis, and 3-corridor dispatch routing — run as one command network.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3.5 kv-fade-up" style={{ animationDelay: '920ms' }}>
            <button
              onClick={onLaunchDispatch}
              className="h-10 md:h-11 px-6 rounded-full bg-[#2f63ff] hover:bg-sky-500 text-white font-mono text-[11.5px] tracking-[0.11em] uppercase transition-all shadow-[0_0_32px_rgba(47,99,255,0.5)] cursor-pointer"
            >
              Launch Live Dispatch
            </button>
            <button
              onClick={() => onScrollTo('services')}
              className="h-10 md:h-11 px-6 rounded-full bg-white/5 hover:bg-[#2f63ff] text-sky-300 hover:text-white border border-sky-400/60 font-mono text-[11.5px] tracking-[0.11em] uppercase transition-all backdrop-blur-md cursor-pointer"
            >
              Our Services
            </button>
          </div>
        </div>

        {/* Bottom Subtle Scroll Cue + Globe View Toggle */}
        <div
          className="flex items-center justify-between font-mono text-[10px] tracking-[0.18em] uppercase text-slate-400"
          style={{ opacity: Math.max(0, navAlpha - 0.1) }}
        >
          <span>SCROLL TO EXPLORE ↓</span>
          <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-white/5 border border-white/15 backdrop-blur-md">
            <button
              onClick={() => setGlobeMode('earth')}
              className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                globeMode === 'earth' ? 'bg-[#2f63ff] text-white font-semibold' : 'text-slate-400 hover:text-white'
              }`}
            >
              Real Earth
            </button>
            <button
              onClick={() => setGlobeMode('dots')}
              className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                globeMode === 'dots' ? 'bg-[#2f63ff] text-white font-semibold' : 'text-slate-400 hover:text-white'
              }`}
            >
              3D Dot Globe
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
