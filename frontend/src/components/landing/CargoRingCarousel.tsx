import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface FreightServiceItem {
  id: string;
  code: string;
  titleLines: [string, string];
  arcNotes: string; // e.g. "Live Radar / Open-Meteo"
  shortDesc: string;
  caseColor: string;
  accentColor: string;
  tagColor: string;
  metricBadge: string;
}

export const FREIGHT_SERVICES: FreightServiceItem[] = [
  {
    id: 'weather',
    code: 'SRV-01',
    titleLines: ['WEATHER', 'RADAR'],
    arcNotes: 'Live Radar / NWS Alerts',
    shortDesc: 'Open-Meteo forecasts and live US National Weather Service alert polygons fused onto every highway mile.',
    caseColor: '#0b1e38',
    accentColor: '#38bdf8',
    tagColor: '#0ea5e9',
    metricBadge: '48H FORECAST',
  },
  {
    id: 'routing',
    code: 'SRV-02',
    titleLines: ['CORRIDOR', 'ROUTING'],
    arcNotes: '3 Routes / Safety Rank',
    shortDesc: 'Three distinct highway alternatives ranked safety-first across wind, rain, snow, and travel duration.',
    caseColor: '#111b33',
    accentColor: '#2f63ff',
    tagColor: '#3b82f6',
    metricBadge: '3 ALTERNATIVES',
  },
  {
    id: 'rollover',
    code: 'SRV-03',
    titleLines: ['LOAD &', 'ROLLOVER'],
    arcNotes: 'Crosswind / Weight Rules',
    shortDesc: 'Dynamic gross-weight escalation (>30k / >40k lb) and perpendicular crosswind scoring for high-profile rigs.',
    caseColor: '#181e2c',
    accentColor: '#f59e0b',
    tagColor: '#d97706',
    metricBadge: 'XWIND PHYSICS',
  },
  {
    id: 'windows',
    code: 'SRV-04',
    titleLines: ['DEPARTURE', 'WINDOWS'],
    arcNotes: '+0h to +24h / Optimal',
    shortDesc: 'Automated multi-hour simulation picks the safest departure window before your truck leaves the yard.',
    caseColor: '#0a252d',
    accentColor: '#10b981',
    tagColor: '#059669',
    metricBadge: 'BEST SLOT',
  },
  {
    id: 'ops',
    code: 'SRV-05',
    titleLines: ['DISPATCH', 'OPS & HOS'],
    arcNotes: '11h/10h / Driver Brief',
    shortDesc: 'FMCSA rest-break ETAs, multi-stop waypoints, shareable route URLs, and one-click driver briefs.',
    caseColor: '#171330',
    accentColor: '#a78bfa',
    tagColor: '#7c3aed',
    metricBadge: 'FMCSA HOS',
  },
];

const SPOKE_TAGS = [
  { text: 'WEATHER RADAR', a: 18, rf: 105, rn: 245, w: 38 },
  { text: '3-ROUTE ENGINE', a: 162, rf: 115, rn: 255, w: 36 },
  { text: 'CROSSWIND PHYSICS', a: -22, rf: 110, rn: 255, w: 38 },
  { text: 'NWS ALERTS', a: -158, rf: 108, rn: 245, w: 36 },
  { text: 'HOS REST OPS', a: 88, rf: 120, rn: 240, w: 32 },
];

