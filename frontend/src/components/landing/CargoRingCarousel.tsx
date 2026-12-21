import React, { useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface FreightServiceItem {
  id: string;
  code: string;
  titleLines: [string, string];
  arcNotes: string;
  shortDesc: string;
  caseColor: string;
  accentColor: string;
  metricBadge: string;
}

export const FREIGHT_SERVICES: FreightServiceItem[] = [
  {
    id: 'weather',
    code: 'SRV-01',
    titleLines: ['WEATHER', 'RADAR'],
    arcNotes: 'Live Radar / NWS Alerts',
    shortDesc: 'Open-Meteo forecasts and live US National Weather Service alert polygons fused onto every highway mile.',
    caseColor: '#0b1220',
    accentColor: '#38bdf8',
    metricBadge: '48H FORECAST',
  },
  {
    id: 'routing',
    code: 'SRV-02',
    titleLines: ['CORRIDOR', 'ROUTING'],
    arcNotes: '3 Routes / Safety Rank',
    shortDesc: 'Three distinct highway alternatives ranked safety-first across wind, rain, snow, and travel duration.',
    caseColor: '#0c1224',
    accentColor: '#2f63ff',
    metricBadge: '3 ALTERNATIVES',
  },
  {
    id: 'rollover',
    code: 'SRV-03',
    titleLines: ['LOAD &', 'ROLLOVER'],
    arcNotes: 'Crosswind / Weight Rules',
    shortDesc: 'Dynamic gross-weight escalation (>30k / >40k lb) and perpendicular crosswind scoring for high-profile rigs.',
    caseColor: '#111521',
    accentColor: '#f59e0b',
    metricBadge: 'XWIND PHYSICS',
  },
  {
    id: 'windows',
    code: 'SRV-04',
    titleLines: ['DEPARTURE', 'WINDOWS'],
    arcNotes: '+0h to +24h / Optimal',
    shortDesc: 'Automated multi-hour simulation picks the safest departure window before your truck leaves the yard.',
    caseColor: '#091820',
    accentColor: '#10b981',
    metricBadge: 'BEST SLOT',
  },
  {
    id: 'ops',
    code: 'SRV-05',
    titleLines: ['DISPATCH', 'OPS & HOS'],
    arcNotes: '11h/10h / Driver Brief',
    shortDesc: 'FMCSA rest-break ETAs, multi-stop waypoints, shareable route URLs, and one-click driver briefs.',
    caseColor: '#111026',
    accentColor: '#a78bfa',
    metricBadge: 'FMCSA HOS',
  },
];

function makeCorrugatedTexture(baseHex: string, sideBump = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 360;
  const ctx = c.getContext('2d')!;

  if (sideBump) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 360);
    for (let x = 24; x < 488; x += 26) {
      ctx.fillStyle = '#c8c8c8';
      ctx.fillRect(x, 20, 10, 320);
      ctx.fillStyle = '#404040';
      ctx.fillRect(x + 10, 20, 6, 320);
    }
  } else {
    const grad = ctx.createLinearGradient(0, 0, 512, 360);
    grad.addColorStop(0, baseHex);
    grad.addColorStop(1, '#04070e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 360);

    for (let x = 24; x < 488; x += 26) {
      ctx.fillStyle = 'rgba(255,255,255,0.032)';
      ctx.fillRect(x, 18, 10, 324);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + 10, 18, 6, 324);
    }

    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, 488, 336);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = sideBump ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeFrontPanelTexture(svc: FreightServiceItem): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 448;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 640, 448);
  grad.addColorStop(0, '#101a2c');
  grad.addColorStop(0.55, svc.caseColor);
  grad.addColorStop(1, '#04070e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 448);

  // Corrugated steel vertical ribs
  for (let x = 20; x < 620; x += 28) {
    ctx.fillStyle = 'rgba(255,255,255,0.032)';
    ctx.fillRect(x, 18, 11, 412);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x + 11, 18, 6, 412);
  }

  // Brushed frame
  ctx.strokeStyle = 'rgba(203,213,225,0.22)';
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, 612, 420);

  // Top accent bar + code
  ctx.fillStyle = svc.accentColor;
  ctx.fillRect(42, 42, 74, 6);
  ctx.font = '600 22px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(svc.code, 130, 52);

  // Main condensed title
  ctx.fillStyle = '#f8fafc';
  ctx.font = '400 76px "Anton", Impact, sans-serif';
  ctx.fillText(svc.titleLines[0], 42, 168);
  ctx.fillText(svc.titleLines[1], 42, 246);

  // Accent spec badge
  ctx.fillStyle = svc.accentColor;
  ctx.beginPath();
  ctx.roundRect(42, 286, 368, 92, 10);
  ctx.fill();

  ctx.fillStyle = '#040812';
  ctx.font = '700 23px "Archivo", system-ui, sans-serif';
  ctx.fillText(svc.metricBadge, 62, 326);
  ctx.font = '600 18px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(svc.arcNotes.toUpperCase(), 62, 358);

  // Small handling stencil marks (bottom-right, matching shipping case look)
  ctx.strokeStyle = 'rgba(226,232,240,0.48)';
  ctx.lineWidth = 3;
  ctx.strokeRect(508, 336, 42, 42);
  ctx.beginPath();
  ctx.moveTo(522, 366);
  ctx.lineTo(522, 348);
  ctx.lineTo(516, 354);
  ctx.moveTo(522, 348);
  ctx.lineTo(528, 354);
  ctx.moveTo(536, 366);
  ctx.lineTo(536, 348);
  ctx.lineTo(530, 354);
  ctx.moveTo(536, 348);
  ctx.lineTo(542, 354);
  ctx.stroke();

  ctx.strokeRect(558, 336, 42, 42);
  ctx.beginPath();
  ctx.moveTo(568, 348);
  ctx.lineTo(590, 348);
  ctx.lineTo(579, 368);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = 'rgba(148,163,184,0.5)';
  ctx.font = '500 15px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('SPOTTER FREIGHT SUITE • INTERACTIVE MODULE', 42, 412);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeFloorGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  grad.addColorStop(0, 'rgba(47,99,255,0.22)');
  grad.addColorStop(0.42, 'rgba(56,189,248,0.20)');
  grad.addColorStop(0.54, 'rgba(56,189,248,0.06)');
  grad.addColorStop(1, 'rgba(4,8,18,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface CargoRingCarouselProps {
  activeIdx: number;
  onActiveChange: (idx: number) => void;
  interactive: boolean;
}

