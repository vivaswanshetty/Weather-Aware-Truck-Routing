import React, { useEffect, useRef, useState } from 'react';

const TRAIN_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261005_115944_095d91d4-030f-4e82-b42b-a388c0816d24.mp4';

/**
 * Full-viewport aerial freight-train "WHY US" showcase with mirrored feature blocks
 * aligned on the train's vertical center axis and a one-shot reveal on scroll.
 */
export const WhyUsTrainSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRevealed(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setRevealed(true);
          obs.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const easeOut = 'cubic-bezier(0.16, 1, 0.3, 1)';

  return (
    <section
      ref={sectionRef}
      aria-label="Why Spotter Freight"
      className="relative z-[3] w-full h-[100svh] min-h-[620px] overflow-hidden bg-[#0a0b0c] text-[#F7F5EF]"
    >
      {/* Watermark-free aerial freight-train video (easy single-URL swap when custom clip is ready) */}
      <video
        src={TRAIN_VIDEO_URL}
        autoPlay
        muted
        loop
        playsInline
        disablePictureInPicture
        aria-label="Aerial view of a container freight train crossing black coal terrain"
        className="absolute inset-0 w-full h-full object-cover object-center bg-[#0a0b0c] pointer-events-none select-none"
      />

      {/* Exact vertical tint gradient + subtle seamless top/bottom blend into #040812 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(to bottom, #040812 0%, rgba(0,0,0,0.22) 8%, rgba(0,0,0,0.12) 20%, rgba(0,0,0,0.06) 38%, rgba(0,0,0,0.08) 55%, rgba(0,0,0,0.18) 76%, rgba(4,8,18,0.58) 92%, #040812 100%)',
        }}
      />

      {/* Mirrored axis overlay */}
      <div className="relative z-10 h-full max-w-[1280px] mx-auto px-6 sm:px-10 py-12 md:py-16 grid grid-rows-[auto_auto_1fr_auto_auto] md:grid-rows-[auto_auto_1fr_auto] md:grid-cols-[1fr_clamp(110px,17vw,220px)_1fr] items-center">
        {/* Eyebrow */}
        <p
          className="md:col-span-3 text-center font-mono font-bold text-[10px] sm:text-[11px] uppercase tracking-[0.3em] text-[#F7F5EF]"
          style={{
            textShadow: '0 1px 4px rgba(0,0,0,0.55)',
            opacity: revealed ? 1 : 0,
            transform: revealed ? 'none' : 'translateY(8px)',
            transition: `opacity 0.55s ${easeOut} 0.12s, transform 0.55s ${easeOut} 0.12s`,
          }}
        >
          WHY US
        </p>

        {/* Four-line condensed headline */}
        <h2 className="md:col-span-3 mt-4 text-center font-anton uppercase text-[clamp(2.8rem,7.2vw,5.4rem)] leading-[0.9] tracking-[-0.01em] text-[#F7F5EF] drop-shadow-[0_15px_36px_rgba(0,0,0,0.58)]">
          {['LOGISTICS', 'THAT WORKS', 'AS HARD AS', 'YOU DO.'].map((line, i) => (
            <span
              key={line}
              className="block whitespace-nowrap"
              style={{
                opacity: revealed ? 1 : 0,
                transform: revealed ? 'none' : 'translateY(0.28em)',
                clipPath: revealed ? 'inset(-20% -10% -20% -10%)' : 'inset(100% -10% 0% -10%)',
                transition: `opacity 0.75s ${easeOut} ${0.24 + i * 0.09}s, transform 0.9s ${easeOut} ${0.24 + i * 0.09}s, clip-path 0.9s ${easeOut} ${0.24 + i * 0.09}s`,
              }}
            >
              {line}
            </span>
          ))}
        </h2>

        {/* Center spacer + orange arc mark on the rail axis */}
        <div className="md:col-span-3 flex items-end justify-center pb-4 md:pb-6">
          <svg
            width="52"
            height="52"
            viewBox="0 0 52 52"
            fill="none"
            aria-hidden="true"
            className="overflow-visible"
            style={{
              opacity: revealed ? 1 : 0,
              transform: revealed ? 'none' : 'scale(0.86)',
              transition: `opacity 0.7s ${easeOut} 0.68s, transform 0.7s ${easeOut} 0.68s`,
            }}
          >
            <circle
              cx="26"
              cy="26"
              r="23"
              stroke="#D6523A"
              strokeWidth="1.6"
              strokeDasharray="98.3 46.3"
              transform="rotate(2.5 26 26)"
            />
            <g stroke="#D6523A" strokeWidth="1.6" strokeLinecap="round">
              <circle cx="26.5" cy="26.1" r="2.3" />
              <path d="M28.9 27.6C31.6 29 32.9 31.2 31.8 33.3 30.7 35.4 27.2 36.1 24.2 35.1" />
            </g>
          </svg>
        </div>

        {/* Left feature mirrored toward the train axis */}
        <div
          className="md:col-start-1 md:row-start-4 text-right mb-6 md:mb-0 pr-0 md:pr-2"
          style={{
            opacity: revealed ? 1 : 0,
            transform: revealed ? 'none' : 'translate(-14px, 10px)',
            transition: `opacity 0.75s ${easeOut} 0.78s, transform 0.75s ${easeOut} 0.78s`,
          }}
        >
          <svg
            width="35"
            height="34"
            viewBox="0 0 35 34"
            fill="none"
            aria-hidden="true"
            className="ml-auto mb-3.5"
          >
            <defs>
              <clipPath id="whyUsGlobeClip">
                <circle cx="17.5" cy="17" r="9.8" />
              </clipPath>
            </defs>
            <circle
              cx="17.5"
              cy="17"
              r="16.5"
              stroke="#F9F9F9"
              strokeWidth="1.9"
              strokeDasharray="3.6 3"
            />
            <circle cx="17.5" cy="17" r="9.8" fill="#F9F9F9" />
            <g stroke="#101215" strokeWidth="0.9" clipPath="url(#whyUsGlobeClip)">
              <path d="M11.9 7.2V26.8M17.5 7.2V26.8M23.1 7.2V26.8M7.7 11.4H27.3M7.7 17H27.3M7.7 22.6H27.3" />
            </g>
          </svg>
          <h3 className="font-anton uppercase text-[20px] sm:text-[23px] leading-[1.04] tracking-[0.02em] text-[#F9F9F9] drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]">
            <span className="block">One point of</span>
            <span className="block">contact</span>
          </h3>
          <p className="mt-2.5 ml-auto max-w-[270px] font-archivo text-[12.5px] sm:text-[13px] leading-[1.42] text-white/88 drop-shadow-[0_1px_3px_rgba(0,0,0,0.4)]">
            No more chasing multiple vendors. One team manages your entire end-to-end flow origin to destination.
          </p>
        </div>

        {/* Right feature mirrored toward the train axis */}
        <div
          className="md:col-start-3 md:row-start-4 text-left pl-0 md:pl-2"
          style={{
            opacity: revealed ? 1 : 0,
            transform: revealed ? 'none' : 'translate(14px, 10px)',
            transition: `opacity 0.75s ${easeOut} 0.86s, transform 0.75s ${easeOut} 0.86s`,
          }}
        >
          <svg
            width="35"
            height="38"
            viewBox="0 0 35 38"
            fill="none"
            aria-hidden="true"
            className="mr-auto mb-3.5"
          >
            <rect x="0.5" y="0.5" width="17" height="9.6" rx="0.5" fill="#F9F9F9" />
            <rect x="10.5" y="13.5" width="13.5" height="10.9" rx="0.5" fill="#F9F9F9" />
            <rect x="17.5" y="28.3" width="17" height="9.7" rx="0.5" fill="#F9F9F9" />
            <g fill="#101215">
              {[2.5, 5.6, 8.7, 11.8, 14.9].map((x) => (
                <React.Fragment key={`t${x}`}>
                  <rect x={x} y="2.5" width="1.1" height="1.9" />
                  <rect x={x} y="6.5" width="1.1" height="1.9" />
                </React.Fragment>
              ))}
              {[12.5, 15.6, 18.7, 21.8].map((x) => (
                <React.Fragment key={`m${x}`}>
                  <rect x={x} y="15.2" width="1.1" height="1.9" />
                  <rect x={x} y="20.4" width="1.1" height="1.9" />
                </React.Fragment>
              ))}
              {[19.5, 22.6, 25.7, 28.8, 31.9].map((x) => (
                <React.Fragment key={`b${x}`}>
                  <rect x={x} y="30.3" width="1.1" height="1.9" />
                  <rect x={x} y="34.4" width="1.1" height="1.9" />
                </React.Fragment>
              ))}
            </g>
          </svg>
          <h3 className="font-anton uppercase text-[20px] sm:text-[23px] leading-[1.04] tracking-[0.02em] text-[#F9F9F9] drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]">
            <span className="block">Full supply chain</span>
            <span className="block">visibility</span>
          </h3>
          <p className="mt-2.5 mr-auto max-w-[270px] font-archivo text-[12.5px] sm:text-[13px] leading-[1.42] text-white/88 drop-shadow-[0_1px_3px_rgba(0,0,0,0.4)]">
            Track your freight in real time and get proactive updates before issues become delays.
          </p>
        </div>
      </div>
    </section>
  );
};