function eio(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function makeCrateLabelTexture(svc: FreightServiceItem): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 600;
  const ctx = c.getContext('2d')!;

  // Matte anodized metal base
  const bg = ctx.createLinearGradient(0, 0, 512, 600);
  bg.addColorStop(0, svc.caseColor);
  bg.addColorStop(1, '#050912');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 600);

  // Corrugated vertical ribs (shipping container aesthetic)
  for (let x = 22; x < 490; x += 36) {
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.fillRect(x, 18, 12, 564);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x + 12, 18, 6, 564);
  }

  // Frame border + subtle rivets
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 476, 564);

  // Accent top bar
  ctx.fillStyle = svc.accentColor;
  ctx.fillRect(38, 42, 92, 8);

  // Service code
  ctx.fillStyle = svc.accentColor;
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(svc.code, 38, 86);

  // Bold condensed title
  ctx.fillStyle = '#f8fafc';
  ctx.font = '400 78px "Anton", Impact, sans-serif';
  ctx.fillText(svc.titleLines[0], 38, 198);
  ctx.fillText(svc.titleLines[1], 38, 282);

  // Metric badge pill box (echoing Oat & Ember label box)
  ctx.fillStyle = svc.accentColor;
  ctx.beginPath();
  ctx.roundRect(38, 340, 436, 134, 14);
  ctx.fill();

  ctx.fillStyle = '#040812';
  ctx.font = '700 26px "Archivo", sans-serif';
  ctx.fillText(svc.metricBadge, 64, 396);
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(svc.arcNotes.toUpperCase(), 64, 442);

  // Stenciled corner circle mark on right of pill
  ctx.strokeStyle = 'rgba(4,8,18,0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(426, 407, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(426, 407, 12, 0.4, Math.PI * 1.7);
  ctx.stroke();

  // Bottom shipping stencil line
  ctx.fillStyle = 'rgba(226,232,240,0.45)';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText('SPOTTER FREIGHT NETWORK • US', 38, 536);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeOrbitCurve(): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [
    new THREE.Vector3(-420, 32, -240),
    new THREE.Vector3(-300, 26, -120),
    new THREE.Vector3(-190, 18, -28),
    new THREE.Vector3(-118, 22, 16),
  ];
  // Tilted elliptical loop wrapping front-left/bottom and behind-right of center crate
  const rx = 148;
  const rz = 104;
  const qRot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.95, 0, -0.22));
  for (let a = -0.62 * Math.PI; a >= -2.56 * Math.PI; a -= 0.16) {
    const v = new THREE.Vector3(Math.cos(a) * rx, 0, Math.sin(a) * rz);
    v.applyQuaternion(qRot);
    v.add(new THREE.Vector3(-8, -28, 0));
    pts.push(v);
  }
  pts.push(
    new THREE.Vector3(122, 14, -18),
    new THREE.Vector3(210, -10, -76),
    new THREE.Vector3(320, -52, -190),
    new THREE.Vector3(440, -88, -280)
  );
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}

interface CargoRingCarouselProps {
  activeIdx: number;
  onActiveChange: (idx: number) => void;
  introDone: boolean;
  onIntroComplete: () => void;
  replayToken: number;
  isInView: boolean;
}

