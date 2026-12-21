import React, { useEffect, useRef, useState } from 'react';

const TO_EARTH_VIDEO =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/fc3ded42-e845-41f3-a830-5cab512d79cd.mp4';

const FACTS: [string, string][] = [
  ['Corridors:', '3 distinct highway routes ranked safety-first across weather.'],
  ['Radar:', 'Open-Meteo 48-hour forecasts fused with live NWS alert polygons.'],
  ['Physics:', 'Crosswind and gross-weight rollover scoring (>30k / >40k lb).'],
  ['Ops Suite:', 'FMCSA 11h/10h rest ETAs, multi-stop routing, and driver briefs.'],
];

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

function getRoundedRectPoints(w: number, h: number, radius: number): [number, number][] {
  const r = Math.min(radius, w / 2, h / 2);
  const pts: [number, number][] = [];
  const corners: [number, number, number, number][] = [
    [w / 2 - r, -h / 2 + r, -Math.PI / 2, 0],
    [w / 2 - r, h / 2 - r, 0, Math.PI / 2],
    [-w / 2 + r, h / 2 - r, Math.PI / 2, Math.PI],
    [-w / 2 + r, -h / 2 + r, Math.PI, Math.PI * 1.5],
  ];
  const steps = 10;
  for (const [cx, cy, start, end] of corners) {
    for (let i = 0; i <= steps; i++) {
      const a = start + ((end - start) * i) / steps;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  vw: number,
  vh: number
) {
  const mw = video.videoWidth;
  const mh = video.videoHeight;
  if (!mw || !mh) return;
  const scale = Math.max(vw / mw, vh / mh);
  const dw = mw * scale;
  const dh = mh * scale;
  ctx.drawImage(video, (vw - dw) / 2, (vh - dh) / 2, dw, dh);
}

interface EarthPortalTransitionProps {
  onComplete: () => void;
}

export const EarthPortalTransition: React.FC<EarthPortalTransitionProps> = ({ onComplete }) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const portalBtnRef = useRef<HTMLButtonElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);

  const [phase, setPhase] = useState<'loading' | 'portal' | 'expanding' | 'fading'>('loading');
  const [percent, setPercent] = useState(0);
  const [isHoverPortal, setIsHoverPortal] = useState(false);
  const isHoverPortalRef = useRef(false);
  isHoverPortalRef.current = isHoverPortal;

  const finishedRef = useRef(false);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const animRef = useRef({
    maskScale: 0,
    expansion: 0,
    rotX: 0,
    rotY: 0,
    targetX: 0,
    targetY: 0,
    expandingStart: 0,
    revealStart: 0,
    overlayFadeStart: 0,
    lastFrame: performance.now(),
    cursorX: -200,
    cursorY: -200,
    orbitX: -200,
    orbitY: -200,
    cursorVisible: false,
  });

  const finish = useRef(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onCompleteRef.current();
  }).current;

  const triggerExpand = useRef(() => {
    if (phaseRef.current === 'expanding' || phaseRef.current === 'fading' || finishedRef.current) {
      return;
    }
    const v = videoRef.current;
    const a = animRef.current;
    a.targetX = 0;
    a.targetY = 0;
    a.expandingStart = performance.now();
    phaseRef.current = 'expanding';
    setPhase('expanding');

    if (v) {
      v.playbackRate = 1.45;
      v.play().catch(() => {});
    }
  }).current;

  // Respect reduced motion immediately
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
    }
  }, [finish]);

  // Keyboard shortcuts: Enter/Space triggers portal dive, Escape skips straight to Dispatch
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerExpand();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finish, triggerExpand]);

  // Main canvas render loop + video loading + smooth portal tilt/expansion + custom cursor
  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      finish();
      return;
    }

    const resize = () => {
      const d = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * d);
      canvas.height = Math.round(window.innerHeight * d);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const isFinePointer = window.matchMedia('(pointer: fine)').matches;

    const onPointerMove = (e: PointerEvent) => {
      const a = animRef.current;
      a.cursorX = e.clientX;
      a.cursorY = e.clientY;
      a.cursorVisible = true;
      if (phaseRef.current !== 'expanding' && phaseRef.current !== 'fading') {
        a.targetY = (e.clientX / window.innerWidth - 0.5) * 37.4;
        a.targetX = (e.clientY / window.innerHeight - 0.5) * -33;
      }
    };

    const onPointerLeave = () => {
      animRef.current.targetX = 0;
      animRef.current.targetY = 0;
      animRef.current.cursorVisible = false;
    };

    if (isFinePointer) {
      window.addEventListener('pointermove', onPointerMove);
      document.addEventListener('mouseleave', onPointerLeave);
    }

    // Start video loading & open rounded portal as soon as playable (or after 1.6s fallback)
    let opened = false;
    const openPortal = () => {
      if (opened || finishedRef.current) return;
      opened = true;
      animRef.current.revealStart = performance.now();
      phaseRef.current = 'portal';
      setPhase('portal');
      video.play().catch(() => {});
    };

    const onCanPlay = () => openPortal();
    const onError = () => finish();
    const onEnded = () => {
      if (phaseRef.current === 'expanding') {
        animRef.current.overlayFadeStart = performance.now();
        phaseRef.current = 'fading';
        setPhase('fading');
      } else {
        triggerExpand();
      }
    };

    video.addEventListener('canplaythrough', onCanPlay);
    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('error', onError);
    video.addEventListener('ended', onEnded);
    video.load();

    // Never trap the user on slow/offline networks
    const openTimer = window.setTimeout(openPortal, 1400);
    // Smooth automatic jump into the Earth portal after previewing (~2.6s)
    const autoDiveTimer = window.setTimeout(() => {
      if (phaseRef.current === 'portal' || phaseRef.current === 'loading') {
        triggerExpand();
      }
    }, 2800);
    // Hard safety cap so entry always lands on Dispatch even if video hangs
    const hardCapTimer = window.setTimeout(() => {
      if (phaseRef.current !== 'fading') {
        animRef.current.overlayFadeStart = performance.now();
        phaseRef.current = 'fading';
        setPhase('fading');
      }
    }, 6200);

    let rafId = 0;
    const startTime = performance.now();

    const frame = (now: number) => {
      if (finishedRef.current) return;
      const a = animRef.current;
      const dt = Math.min(40, now - a.lastFrame);
      a.lastFrame = now;

      // Fake 3D tilt easing
      a.rotX += (a.targetX - a.rotX) * Math.min(1, dt * 0.009);
      a.rotY += (a.targetY - a.rotY) * Math.min(1, dt * 0.009);

      // Update preloader-style 0–100% readout
      const elapsed = now - startTime;
      if (phaseRef.current === 'loading') {
        setPercent(Math.min(92, Math.round((elapsed / 1400) * 92)));
      } else if (phaseRef.current === 'portal') {
        setPercent(Math.min(99, Math.round(92 + ((elapsed - 1400) / 1400) * 7)));
      } else {
        setPercent(100);
      }

      // Animate rounded window reveal mask (0 -> 1 over 950ms)
      if (a.revealStart > 0 && phaseRef.current === 'portal') {
        const k = Math.min(1, (now - a.revealStart) / 950);
        a.maskScale = easeInOutCubic(k);
      } else if (phaseRef.current === 'expanding' || phaseRef.current === 'fading') {
        a.maskScale = 1;
      }

      // Animate portal window expansion swallowing viewport (0 -> 1 over 1100ms)
      if (phaseRef.current === 'expanding') {
        const k = Math.min(1, (now - a.expandingStart) / 1100);
        a.expansion = easeInOutCubic(k);
        // Transition out seamlessly once window has engulfed screen and played ~2.2s of dive
        if (k >= 1 && now - a.expandingStart >= 2200) {
          a.overlayFadeStart = now;
          phaseRef.current = 'fading';
          setPhase('fading');
        }
      } else if (phaseRef.current === 'fading') {
        a.expansion = 1;
        if (now - a.overlayFadeStart >= 520) {
          finish();
          return;
        }
      }

      // Render screen-locked TO_EARTH video inside the fake-3D tilting rounded portal window
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      ctx.clearRect(0, 0, vw, vh);

      const btn = portalBtnRef.current;
      const rect = btn
        ? btn.getBoundingClientRect()
        : {
            left: vw / 2 - Math.min(160, vw * 0.155),
            top: vh / 2 - Math.min(175, vw * 0.17),
            width: Math.min(320, vw * 0.31),
            height: Math.min(350, vw * 0.34),
          };
      const rectCx = rect.left + rect.width / 2;
      const rectCy = rect.top + rect.height / 2;
      const e = a.expansion;
      const cx = rectCx + (vw / 2 - rectCx) * e;
      const cy = rectCy + (vh / 2 - rectCy) * e;
      const baseW = rect.width + (vw - rect.width) * e;
      const baseH = rect.height + (vh - rect.height) * e;
      const sc = e > 0 ? 1 : a.maskScale;
      const w = baseW * sc;
      const h = baseH * sc;
      const radius = (vw <= 640 ? 70 : 90) * (1 - e) * sc;
      const rx = (a.rotX * (1 - e) * Math.PI) / 180;
      const ry = (a.rotY * (1 - e) * Math.PI) / 180;

      if (w > 1 && h > 1) {
        const localPts = getRoundedRectPoints(w, h, radius);
        ctx.save();
        ctx.beginPath();
        localPts.forEach(([x, y], idx) => {
          const xx = x * Math.cos(ry);
          const yy = y * Math.cos(rx);
          const z = x * Math.sin(ry) - y * Math.sin(rx);
          const p = 850 / (850 + z);
          const sx = cx + xx * p;
          const sy = cy + yy * p;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.closePath();

        // Subtle cobalt rim glow around the portal frame before full expansion
        if (e < 0.98) {
          ctx.shadowColor = 'rgba(56, 189, 248, 0.55)';
          ctx.shadowBlur = 32 * (1 - e);
        }
        ctx.fillStyle = '#040812';
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.clip();
        if (video.readyState >= 2) {
          drawCover(ctx, video, vw, vh);
        } else {
          // Crisp cosmic fallback gradient while first frame buffers
          const bg = ctx.createRadialGradient(vw / 2, vh / 2, 10, vw / 2, vh / 2, Math.max(vw, vh) * 0.6);
          bg.addColorStop(0, '#0f2d5e');
          bg.addColorStop(0.55, '#07142b');
          bg.addColorStop(1, '#040812');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, vw, vh);
        }

        // Bottom atmospheric vignette inside portal window
        const shade = ctx.createLinearGradient(0, vh * 0.52, 0, vh);
        shade.addColorStop(0, 'rgba(0,0,0,0)');
        shade.addColorStop(1, 'rgba(0,0,0,0.68)');
        ctx.fillStyle = shade;
        ctx.fillRect(0, vh * 0.52, vw, vh * 0.48);

        ctx.restore();

        // Thin luminous outline tracing the 3D window edge
        if (e < 0.98) {
          ctx.save();
          ctx.beginPath();
          localPts.forEach(([x, y], idx) => {
            const xx = x * Math.cos(ry);
            const yy = y * Math.cos(rx);
            const z = x * Math.sin(ry) - y * Math.sin(rx);
            const p = 850 / (850 + z);
            const sx = cx + xx * p;
            const sy = cy + yy * p;
            if (idx === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          });
          ctx.closePath();
          ctx.strokeStyle = `rgba(186, 230, 253, ${0.42 * (1 - e)})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Smooth custom cursor orbit lerp
      if (isFinePointer && cursorRef.current) {
        a.orbitX += (a.cursorX - a.orbitX) * 0.2;
        a.orbitY += (a.cursorY - a.orbitY) * 0.2;
        const dotEl = cursorRef.current.querySelector('.sp-cursor-dot') as HTMLElement | null;
        const orbEl = cursorRef.current.querySelector('.sp-cursor-orbit') as HTMLElement | null;
        const lblEl = cursorRef.current.querySelector('.sp-cursor-label') as HTMLElement | null;
        if (dotEl) dotEl.style.transform = `translate3d(${a.cursorX}px, ${a.cursorY}px, 0) translate(-50%, -50%)`;
        if (orbEl) {
          const scOrb = isHoverPortalRef.current ? 1.18 : 1;
          orbEl.style.transform = `translate3d(${a.orbitX}px, ${a.orbitY}px, 0) translate(-50%, -50%) scale(${scOrb})`;
        }
        if (lblEl) {
          lblEl.style.transform = `translate3d(${a.orbitX}px, ${a.orbitY + 26}px, 0) translateX(-50%)`;
        }
        cursorRef.current.style.opacity = a.cursorVisible ? '1' : '0';
      }

      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(openTimer);
      window.clearTimeout(autoDiveTimer);
      window.clearTimeout(hardCapTimer);
      window.removeEventListener('resize', resize);
      if (isFinePointer) {
        window.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('mouseleave', onPointerLeave);
      }
      video.removeEventListener('canplaythrough', onCanPlay);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('error', onError);
      video.removeEventListener('ended', onEnded);
      video.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finish, triggerExpand]);

  const isChromeHidden = phase === 'expanding' || phase === 'fading';

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-label="Entering Spotter Live Dispatch"
      className="fixed inset-0 z-[999] overflow-hidden bg-[#090807] text-white select-none transition-opacity duration-500 md:cursor-none"
      style={{
        opacity: phase === 'fading' ? 0 : 1,
      }}
    >
      {/* Hidden pixel source video (screen-locked inside 3D canvas portal mask) */}
      <video
        ref={videoRef}
        src={TO_EARTH_VIDEO}
        muted
        playsInline
        preload="auto"
        className="invisible fixed w-px h-px pointer-events-none"
      />

      {/* Ambient dark obsidian backdrop behind rounded portal */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(16,42,88,0.42) 0%, rgba(7,12,24,0.88) 46%, #05070c 100%)',
        }}
      />

      {/* Full-viewport 3D Rounded-Rectangle Earth Portal Canvas */}
      <canvas
        ref={canvasRef}
        className="fixed inset-0 w-full h-full pointer-events-none z-[2]"
      />

      {/* Bottom dark atmospheric scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-[48%] z-[3]"
        style={{
          background: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.86) 100%)',
        }}
      />

      {/* Top Header Chrome */}
      <header
        className="fixed inset-x-0 top-0 z-[5] flex items-center justify-between px-5 sm:px-7 pt-5 sm:pt-7 transition-all duration-500"
        style={{
          opacity: isChromeHidden ? 0 : 1,
          filter: isChromeHidden ? 'blur(8px)' : 'none',
        }}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full border border-sky-400/50 bg-sky-500/15 flex items-center justify-center">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-300 shadow-[0_0_12px_#38bdf8]" />
          </div>
          <span className="font-mono text-[11px] tracking-[0.22em] uppercase text-sky-200">
            Spotter • Earth Portal
          </span>
        </div>

        <button
          type="button"
          onClick={finish}
          className="h-9 px-4 rounded-full bg-white text-[#040812] hover:bg-sky-300 font-mono text-[11px] font-semibold tracking-[0.1em] uppercase transition-colors md:cursor-none cursor-pointer"
        >
          Skip →
        </button>
      </header>

      {/* Center Interactive Portal Target Button (sizes the canvas mask!) */}
      <div
        className="fixed left-1/2 top-[48%] sm:top-1/2 -translate-x-1/2 -translate-y-[54%] w-[min(320px,64vw)] sm:w-[min(320px,31vw)] z-[6] transition-all duration-500"
        style={{
          opacity: isChromeHidden ? 0 : 1,
          filter: isChromeHidden ? 'blur(8px)' : 'none',
          pointerEvents: isChromeHidden ? 'none' : 'auto',
        }}
      >
        <div className="flex items-center justify-between mb-3 text-[13px] sm:text-[15px] font-archivo text-slate-200/90">
          <span>Next:</span>
          <span>
            <span className="font-mono text-sky-300">[03]</span>{' '}
            <strong className="ml-1 text-white">Earth Dispatch</strong>
          </span>
        </div>
        <button
          ref={portalBtnRef}
          type="button"
          onClick={triggerExpand}
          onPointerEnter={() => setIsHoverPortal(true)}
          onPointerLeave={() => setIsHoverPortal(false)}
          aria-label="Enter Spotter Earth Dispatch"
          className="block w-full aspect-[320/350] rounded-[70px] sm:rounded-[90px] bg-transparent border-0 p-0 md:cursor-none cursor-pointer focus:outline-none"
        />
      </div>

      {/* Bottom Giant Title + Staggered Dispatch Specs */}
      <section
        className="fixed inset-x-0 bottom-0 z-[5] px-5 sm:px-10 md:px-14 pb-6 sm:pb-8 flex flex-col md:flex-row md:items-end justify-between gap-5 md:gap-10 pointer-events-none transition-all duration-500"
        style={{
          opacity: isChromeHidden ? 0 : 1,
          filter: isChromeHidden ? 'blur(8px)' : 'none',
        }}
      >
        <div>
          <h1 className="font-anton uppercase text-[clamp(4.4rem,17vw,11.5rem)] leading-[0.8] tracking-[0.01em] text-white">
            EARTH
          </h1>
          <div className="mt-2 font-mono text-[10px] sm:text-[11px] tracking-[0.2em] uppercase text-sky-300/90">
            Entering Live US Corridor Control
          </div>
        </div>

        <dl className="hidden sm:block w-[min(440px,38vw)] text-[13px] md:text-[14px] font-archivo">
          {FACTS.map(([k, v]) => (
            <div
              key={k}
              className="grid grid-cols-[110px_1fr] gap-4 py-2 border-b border-white/35 last:border-b-0"
            >
              <dt className="font-bold text-sky-200">{k}</dt>
              <dd className="text-slate-100/90 leading-snug">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Preloader-style Thin 0–100% Counter */}
      <div
        aria-live="polite"
        className="fixed left-1/2 bottom-5 sm:bottom-7 -translate-x-1/2 z-[6] flex items-end gap-1 pointer-events-none transition-all duration-500"
        style={{
          opacity: phase === 'expanding' || phase === 'fading' ? 0 : 0.92,
          filter: phase === 'expanding' || phase === 'fading' ? 'blur(7px)' : 'none',
          transform:
            phase === 'expanding' || phase === 'fading'
              ? 'translate(-50%, -28px)'
              : 'translate(-50%, 0)',
        }}
      >
        <span className="font-archivo font-extralight text-[44px] sm:text-[56px] leading-none tabular-nums">
          {percent}
        </span>
        <span className="font-mono text-[18px] pb-1 text-sky-300">%</span>
      </div>

      {/* Custom Easing Orbit Cursor (dot + 36px translucent ring + "Enter" label over portal) */}
      <div
        ref={cursorRef}
        aria-hidden="true"
        className="hidden md:block fixed inset-0 z-[10] pointer-events-none transition-opacity duration-200"
        style={{ opacity: 0 }}
      >
        <span
          className="sp-cursor-orbit fixed left-0 top-0 w-9 h-9 rounded-full border border-white bg-white/30 transition-[scale] duration-300"
        />
        <span className="sp-cursor-dot fixed left-0 top-0 w-3 h-3 rounded-full bg-white" />
        <span
          className="sp-cursor-label fixed left-0 top-0 font-archivo text-[14px] text-white whitespace-nowrap transition-opacity duration-200"
          style={{ opacity: isHoverPortal && !isChromeHidden ? 1 : 0 }}
        >
          Enter
        </span>
      </div>
    </div>
  );
};