const N = FREIGHT_SERVICES.length;

const modN = (v: number) => ((v % N) + N) % N;

export const CargoRingCarousel: React.FC<CargoRingCarouselProps> = ({
  activeIdx,
  onActiveChange,
  interactive,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const targetOffsetRef = useRef(activeIdx);
  const currentOffsetRef = useRef(activeIdx);
  const velocityRef = useRef(0);
  const activeIdxRef = useRef(activeIdx);
  const onActiveChangeRef = useRef(onActiveChange);
  const interactiveRef = useRef(interactive);
  const pointerTiltRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef({
    down: false,
    startX: 0,
    lastX: 0,
    lastTime: 0,
    moved: false,
    pointerId: -1,
  });

  activeIdxRef.current = activeIdx;
  onActiveChangeRef.current = onActiveChange;
  interactiveRef.current = interactive;

  // Shortest-path spin whenever activeIdx changes externally (arrows / dots / click)
  useEffect(() => {
    const curTargetMod = modN(Math.round(targetOffsetRef.current));
    let delta = activeIdx - curTargetMod;
    if (delta > N / 2) delta -= N;
    if (delta < -N / 2) delta += N;
    if (delta !== 0) {
      targetOffsetRef.current += delta;
      velocityRef.current = 0;
    }
  }, [activeIdx]);

  const emitIndexFromOffset = useCallback((offset: number) => {
    const next = modN(Math.round(offset));
    if (next !== activeIdxRef.current) {
      onActiveChangeRef.current(next);
    }
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.65;

    const keyLight = new THREE.DirectionalLight('#dbeafe', 2.2);
    keyLight.position.set(-220, 420, 520);
    scene.add(keyLight);

    const ringBounce = new THREE.PointLight('#38bdf8', 3.4, 900, 1.4);
    ringBounce.position.set(0, 18, -30);
    scene.add(ringBounce);

    const rimLight = new THREE.DirectionalLight('#2f63ff', 1.8);
    rimLight.position.set(360, 180, -320);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(28, 1, 10, 4000);
    camera.position.set(0, 14, 920);
    camera.lookAt(0, -16, 0);

    const stageGroup = new THREE.Group();
    stageGroup.position.y = 24;
    scene.add(stageGroup);

    // Subtle reflective obsidian floor bounce glow under the ring
    const floorGlowTex = makeFloorGlowTexture();
    const floorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(760, 760),
      new THREE.MeshBasicMaterial({
        map: floorGlowTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.y = -62;
    stageGroup.add(floorGlow);

    // Iconic glowing horizontal cyan/cobalt halo ring behind/through the orbiting crates
    const ringGeoCore = new THREE.TorusGeometry(224, 2.2, 16, 128);
    const ringGeoMid = new THREE.TorusGeometry(224, 6.2, 16, 128);
    const ringGeoOuter = new THREE.TorusGeometry(224, 14, 16, 128);
    const ringMatCore = new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.95 });
    const ringMatMid = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ringMatOuter = new THREE.MeshBasicMaterial({
      color: '#2f63ff',
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glowRing = new THREE.Group();
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = -10;
    glowRing.add(
      new THREE.Mesh(ringGeoCore, ringMatCore),
      new THREE.Mesh(ringGeoMid, ringMatMid),
      new THREE.Mesh(ringGeoOuter, ringMatOuter)
    );
    stageGroup.add(glowRing);

    // 5 compact armored shipping/flight crates (straight upright framing, dark steel tops)
    const boxW = 136;
    const boxH = 94;
    const boxD = 80;
    const crateGeo = new THREE.BoxGeometry(boxW, boxH, boxD);
    const bumpTex = makeCorrugatedTexture('#0b1220', true);
    const capGeo = new THREE.BoxGeometry(10, 10, 10);
    const capMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      metalness: 0.9,
      roughness: 0.28,
    });
    // Thin front-edge LED accent bar (NO giant colored slab covering the roof!)
    const strapGeo = new THREE.BoxGeometry(boxW - 14, 3, 3);
    const texturesToDispose: THREE.Texture[] = [floorGlowTex, bumpTex];
    const crateGroups: THREE.Group[] = [];
    const pickTargets: THREE.Mesh[] = [];
    const accentBars: THREE.MeshBasicMaterial[] = [];

    const cornerCoords: [number, number, number][] = [];
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          cornerCoords.push([sx * (boxW / 2 - 4), sy * (boxH / 2 - 4), sz * (boxD / 2 - 4)]);
        }
      }
    }

    FREIGHT_SERVICES.forEach((svc, idx) => {
      const group = new THREE.Group();
      const sideTex = makeCorrugatedTexture(svc.caseColor, false);
      const frontTex = makeFrontPanelTexture(svc);
      texturesToDispose.push(sideTex, frontTex);

      const sideMat = new THREE.MeshStandardMaterial({
        map: sideTex,
        bumpMap: bumpTex,
        bumpScale: 1.1,
        metalness: 0.65,
        roughness: 0.36,
      });
      const frontMat = new THREE.MeshStandardMaterial({
        map: frontTex,
        bumpMap: bumpTex,
        bumpScale: 0.6,
        metalness: 0.38,
        roughness: 0.38,
      });

      const body = new THREE.Mesh(crateGeo, [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat]);
      body.userData.serviceIndex = idx;
      group.add(body);
      pickTargets.push(body);

      // Reinforced brushed-steel corner protectors (flight-case silhouette)
      cornerCoords.forEach(([x, y, z]) => {
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(x, y, z);
        group.add(cap);
      });

      // Subtle glowing service-colored LED top trim
      const barMat = new THREE.MeshBasicMaterial({
        color: svc.accentColor,
        transparent: true,
        opacity: 0.8,
      });
      accentBars.push(barMat);
      const topTrim = new THREE.Mesh(strapGeo, barMat);
      topTrim.position.set(0, boxH / 2 + 0.5, boxD / 2 - 1);
      group.add(topTrim);

      stageGroup.add(group);
      crateGroups.push(group);
    });

    // Subtle atmospheric haze particles (lightweight, replaces video mist)
    const pCount = 120;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 120 + Math.random() * 420;
      pPos[i * 3] = Math.cos(a) * r;
      pPos[i * 3 + 1] = -70 + Math.random() * 210;
      pPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: '#7dd3fc',
      size: 2.8,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dust = new THREE.Points(pGeo, pMat);
    stageGroup.add(dust);

    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();

    // Real 1:1 pointer dragging + inertia + direct crate clicking
    const onPointerDown = (e: PointerEvent) => {
      if (!interactiveRef.current) return;
      dragRef.current = {
        down: true,
        startX: e.clientX,
        lastX: e.clientX,
        lastTime: performance.now(),
        moved: false,
        pointerId: e.pointerId,
      };
      velocityRef.current = 0;
      renderer.domElement.style.cursor = 'grabbing';
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic event fallback
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        pointerTiltRef.current.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        pointerTiltRef.current.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      }

      const d = dragRef.current;
      if (!d.down || !interactiveRef.current) return;
      const now = performance.now();
      const dx = e.clientX - d.lastX;
      const dt = Math.max(8, now - d.lastTime);
      d.lastX = e.clientX;
      d.lastTime = now;
      if (Math.abs(e.clientX - d.startX) > 6) d.moved = true;

      // Drag right pulls crates right (decreases index), drag left spins forward
      const stepDelta = -dx / Math.max(150, rect.width * 0.22);
      targetOffsetRef.current += stepDelta;
      currentOffsetRef.current += stepDelta * 0.85;
      velocityRef.current = (stepDelta / dt) * 16.6;
      emitIndexFromOffset(currentOffsetRef.current);
    };

    const onPointerUp = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d.down) return;
      d.down = false;
      renderer.domElement.style.cursor = 'grab';
      try {
        if (d.pointerId >= 0) renderer.domElement.releasePointerCapture(d.pointerId);
      } catch {
        // Ignore if already released
      }

      if (!d.moved && interactiveRef.current) {
        // Check if user directly clicked one of the 3D crates
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(pickTargets, false);
        if (hits.length > 0) {
          const hitIdx = hits[0].object.userData.serviceIndex as number;
          onActiveChangeRef.current(hitIdx);
          return;
        }
        // Fallback: click left/right third steps ring by 1
        const relX = (e.clientX - rect.left) / rect.width;
        if (relX < 0.34) onActiveChangeRef.current(modN(activeIdxRef.current - 1));
        else if (relX > 0.66) onActiveChangeRef.current(modN(activeIdxRef.current + 1));
      } else {
        // Apply brief momentum & snap cleanly to nearest crate
        const projected = targetOffsetRef.current + velocityRef.current * 8;
        const snapped = Math.round(projected);
        targetOffsetRef.current = snapped;
        emitIndexFromOffset(snapped);
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.style.touchAction = 'pan-y';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const resize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    const t0 = performance.now();

    const animate = (now: number) => {
      const t = (now - t0) / 1000;
      const w = container.clientWidth || 1200;
      const isSmall = w < 768;

      if (!dragRef.current.down) {
        currentOffsetRef.current += (targetOffsetRef.current - currentOffsetRef.current) * 0.1;
      }

      // Level, straight-on camera framing (no steep downward tilt or giant box tops)
      const camX = pointerTiltRef.current.x * (isSmall ? 14 : 26);
      const camY = (isSmall ? 12 : 16) - pointerTiltRef.current.y * 8;
      const camZ = isSmall ? 1080 : 920;
      camera.position.x += (camX - camera.position.x) * 0.06;
      camera.position.y += (camY - camera.position.y) * 0.06;
      camera.position.z += (camZ - camera.position.z) * 0.06;
      camera.lookAt(0, -16, 0);

      // Pulse the cyan halo ring
      const pulse = 0.92 + Math.sin(t * 2.1) * 0.08;
      ringMatMid.opacity = 0.40 * pulse;
      ringMatOuter.opacity = 0.17 * pulse;
      ringBounce.intensity = 3.0 * pulse;
      dust.rotation.y = t * 0.04;

      const rx = isSmall ? 205 : 272;
      const rz = isSmall ? 175 : 210;

      crateGroups.forEach((group, i) => {
        const theta = ((i - currentOffsetRef.current) / N) * Math.PI * 2;
        const focus = Math.max(0, Math.cos(theta)); // 1 when front-center
        const bob = Math.sin(t * 1.4 + i * 1.3) * 3;
        group.position.set(
          Math.sin(theta) * rx,
          -4 + bob + focus * 4,
          Math.cos(theta) * rz - 60
        );
        // Keep crates straight & upright facing forward as they orbit
        group.rotation.y = Math.sin(theta) * 0.24;
        const s = 0.80 + focus * 0.20;
        group.scale.setScalar(s);
        accentBars[i].opacity = 0.35 + focus * 0.65;
      });

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      texturesToDispose.forEach((t) => t.dispose());
      crateGeo.dispose();
      capGeo.dispose();
      capMat.dispose();
      strapGeo.dispose();
      ringGeoCore.dispose();
      ringGeoMid.dispose();
      ringGeoOuter.dispose();
      ringMatCore.dispose();
      ringMatMid.dispose();
      ringMatOuter.dispose();
      floorGlow.geometry.dispose();
      (floorGlow.material as THREE.Material).dispose();
      pGeo.dispose();
      pMat.dispose();
      accentBars.forEach((m) => m.dispose());
      pmrem.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [emitIndexFromOffset]);

  return <div ref={containerRef} className="w-full h-full select-none" />;
};
