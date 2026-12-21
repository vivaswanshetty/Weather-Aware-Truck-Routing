import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

const EARTH_BLUE =
  'https://cdn.jsdelivr.net/npm/three-globe@2.31.0/example/img/earth-blue-marble.jpg';
const EARTH_NIGHT =
  'https://cdn.jsdelivr.net/npm/three-globe@2.31.0/example/img/earth-night.jpg';
const EARTH_BUMP =
  'https://cdn.jsdelivr.net/npm/three-globe@2.31.0/example/img/earth-topology.png';

interface Hub {
  name: string;
  lat: number;
  lon: number;
  color: string;
}

const HUBS: Hub[] = [
  { name: 'Chicago', lat: 41.88, lon: -87.63, color: '#38bdf8' },
  { name: 'New York', lat: 40.71, lon: -74.01, color: '#38bdf8' },
  { name: 'Dallas', lat: 32.78, lon: -96.80, color: '#38bdf8' },
  { name: 'Seattle', lat: 47.61, lon: -122.33, color: '#38bdf8' },
  { name: 'Rotterdam', lat: 51.92, lon: 4.48, color: '#2f63ff' },
  { name: 'Santos', lat: -23.96, lon: -46.33, color: '#2f63ff' },
  { name: 'Lagos', lat: 6.45, lon: 3.39, color: '#2f63ff' },
];

const ARCS: [number, number][] = [
  [3, 0], // Seattle -> Chicago
  [2, 0], // Dallas -> Chicago
  [0, 1], // Chicago -> New York
  [1, 4], // New York -> Rotterdam
  [4, 6], // Rotterdam -> Lagos
  [4, 5], // Rotterdam -> Santos
  [6, 5], // Lagos -> Santos
];

const R = 1.0;

// Exact Three.js SphereGeometry UV mapping: lon -180..180 maps around Y axis
function latLonToVec3(latDeg: number, lonDeg: number, radius = R): THREE.Vector3 {
  const phi = ((90 - latDeg) * Math.PI) / 180;
  const theta = ((lonDeg + 180) * Math.PI) / 180;
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function buildArcCurve(a: THREE.Vector3, b: THREE.Vector3): THREE.CatmullRomCurve3 {
  const angle = a.angleTo(b);
  const lift = 0.09 + 0.28 * (angle / Math.PI);
  const pts: THREE.Vector3[] = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = new THREE.Vector3().lerpVectors(a, b, t).normalize();
    p.multiplyScalar(R * (1 + lift * Math.sin(Math.PI * t)));
    pts.push(p);
  }
  return new THREE.CatmullRomCurve3(pts);
}

interface GlobeHeroProps {
  edgeProgress: number;
  onLaunchDispatch: () => void;
  onScrollTo: (id: string) => void;
}