export const CargoRingCarousel: React.FC<CargoRingCarouselProps> = ({
  activeIdx,
  onActiveChange,
  introDone,
  onIntroComplete,
  replayToken,
  isInView,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [introProgress, setIntroProgress] = useState(0); // 0 -> 1 over ~2.8s
  const targetOffsetRef = useRef(activeIdx);
  const currentOffsetRef = useRef(activeIdx);
  const orbitLineRef = useRef<{ lo: number; hi: number; switchT: number; switching: boolean }>({
    lo: 0,
    hi: 1,
    switchT: 0,
    switching: false,
  });
  const introStartRef = useRef<number | null>(null);
  const dragRef = useRef<{ down: boolean; startX: number; moved: boolean }>({
    down: false,
    startX: 0,
    moved: false,
  });
  const activeIdxRef = useRef(activeIdx);
  activeIdxRef.current = activeIdx;

  // Replay intro on token bump
  useEffect(() => {
    if (replayToken > 0) {
      introStartRef.current = performance.now();
      setIntroProgress(0);
    }
  }, [replayToken]);

  // Trigger intro automatically the first time section enters viewport
  useEffect(() => {
    if (isInView && introStartRef.current === null) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        introStartRef.current = performance.now() - 5000;
        setIntroProgress(1);
        onIntroComplete();
      } else {
        introStartRef.current = performance.now();
      }
    }
  }, [isInView, onIntroComplete]);

  // Smooth step transition whenever activeIdx changes
  useEffect(() => {
    const N = FREIGHT_SERVICES.length;
    let delta = activeIdx - (Math.round(targetOffsetRef.current) % N + N) % N;
    if (delta > N / 2) delta -= N;
    if (delta < -N / 2) delta += N;
    if (delta !== 0) {
      targetOffsetRef.current += delta;
      orbitLineRef.current = { lo: 0, hi: 1, switchT: performance.now(), switching: true };
    }
  }, [activeIdx]);

  const stepBy = useCallback(
    (dir: number) => {
      const N = FREIGHT_SERVICES.length;
      onActiveChange((activeIdxRef.current + dir + N) % N);
    },
    [onActiveChange]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isInView || !introDone) return;
      if (e.key === 'ArrowRight') stepBy(1);
      if (e.key === 'ArrowLeft') stepBy(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isInView, introDone, stepBy]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.75;

    const keyLight = new THREE.DirectionalLight('#e0f2fe', 2.0);
    keyLight.position.set(-280, 460, 520);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#2f63ff', 1.8);
    rimLight.position.set(360, 120, -240);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(26, 1, 10, 4000);
    camera.position.set(0, 40, 820);
    camera.lookAt(0, -10, 0);

    // ─── PART A: 3D Opening Luggage / Cargo Crate Packing Intro ───
    const crateGroup = new THREE.Group();
    const crateBodyMat = new THREE.MeshStandardMaterial({
      color: '#0b1628',
      metalness: 0.65,
      roughness: 0.34,
    });
    const crateTrimMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#2f63ff',
      emissiveIntensity: 0.7,
      metalness: 0.8,
      roughness: 0.2,
    });

    // Hollow open-top cargo case (4 walls + floor)
    const wallT = 8;
    const cw = 180, ch = 120, cd = 130;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(cw, wallT, cd), crateBodyMat);
    floor.position.y = -ch / 2;
    const front = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, wallT), crateBodyMat);
    front.position.z = cd / 2;
    const back = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, wallT), crateBodyMat);
    back.position.z = -cd / 2;
    const leftW = new THREE.Mesh(new THREE.BoxGeometry(wallT, ch, cd), crateBodyMat);
    leftW.position.x = -cw / 2;
    const rightW = new THREE.Mesh(new THREE.BoxGeometry(wallT, ch, cd), crateBodyMat);
    rightW.position.x = cw / 2;
    const rimFront = new THREE.Mesh(new THREE.BoxGeometry(cw + 8, 4, cd + 8), crateTrimMat);
    rimFront.position.y = ch / 2;
    crateGroup.add(floor, front, back, leftW, rightW, rimFront);

    // Hinged lid pivoted at back top edge
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, ch / 2, -cd / 2);
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(cw + 6, 12, cd + 6), crateBodyMat);
    lidMesh.position.set(0, 6, cd / 2);
    const lidStrip = new THREE.Mesh(new THREE.BoxGeometry(cw - 24, 3, 14), crateTrimMat);
    lidStrip.position.set(0, 13, cd / 2);
    lidPivot.add(lidMesh, lidStrip);
    crateGroup.add(lidPivot);

    // 5 glowing freight service parcels that descend & pack into the luggage crate
    const parcels: THREE.Mesh[] = FREIGHT_SERVICES.map((svc, idx) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(44, 32, 44),
        new THREE.MeshStandardMaterial({
          color: svc.caseColor,
          emissive: svc.accentColor,
          emissiveIntensity: 0.45,
          metalness: 0.5,
          roughness: 0.28,
        })
      );
      m.position.set((idx - 2) * 30, 260, (idx % 2 === 0 ? 1 : -1) * 20);
      crateGroup.add(m);
      return m;
    });
    scene.add(crateGroup);

    // ─── PART B: 3D Ring Carousel of 5 Dark Freight Service Cases ───
    const ringGroup = new THREE.Group();
    const caseGeo = new THREE.BoxGeometry(176, 208, 48);
    const sideMatBase = (color: string) =>
      new THREE.MeshStandardMaterial({
        color,
        metalness: 0.58,
        roughness: 0.36,
        transparent: true,
        opacity: 1,
      });

    const caseMeshes = FREIGHT_SERVICES.map((svc) => {
      const frontTex = makeCrateLabelTexture(svc);
      const frontMat = new THREE.MeshStandardMaterial({
        map: frontTex,
        metalness: 0.35,
        roughness: 0.42,
        transparent: true,
        opacity: 1,
      });
      const sideMat = sideMatBase(svc.caseColor);
      const mats = [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat];
      const mesh = new THREE.Mesh(caseGeo, mats);

      // Subtle glowing trim edge strip on top of every cargo case
      const topBar = new THREE.Mesh(
        new THREE.BoxGeometry(176, 3, 50),
        new THREE.MeshBasicMaterial({ color: svc.accentColor, transparent: true, opacity: 0.85 })
      );
      topBar.position.y = 105;
      mesh.add(topBar);

      ringGroup.add(mesh);
      return { mesh, mats, topBar };
    });

    // Signature Oat & Ember 3-layer glowing orbit TubeGeometry wrapping the center crate
    const orbitCurve = makeOrbitCurve();
    const orbitUniforms = {
      uLo: { value: 0 },
      uHi: { value: 1 },
      uTime: { value: 0 },
    };
    const buildGlowTube = (radius: number, hex: string, baseOp: number) => {
      const geo = new THREE.TubeGeometry(orbitCurve, 320, radius, 8, false);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          ...orbitUniforms,
          uColor: { value: new THREE.Color(hex) },
          uOp: { value: baseOp },
        },
        vertexShader: `
          varying float vU;
          void main() {
            vU = uv.x;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uLo;
          uniform float uHi;
          uniform float uTime;
          uniform vec3 uColor;
          uniform float uOp;
          varying float vU;
          void main() {
            float vis = smoothstep(uLo, uLo + 0.03, vU) * (1.0 - smoothstep(uHi - 0.01, uHi + 0.001, vU));
            float ends = smoothstep(0.0, 0.07, vU) * (1.0 - smoothstep(0.9, 1.0, vU));
            float flow = 0.60 + 0.40 * pow(0.5 + 0.5 * sin((3.0 * vU - 0.35 * uTime) * 6.28318), 5.0);
            float head = exp(-pow((uHi - vU) * 55.0, 2.0));
            vec3 col = uColor + vec3(0.35 * head);
            float a = uOp * (vis * ends * flow + 1.4 * head * step(uHi, 0.99));
            if (a < 0.01) discard;
            gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
          }
        `,
        transparent: true,
        depthWrite: false,
      });
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 3;
      return m;
    };

    const tubeCore = buildGlowTube(1.8, '#e0f2fe', 1.0);
    const tubeMid = buildGlowTube(4.6, '#38bdf8', 0.45);
    const tubeOuter = buildGlowTube(10.5, '#2f63ff', 0.16);
    ringGroup.add(tubeCore, tubeMid, tubeOuter);
    scene.add(ringGroup);

    const resize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let notifiedDone = false;
    const t0 = performance.now();

    const animate = (now: number) => {
      const elapsedSec = (now - t0) / 1000;
      orbitUniforms.uTime.value = elapsedSec;

      const introT = introStartRef.current ? Math.min(1, (now - introStartRef.current) / 2800) : 0;
      setIntroProgress((prev) => (Math.abs(prev - introT) > 0.01 ? introT : prev));

      if (introT < 1) {
        crateGroup.visible = true;
        ringGroup.visible = false;

        // 0.0 -> 0.25: Lid flips open; 0.1 -> 0.65: 5 items pack into luggage crate; 0.62 -> 1.0: Zoom & pan inside crate!
        const openK = eio(Math.min(1, introT / 0.26));
        lidPivot.rotation.x = -openK * 1.95;

        parcels.forEach((p, i) => {
          const pk = eio(Math.max(0, Math.min(1, (introT - (0.08 + i * 0.09)) / 0.34)));
          const restX = (i - 2) * 30;
          const restZ = (i % 2 === 0 ? 1 : -1) * 18;
          p.position.set(restX, (1 - pk) * 260 + pk * (-18), restZ);
          p.rotation.set((1 - pk) * 1.2, (1 - pk) * (i + 1) * 0.8, 0);
        });

        const zoomK = eio(Math.max(0, Math.min(1, (introT - 0.58) / 0.42)));
        crateGroup.rotation.y = -0.38 + introT * 0.52;
        crateGroup.rotation.x = 0.22 + zoomK * 0.35;
        camera.position.set(0, 80 - zoomK * 45, 580 - zoomK * 470);
        camera.lookAt(0, -10, 0);
      } else {
        if (!notifiedDone) {
          notifiedDone = true;
          onIntroComplete();
        }
        crateGroup.visible = false;
        ringGroup.visible = true;

        const w = container.clientWidth || 1200;
        const isSmall = w < 720;
        camera.position.set(0, isSmall ? 18 : 26, isSmall ? 760 : 690);
        camera.lookAt(0, -8, 0);

        // Smooth ring rotation
        currentOffsetRef.current += (targetOffsetRef.current - currentOffsetRef.current) * 0.1;
        const N = FREIGHT_SERVICES.length;
        const rx = isSmall ? 215 : 310;
        const rz = isSmall ? 260 : 340;

        caseMeshes.forEach(({ mesh, mats, topBar }, i) => {
          const theta = ((i - currentOffsetRef.current) / N) * Math.PI * 2;
          mesh.position.set(Math.sin(theta) * rx, -16, (Math.cos(theta) - 1) * rz);
          mesh.rotation.y = -theta * 0.28 + Math.sin(elapsedSec * 0.7 + i) * 0.025;
          mesh.rotation.x = Math.cos(elapsedSec * 0.5 + i) * 0.015;
          const vis = Math.max(0.18, Math.min(1, (Math.cos(theta) + 0.55) / 1.1));
          mats.forEach((m) => {
            m.opacity = vis;
          });
          (topBar.material as THREE.MeshBasicMaterial).opacity = 0.85 * vis;
        });

        // Animate glowing orbit line on switch
        const ol = orbitLineRef.current;
        if (ol.switching) {
          const k = Math.min(1, (now - ol.switchT) / 600);
          if (k < 0.45) {
            orbitUniforms.uLo.value = eio(k / 0.45);
            orbitUniforms.uHi.value = 1;
          } else {
            orbitUniforms.uLo.value = 0;
            orbitUniforms.uHi.value = eio((k - 0.45) / 0.55);
          }
          if (k >= 1) {
            ol.switching = false;
            orbitUniforms.uLo.value = 0;
            orbitUniforms.uHi.value = 1;
          }
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      renderer.dispose();
      pmrem.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onIntroComplete]);

  // Pointer drag / click left-or-right third to rotate carousel
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { down: true, startX: e.clientX, moved: false };
  };
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.down || !introDone) return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 55) {
      stepBy(dx < 0 ? 1 : -1);
      dragRef.current.moved = true;
      dragRef.current.down = false;
    }
  };
  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.moved && introDone && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width;
      if (relX < 0.34) stepBy(-1);
      else if (relX > 0.66) stepBy(1);
    }
    dragRef.current.down = false;
  };

  // Straight 3D perspective spoke tags emerging as camera zooms into the crate
  const spokeVis = introProgress > 0.45 && introProgress < 1;
  const spokeAlpha = spokeVis
    ? Math.min(1, (introProgress - 0.45) / 0.14) * (1 - Math.max(0, (introProgress - 0.84) / 0.16))
    : 0;
  const spokeExpand = Math.max(0.25, Math.min(1.65, (introProgress - 0.45) / 0.48));

  // Circle reveal mask opening from crate center into the 3D carousel
  const revealR = introProgress < 0.88 ? 0 : Math.min(140, ((introProgress - 0.88) / 0.12) * 140);

  return (
    <div
      className="relative w-full h-full select-none cursor-grab active:cursor-grabbing"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        dragRef.current.down = false;
      }}
    >
      {/* Three.js Canvas */}
      <div
        ref={containerRef}
        className="w-full h-full"
        style={
          introProgress >= 0.88 && introProgress < 1
            ? { clipPath: `circle(${revealR}% at 50% 50%)` }
            : undefined
        }
      />

      {/* Spoke Tags flying outward during crate zoom-in (Oat & Ember signature!) */}
      {spokeAlpha > 0.01 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden flex items-center justify-center"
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
                className="absolute px-4 py-1.5 rounded-sm bg-[#0b1628]/90 border border-sky-400/50 text-sky-100 font-anton tracking-[0.06em] uppercase text-lg md:text-2xl shadow-[0_0_24px_rgba(47,99,255,0.45)] whitespace-nowrap"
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

      {/* Intro caption while packing crate */}
      {introProgress < 0.85 && isInView && (
        <div className="pointer-events-none absolute bottom-12 inset-x-0 text-center font-mono text-[11px] tracking-[0.2em] uppercase text-sky-300/90">
          {introProgress < 0.55 ? 'Packing Freight Intelligence Into One Cargo Box…' : 'Entering Spotter Core Network…'}
        </div>
      )}
    </div>
  );
};