export const GlobeHero: React.FC<GlobeHeroProps> = ({ edgeProgress, onLaunchDispatch, onScrollTo }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const edgeRef = useRef<number>(edgeProgress);
  edgeRef.current = edgeProgress;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    camera.position.set(0, 0, 3.6);

    // Subtle cool twilight orbital lighting so real Earth continents read crisply in dark mode
    const ambient = new THREE.AmbientLight('#335588', 0.95);
    scene.add(ambient);

    const sun = new THREE.DirectionalLight('#dbeafe', 2.4);
    sun.position.set(4.5, 2.5, 4.0);
    scene.add(sun);

    const rimLight = new THREE.DirectionalLight('#2f63ff', 2.1);
    rimLight.position.set(-4.0, -1.5, -2.5);
    scene.add(rimLight);

    const earthGroup = new THREE.Group();
    earthGroup.rotation.x = 0.24;
    earthGroup.rotation.y = Math.PI * 0.14;
    scene.add(earthGroup);

    // Interactive cursor/touch drag rotation with smooth inertia
    const drag = {
      active: false,
      lastX: 0,
      lastY: 0,
      velX: 0,
      velY: 0,
      rotY: Math.PI * 0.14,
      rotX: 0.24,
    };

    const onDown = (e: PointerEvent) => {
      drag.active = true;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.velX = 0;
      drag.velY = 0;
      mount.style.cursor = 'grabbing';
      try {
        mount.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!drag.active) return;
      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.velX = dx * 0.0055;
      drag.velY = dy * 0.0045;
      drag.rotY += drag.velX;
      drag.rotX = Math.max(-0.85, Math.min(0.85, drag.rotX + drag.velY));
    };

    const onUp = () => {
      drag.active = false;
      mount.style.cursor = 'grab';
    };

    mount.style.cursor = 'grab';
    mount.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    const blueTex = loader.load(EARTH_BLUE);
    const nightTex = loader.load(EARTH_NIGHT);
    const bumpTex = loader.load(EARTH_BUMP);
    blueTex.colorSpace = THREE.SRGBColorSpace;
    nightTex.colorSpace = THREE.SRGBColorSpace;

    // 1. Real Earth Sphere (NASA Blue Marble + Black Marble emissive city lights + topology relief)
    const earthMat = new THREE.MeshStandardMaterial({
      map: blueTex,
      bumpMap: bumpTex,
      bumpScale: 0.028,
      emissiveMap: nightTex,
      emissive: new THREE.Color('#ffcf86'),
      emissiveIntensity: 0.85,
      roughness: 0.72,
      metalness: 0.12,
    });
    const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), earthMat);
    earthGroup.add(earthMesh);

    // 2. Inner translucent cyan-cobalt Fresnel atmosphere rim
    const innerAtmoMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          float rim = 1.0 - max(0.0, dot(vNormal, vView));
          float glow = pow(rim, 3.2);
          vec3 col = mix(vec3(0.18, 0.39, 1.0), vec3(0.22, 0.74, 0.97), pow(rim, 1.8));
          gl_FragColor = vec4(col, glow * 0.78);
        }
      `,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    earthGroup.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.008, 64, 48), innerAtmoMat));

    // 3. Outer glowing cobalt planet-limb halo (BackSide)
    const outerAtmoMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.66 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.0);
          vec3 col = mix(vec3(0.18, 0.39, 1.0), vec3(0.22, 0.74, 0.97), clamp(intensity, 0.0, 1.0));
          gl_FragColor = vec4(col, clamp(intensity * 0.85, 0.0, 0.9));
        }
      `,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(R * 1.18, 64, 48), outerAtmoMat));

    // 4. Freight Hub Pins mounted directly on the spinning Earth
    const pinVecs = HUBS.map((h) => latLonToVec3(h.lat, h.lon, R * 1.008));
    pinVecs.forEach((pv, i) => {
      const pin = new THREE.Mesh(
        new THREE.SphereGeometry(0.016, 16, 16),
        new THREE.MeshBasicMaterial({ color: HUBS[i].color })
      );
      pin.position.copy(pv);
      earthGroup.add(pin);

      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(0.029, 16, 16),
        new THREE.MeshBasicMaterial({
          color: HUBS[i].color,
          transparent: true,
          opacity: 0.38,
        })
      );
      halo.position.copy(pv);
      earthGroup.add(halo);
    });

    // 5. Raised Glowing Great-Circle Route Arcs + Traveling Photon Packets
    const arcCurves = ARCS.map(([a, b]) => buildArcCurve(pinVecs[a], pinVecs[b]));
    const pulses: THREE.Mesh[] = [];
    arcCurves.forEach((curve, i) => {
      const color = i < 3 ? '#38bdf8' : '#2f63ff';
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 48, 0.0045, 6, false),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.82,
        })
      );
      earthGroup.add(tube);

      const pulse = new THREE.Mesh(
        new THREE.SphereGeometry(0.012, 12, 12),
        new THREE.MeshBasicMaterial({ color: '#e0f2fe' })
      );
      earthGroup.add(pulse);
      pulses.push(pulse);
    });

    const positionGlobe = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();

      const isPort = w <= h;
      if (isPort) {
        earthGroup.position.set(0.08, -0.52, 0);
        scene.children[scene.children.length - 1].position.set(0.08, -0.52, 0);
        camera.position.set(0, 0, 4.1);
      } else {
        // Frame the real rotating Earth on the right half bleeding gracefully off right/bottom edges
        const xOff = Math.min(1.08, Math.max(0.72, (w / h) * 0.56));
        earthGroup.position.set(xOff, -0.14, 0);
        // Align outer atmosphere halo sphere to match earthGroup
        earthGroup.parent?.children.forEach((c) => {
          if (c instanceof THREE.Mesh && c.material === outerAtmoMat) {
            c.position.set(xOff, -0.14, 0);
          }
        });
        camera.position.set(0, 0, 3.05);
      }
    };
    positionGlobe();
    window.addEventListener('resize', positionGlobe);

    let rafId = 0;
    const t0 = performance.now();

    const animate = (now: number) => {
      const e = edgeRef.current;
      if (e >= -0.1) {
        const t = (now - t0) / 1000;
        if (!drag.active) {
          drag.rotY += drag.velX;
          drag.rotX = Math.max(-0.85, Math.min(0.85, drag.rotX + drag.velY));
          drag.velX *= 0.94;
          drag.velY *= 0.94;
          if (!reduced && Math.abs(drag.velX) < 0.0006) {
            // Calm continuous Earth rotation resumes smoothly after dragging
            drag.rotY += 0.00075;
          }
        }
        earthGroup.rotation.y = drag.rotY;
        earthGroup.rotation.x = drag.rotX;
        if (!reduced) {
          pulses.forEach((pulse, i) => {
            const p = (t * 0.24 + i * 0.19) % 1;
            pulse.position.copy(arcCurves[i].getPoint(p));
          });
        }
        renderer.render(scene, camera);
      }
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', positionGlobe);
      mount.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      blueTex.dispose();
      nightTex.dispose();
      bumpTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  const k = Math.max(0, Math.min(1, (0.95 - edgeProgress) / 0.42));
  const navAlpha = 1 - Math.max(0, Math.min(1, (0.85 - edgeProgress) / 0.4));
  const j = k > 0 && k < 1 ? (((Math.floor(k * 16) * 9301 + 49297) % 233280) / 233280 - 0.5) : 0;

  return (
    <section
      id="top"
      className="relative w-full h-[100svh] overflow-hidden bg-[#040812] text-slate-100 select-none"
      style={{
        position: 'fixed',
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
        className="pointer-events-none absolute inset-0 opacity-[0.05]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(148,163,184,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.4) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      {/* ONE Real Interactive Rotating 3D Earth (drag to spin with inertia!) */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full pointer-events-auto touch-pan-y"
        style={{ opacity: 0.45 + 0.55 * Math.max(0, Math.min(1, edgeProgress / 0.7)) }}
      />

      {/* Hero Frame (pointer-events-none so dragging the Earth works everywhere except buttons/links) */}
      <div className="relative z-10 h-full max-w-[1440px] mx-auto px-6 md:px-14 flex flex-col justify-between py-8 md:py-10 pointer-events-none">
        {/* Top Row: Spotter Logo Mark + Vertical Mono Nav */}
        <div
          className="flex items-start justify-between transition-opacity duration-150 pointer-events-auto"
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

          <div className="mt-6 flex flex-wrap items-center gap-3.5 kv-fade-up pointer-events-auto" style={{ animationDelay: '920ms' }}>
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

        {/* Bottom Subtle Scroll Cue */}
        <div
          className="flex items-center justify-between font-mono text-[10px] tracking-[0.18em] uppercase text-slate-500"
          style={{ opacity: Math.max(0, navAlpha - 0.1) }}
        >
          <span>SCROLL TO EXPLORE ↓</span>
          <span className="hidden sm:inline">DRAG TO SPIN 3D EARTH • SCROLL TO EXPLORE</span>
        </div>
      </div>
    </section>
  );
};
