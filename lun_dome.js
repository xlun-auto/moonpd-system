/**
 * PROJECT LUN — 1st-Person Glass Dome Command Deck 3D Engine
 * Endless Martian Horizon + Real-Time Sky Mood + Indoor Rune Hologram Consoles
 * Mobile & Desktop Optimized (Touch/Mouse 360° Gaze + One-Tap Console Focus)
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Html, Lightformer, Sparkles, Stars } from '@react-three/drei';

const h = React.createElement;

const PREFERS_REDUCED_MOTION =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DEFAULT_GAME_STATE = {
  tracks: {
    'TRK-01': { id: 'TRK-01', name: '핵심업무', completed: 1, total: 3, rate: 0.33 },
    'TRK-02': { id: 'TRK-02', name: '일상루틴', completed: 1, total: 3, rate: 0.33 },
    'TRK-03': { id: 'TRK-03', name: '미래자산·이직', completed: 1, total: 3, rate: 0.33 },
    'TRK-04': { id: 'TRK-04', name: '건강·라이프', completed: 1, total: 3, rate: 0.33 },
  },
  stats: {
    level: 2,
    levelTitle: '개척 사령부',
    bytes: 480,
    powerKw: 45,
    oxygenPct: 75,
    totalJobs: 0,
    savedJobs: 0,
  },
  mood: 'auto',
};

// Sky & lighting presets for Dawn / Day / Sunset / Night
const SKY_MOODS = {
  dawn: {
    bg: '#2c1b30',
    fog: '#4a2a3f',
    sunPos: [28, 9, -36],
    sunColor: '#ffaa82',
    sunInt: 2.0,
    hemiSky: '#ffb8a0',
    hemiGround: '#241628',
    hemiInt: 0.72,
    terrainColor: '#b85338',
    starOpacity: 0.35,
    aurora: false,
    label: '아침 노을',
  },
  day: {
    bg: '#592d22',
    fog: '#7d3e2a',
    sunPos: [22, 26, -24],
    sunColor: '#ffd7b0',
    sunInt: 2.55,
    hemiSky: '#ffcfb0',
    hemiGround: '#3d1e15',
    hemiInt: 0.85,
    terrainColor: '#c95e38',
    starOpacity: 0.0,
    aurora: false,
    label: '화성 대낮',
  },
  sunset: {
    bg: '#241122',
    fog: '#542126',
    sunPos: [-28, 6.5, -34],
    sunColor: '#ff7b3b',
    sunInt: 2.25,
    hemiSky: '#ff9666',
    hemiGround: '#1f101a',
    hemiInt: 0.68,
    terrainColor: '#b0482b',
    starOpacity: 0.45,
    aurora: false,
    label: '저녁 석양',
  },
  night: {
    bg: '#060a17',
    fog: '#0c1328',
    sunPos: [-16, 18, -32],
    sunColor: '#7eb2ff',
    sunInt: 0.85,
    hemiSky: '#4e6aa8',
    hemiGround: '#0a0d1a',
    hemiInt: 0.48,
    terrainColor: '#592822',
    starOpacity: 1.0,
    aurora: true,
    label: '밤 별하늘',
  },
};

function resolveMoodKey(moodPref) {
  if (moodPref && SKY_MOODS[moodPref]) return moodPref;
  const hr = new Date().getHours();
  if (hr >= 5 && hr < 9) return 'dawn';
  if (hr >= 9 && hr < 17) return 'day';
  if (hr >= 17 && hr < 20) return 'sunset';
  return 'night';
}

// Target yaw (radians, 0 = -Z straight ahead) and pitch for each indoor console
const CONSOLE_VIEWS = {
  missions: { yaw: 0.0, pitch: -0.08 },
  'TRK-01': { yaw: 0.25, pitch: -0.02 },
  'TRK-02': { yaw: -0.18, pitch: -0.04 },
  'TRK-03': { yaw: 0.0, pitch: -0.08 },
  'TRK-04': { yaw: -0.35, pitch: -0.02 },
  radar_jobs: { yaw: 0.68, pitch: -0.05 },
  warroom_hub: { yaw: -0.68, pitch: -0.06 },
  research_lab: { yaw: 1.28, pitch: -0.06 },
};

/* ============================================================================
   1. Silky-Smooth 1st-Person Gaze Controller (Drag/Swipe + One-Tap Focus)
   ============================================================================ */
function FirstPersonLookRig({ selectedStation, drawerOpen, screensaverMode, resetSignal }) {
  const { camera, gl, size } = useThree();
  const yawRef = useRef(0);
  const pitchRef = useRef(-0.04);
  const targetYawRef = useRef(0);
  const targetPitchRef = useRef(-0.04);
  const draggingRef = useRef(false);
  const lastPtrRef = useRef({ x: 0, y: 0 });
  const euler = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), []);

  // Pointer drag / mobile touch swipe look-around
  useEffect(() => {
    const dom = gl.domElement;
    const onDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      draggingRef.current = true;
      lastPtrRef.current = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e) => {
      if (!draggingRef.current) return;
      const dx = e.clientX - lastPtrRef.current.x;
      const dy = e.clientY - lastPtrRef.current.y;
      lastPtrRef.current = { x: e.clientX, y: e.clientY };
      targetYawRef.current += dx * 0.0042;
      targetPitchRef.current = THREE.MathUtils.clamp(targetPitchRef.current + dy * 0.0032, -0.38, 0.52);
    };
    const onUp = () => {
      draggingRef.current = false;
    };

    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [gl]);

  // Smoothly focus gaze when a console is selected
  useEffect(() => {
    if (screensaverMode) return;
    if (selectedStation && CONSOLE_VIEWS[selectedStation]) {
      const v = CONSOLE_VIEWS[selectedStation];
      // Slight left yaw offset when floating right drawer is open on desktop
      const drawerOffset = drawerOpen && size.width > 960 ? -0.22 : 0;
      targetYawRef.current = v.yaw + drawerOffset;
      targetPitchRef.current = v.pitch;
    }
  }, [selectedStation, drawerOpen, screensaverMode, size.width]);

  useEffect(() => {
    if (resetSignal > 0) {
      targetYawRef.current = 0;
      targetPitchRef.current = -0.04;
    }
  }, [resetSignal]);

  useFrame((state, delta) => {
    camera.position.set(0, 1.72, 0.35);

    if (screensaverMode && !draggingRef.current && !PREFERS_REDUCED_MOTION) {
      // Gentle panoramic sweep across the Martian horizon in LUN STANDBY
      targetYawRef.current = Math.sin(state.clock.elapsedTime * 0.14) * 0.85;
      targetPitchRef.current = 0.02 + Math.sin(state.clock.elapsedTime * 0.09) * 0.05;
    }

    const lerpAmt = PREFERS_REDUCED_MOTION ? 1 : Math.min(1, delta * 5.2);
    yawRef.current = THREE.MathUtils.lerp(yawRef.current, targetYawRef.current, lerpAmt);
    pitchRef.current = THREE.MathUtils.lerp(pitchRef.current, targetPitchRef.current, lerpAmt);

    euler.set(pitchRef.current, yawRef.current, 0, 'YXZ');
    camera.quaternion.setFromEuler(euler);
  });

  return null;
}

/* ============================================================================
   2. Endless Martian Horizon Terrain & Distant Mountain Ridges
   ============================================================================ */
function MartianHorizonWorld({ terrainColor, aurora }) {
  const groundGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(140, 140, 48, 48);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      let y = -0.08;
      if (r > 8.5) {
        const blend = THREE.MathUtils.clamp((r - 8.5) / 6, 0, 1);
        const dunes =
          Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.95 +
          Math.sin(x * 0.32 + z * 0.25) * 0.38;
        // Distant Martian mesa/mountain rim around the horizon
        const rim = r > 32 ? Math.pow((r - 32) / 14, 1.55) * (2.6 + Math.sin(Math.atan2(z, x) * 7) * 1.45) : 0;
        y += (dunes + rim) * blend;
      }
      pos.setY(i, y);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  const boulders = useMemo(
    () => [
      { pos: [-7.2, 0.25, -11.5], scale: [0.9, 0.55, 0.75] },
      { pos: [8.4, 0.3, -10.8], scale: [1.1, 0.6, 0.85] },
      { pos: [2.2, 0.2, -18.5], scale: [1.4, 0.7, 1.1] },
      { pos: [-15.5, 0.45, -18.2], scale: [1.9, 1.1, 1.4] },
      { pos: [16.8, 0.5, -17.5], scale: [2.1, 1.2, 1.6] },
      { pos: [-14.0, 0.35, 6.5], scale: [1.3, 0.7, 1.0] },
      { pos: [14.5, 0.35, 7.2], scale: [1.4, 0.75, 1.1] },
    ],
    []
  );

  return h(
    'group',
    { name: 'MartianHorizonWorld' },
    h(
      'mesh',
      { geometry: groundGeo, receiveShadow: true },
      h('meshStandardMaterial', { color: terrainColor, roughness: 0.92, metalness: 0.04, flatShading: true })
    ),
    ...boulders.map((b, i) =>
      h(
        'mesh',
        { key: `boulder-${i}`, position: b.pos, scale: b.scale, rotation: [0.15, i * 0.9, 0.1] },
        h('dodecahedronGeometry', { args: [1, 0] }),
        h('meshStandardMaterial', { color: '#7a311e', roughness: 0.92, flatShading: true })
      )
    ),
    // Nighttime Martian Aurora Ribbon high in the sky
    aurora &&
      h(
        'mesh',
        { position: [0, 18, -36], rotation: [0.18, 0, 0.06] },
        h('planeGeometry', { args: [68, 7.5, 16, 2] }),
        h('meshBasicMaterial', {
          color: '#34d399',
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
  );
}

/* ============================================================================
   3. Exterior Reactive Base Structures (Visible Through 360° Glass Dome!)
   ============================================================================ */
function ExteriorWindTurbine({ pos, height, rate }) {
  const rotorRef = useRef();
  useFrame((_, delta) => {
    if (!rotorRef.current) return;
    const motionScale = PREFERS_REDUCED_MOTION ? 0.15 : 1;
    rotorRef.current.rotation.z -= delta * (0.6 + rate * 3.8) * motionScale;
  });

  return h(
    'group',
    { position: pos, rotation: [0, 0.38, 0] },
    h(
      'mesh',
      { position: [0, height / 2, 0] },
      h('cylinderGeometry', { args: [0.12, 0.24, height, 8] }),
      h('meshStandardMaterial', { color: '#dce3ed', roughness: 0.55, flatShading: true })
    ),
    h(
      'mesh',
      { position: [0, height + 0.15, 0.1] },
      h('boxGeometry', { args: [0.38, 0.38, 0.78] }),
      h('meshStandardMaterial', { color: '#cbd5e1', roughness: 0.5, flatShading: true })
    ),
    h(
      'mesh',
      { position: [0, height + 0.42, 0.05] },
      h('sphereGeometry', { args: [0.12, 8, 8] }),
      h('meshStandardMaterial', { color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 0.8 + rate * 2.2, toneMapped: false })
    ),
    h(
      'group',
      { ref: rotorRef, position: [0, height + 0.15, 0.52] },
      ...[0, 1, 2].map((b) =>
        h(
          'group',
          { key: `eb-${b}`, rotation: [0, 0, (b * Math.PI * 2) / 3] },
          h(
            'mesh',
            { position: [0, 1.25, 0] },
            h('boxGeometry', { args: [0.18, 2.35, 0.05] }),
            h('meshStandardMaterial', { color: '#f1f5f9', roughness: 0.5, flatShading: true })
          )
        )
      )
    )
  );
}

function ExteriorRover({ radius, phase, dir, rate }) {
  const ref = useRef();
  const angRef = useRef(phase);
  const active = rate > 0;

  useFrame((_, delta) => {
    if (!ref.current) return;
    const speed = active ? (0.06 + rate * 0.12) * dir * (PREFERS_REDUCED_MOTION ? 0.15 : 1) : 0;
    angRef.current += delta * speed;
    const a = angRef.current;
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius - 3;
    const an = a + 0.03 * dir;
    ref.current.position.set(x, 0.38, z);
    ref.current.rotation.y = Math.atan2(Math.cos(an) * radius - x, Math.sin(an) * radius - 3 - z);
  });

  return h(
    'group',
    { ref, position: [Math.cos(phase) * radius, 0.38, Math.sin(phase) * radius - 3] },
    h(
      'mesh',
      null,
      h('boxGeometry', { args: [0.75, 0.38, 1.2] }),
      h('meshStandardMaterial', { color: '#e6a856', roughness: 0.55, flatShading: true })
    ),
    h(
      'mesh',
      { position: [0, 0.08, 0.64] },
      h('boxGeometry', { args: [0.5, 0.14, 0.08] }),
      h('meshStandardMaterial', {
        color: active ? '#fffbeb' : '#475569',
        emissive: '#fde68a',
        emissiveIntensity: active ? 2.4 : 0.15,
        toneMapped: false,
      })
    ),
    active &&
      h(
        'mesh',
        { position: [0, 0.02, 1.85], rotation: [-Math.PI / 2, 0, 0] },
        h('coneGeometry', { args: [0.68, 2.3, 10, 1, true] }),
        h('meshBasicMaterial', { color: '#fef08a', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
      )
  );
}

function ExteriorHabitat({ pos, rotY, rate }) {
  const glow = 0.35 + rate * 2.1;
  return h(
    'group',
    { position: pos, rotation: [0, rotY, 0] },
    h(
      'mesh',
      { position: [0, 0.9, 0], rotation: [0, 0, Math.PI / 2] },
      h('cylinderGeometry', { args: [0.95, 0.95, 3.2, 10] }),
      h('meshStandardMaterial', { color: '#dce2ec', roughness: 0.6, flatShading: true })
    ),
    h(
      'mesh',
      { position: [0, 1.05, 0.94] },
      h('boxGeometry', { args: [1.6, 0.36, 0.08] }),
      h('meshStandardMaterial', { color: '#5eead4', emissive: '#10b981', emissiveIntensity: glow, toneMapped: false })
    ),
    h('pointLight', { position: [0, 1.4, 1.4], color: '#10b981', intensity: glow * 1.1, distance: 8, decay: 2 })
  );
}

/* ============================================================================
   4. Interior 360° Geodesic Glass Dome Architecture + Floor Rune Magic Circle
   ============================================================================ */
function GlassDomeInterior({ trk3Rate }) {
  const outerRingRef = useRef();
  const innerRingRef = useRef();

  useFrame((_, delta) => {
    if (PREFERS_REDUCED_MOTION) return;
    if (outerRingRef.current) outerRingRef.current.rotation.z += delta * 0.12;
    if (innerRingRef.current) innerRingRef.current.rotation.z -= delta * 0.2;
  });

  const runeIntensity = 0.65 + trk3Rate * 1.45;

  return h(
    'group',
    { name: 'GlassDomeInterior' },
    // Command Deck Circular Floor
    h(
      'mesh',
      { position: [0, 0, 0], receiveShadow: true },
      h('cylinderGeometry', { args: [6.8, 7.0, 0.14, 32] }),
      h('meshStandardMaterial', { color: '#131826', roughness: 0.34, metalness: 0.62 })
    ),
    // Glowing LUN Rune Magic Circle on the floor!
    h(
      'mesh',
      { ref: outerRingRef, position: [0, 0.08, -1.6], rotation: [-Math.PI / 2, 0, 0] },
      h('ringGeometry', { args: [2.15, 2.26, 6] }),
      h('meshBasicMaterial', { color: '#ff9f0a', transparent: true, opacity: 0.42 + trk3Rate * 0.35, side: THREE.DoubleSide })
    ),
    h(
      'mesh',
      { ref: innerRingRef, position: [0, 0.085, -1.6], rotation: [-Math.PI / 2, 0, 0] },
      h('ringGeometry', { args: [1.45, 1.53, 8] }),
      h('meshBasicMaterial', { color: '#38bdf8', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    ),
    // Low Perimeter Bulkhead Wall (leaves 360° panoramic glass wide open above y=0.68!)
    h(
      'mesh',
      { position: [0, 0.36, 0] },
      h('cylinderGeometry', { args: [6.65, 6.75, 0.62, 24, 1, true] }),
      h('meshStandardMaterial', { color: '#1b2234', roughness: 0.55, metalness: 0.45, side: THREE.DoubleSide })
    ),
    // Warm Amber Interior Perimeter LED Strip
    h(
      'mesh',
      { position: [0, 0.68, 0], rotation: [Math.PI / 2, 0, 0] },
      h('torusGeometry', { args: [6.6, 0.035, 8, 48] }),
      h('meshStandardMaterial', { color: '#ffb340', emissive: '#ff9f0a', emissiveIntensity: runeIntensity, toneMapped: false })
    ),
    // Overhead Geodesic Glass Dome Structural Ribs (Titanium Frame)
    h(
      'mesh',
      { position: [0, 0.5, 0] },
      h('sphereGeometry', { args: [6.85, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.49] }),
      h('meshStandardMaterial', { color: '#2b354a', wireframe: true, roughness: 0.38, metalness: 0.72 })
    ),
    // Subtle translucent glass dome tint
    h(
      'mesh',
      { position: [0, 0.5, 0] },
      h('sphereGeometry', { args: [6.82, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.49] }),
      h('meshStandardMaterial', {
        color: '#8bb8ff',
        transparent: true,
        opacity: 0.045,
        roughness: 0.1,
        metalness: 0.2,
        side: THREE.BackSide,
        depthWrite: false,
      })
    )
  );
}

/* ============================================================================
   5. Four Interactive Indoor 3D Rune Hologram Consoles
   ============================================================================ */
function IndoorRuneConsoles({ gameState, selectedStation, onSelect, screensaverMode, burstSignal }) {
  const coreRef = useRef();
  const radarSweepRef = useRef();
  const crystalRef = useRef();
  const burstRef = useRef(0);

  useEffect(() => {
    if (burstSignal > 0) burstRef.current = 1.8;
  }, [burstSignal]);

  useFrame((state, delta) => {
    if (burstRef.current > 0) burstRef.current = Math.max(0, burstRef.current - delta * 1.1);
    if (PREFERS_REDUCED_MOTION) return;
    const t = state.clock.elapsedTime;
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * (0.65 + burstRef.current * 1.8);
      coreRef.current.rotation.x = Math.sin(t * 0.9) * 0.25;
      coreRef.current.position.y = 1.52 + Math.sin(t * 1.8) * 0.06;
    }
    if (radarSweepRef.current) {
      radarSweepRef.current.rotation.z -= delta * 1.6;
    }
    if (crystalRef.current) {
      crystalRef.current.rotation.y -= delta * 1.1;
      crystalRef.current.position.y = 1.48 + Math.cos(t * 1.6) * 0.05;
    }
  });

  const tracks = gameState.tracks || DEFAULT_GAME_STATE.tracks;
  const stats = gameState.stats || DEFAULT_GAME_STATE.stats;
  const avgPct = Math.round(
    (((tracks['TRK-01']?.rate || 0) +
      (tracks['TRK-02']?.rate || 0) +
      (tracks['TRK-03']?.rate || 0) +
      (tracks['TRK-04']?.rate || 0)) /
      4) *
      100
  );
  const trk3Rate = tracks['TRK-03']?.rate ?? 0.33;

  return h(
    'group',
    { name: 'IndoorRuneConsoles' },

    /* --- Console 1: Front Center — 룬 미션 코어 (4대 트랙) --- */
    h(
      'group',
      {
        position: [0, 0.07, -3.25],
        onClick: (e) => {
          e.stopPropagation();
          onSelect('missions');
        },
      },
      h(
        'mesh',
        { position: [0, 0.45, 0] },
        h('cylinderGeometry', { args: [0.58, 0.72, 0.9, 6] }),
        h('meshStandardMaterial', { color: '#1e2638', roughness: 0.45, metalness: 0.55, flatShading: true })
      ),
      h(
        'mesh',
        { position: [0, 0.92, 0], rotation: [-Math.PI / 2, 0, 0] },
        h('ringGeometry', { args: [0.42, 0.54, 6] }),
        h('meshBasicMaterial', { color: '#ff9f0a', transparent: true, opacity: 0.85, side: THREE.DoubleSide })
      ),
      h(
        'mesh',
        { ref: coreRef, position: [0, 1.52, 0] },
        h('octahedronGeometry', { args: [0.34, 0] }),
        h('meshStandardMaterial', {
          color: '#ffd166',
          emissive: '#ff9f0a',
          emissiveIntensity: 1.3 + trk3Rate * 1.4 + burstRef.current,
          roughness: 0.18,
          toneMapped: false,
        })
      ),
      h('pointLight', { position: [0, 1.55, 0.3], color: '#ff9f0a', intensity: 1.5 + trk3Rate * 1.2, distance: 6, decay: 2 }),
      !screensaverMode &&
        h(
          Html,
          { position: [0, 2.15, 0], center: true, zIndexRange: [15, 0] },
          h(
            'button',
            {
              type: 'button',
              className: `astro-pin ${selectedStation === 'missions' || String(selectedStation || '').startsWith('TRK-') ? 'is-selected' : ''}`,
              style: { '--pin-accent': '#ff9f0a' },
              onClick: (e) => {
                e.stopPropagation();
                onSelect('missions');
              },
            },
            h('span', { className: 'astro-pin-dot' }),
            h('span', { className: 'astro-pin-label' }, '룬 미션 코어'),
            h('span', { className: 'astro-pin-val num' }, `${avgPct}%`)
          )
        )
    ),

    /* --- Console 2: Front-Left — 기회 레이더 홀로그램 월 --- */
    h(
      'group',
      {
        position: [-2.45, 0.07, -2.55],
        rotation: [0, 0.68, 0],
        onClick: (e) => {
          e.stopPropagation();
          onSelect('radar_jobs');
        },
      },
      h(
        'mesh',
        { position: [0, 0.45, 0] },
        h('boxGeometry', { args: [1.35, 0.9, 0.5] }),
        h('meshStandardMaterial', { color: '#1b2436', roughness: 0.45, metalness: 0.55 })
      ),
      // Floating holographic radar screen
      h(
        'mesh',
        { position: [0, 1.48, 0] },
        h('planeGeometry', { args: [1.65, 0.98] }),
        h('meshStandardMaterial', {
          color: '#38bdf8',
          emissive: '#0284c7',
          emissiveIntensity: 0.85,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
        })
      ),
      h(
        'mesh',
        { position: [0, 1.48, 0.02] },
        h('ringGeometry', { args: [0.34, 0.38, 28] }),
        h('meshBasicMaterial', { color: '#7dd3fc', transparent: true, opacity: 0.8, side: THREE.DoubleSide })
      ),
      h(
        'mesh',
        { ref: radarSweepRef, position: [0, 1.48, 0.03] },
        h('boxGeometry', { args: [0.34, 0.025, 0.01] }),
        h('meshBasicMaterial', { color: '#bae6fd' })
      ),
      !screensaverMode &&
        h(
          Html,
          { position: [0, 2.22, 0], center: true, zIndexRange: [15, 0] },
          h(
            'button',
            {
              type: 'button',
              className: `astro-pin ${selectedStation === 'radar_jobs' ? 'is-selected' : ''}`,
              style: { '--pin-accent': '#38bdf8' },
              onClick: (e) => {
                e.stopPropagation();
                onSelect('radar_jobs');
              },
            },
            h('span', { className: 'astro-pin-dot' }),
            h('span', { className: 'astro-pin-label' }, '기회 레이더'),
            h('span', { className: 'astro-pin-val num' }, stats.totalJobs > 0 ? `${stats.totalJobs}건` : 'SCAN')
          )
        )
    ),

    /* --- Console 3: Front-Right — 워룸 전략 테이블 (일정·재무) --- */
    h(
      'group',
      {
        position: [2.45, 0.07, -2.55],
        rotation: [0, -0.68, 0],
        onClick: (e) => {
          e.stopPropagation();
          onSelect('warroom_hub');
        },
      },
      h(
        'mesh',
        { position: [0, 0.45, 0] },
        h('cylinderGeometry', { args: [0.82, 0.65, 0.9, 8] }),
        h('meshStandardMaterial', { color: '#212236', roughness: 0.48, metalness: 0.5 })
      ),
      // Tactical holographic bars
      ...[-0.32, 0, 0.32].map((xOff, i) =>
        h(
          'mesh',
          { key: `wbar-${i}`, position: [xOff, 1.15 + i * 0.12, 0] },
          h('boxGeometry', { args: [0.16, 0.38 + i * 0.24, 0.16] }),
          h('meshStandardMaterial', { color: '#fda4af', emissive: '#f43f5e', emissiveIntensity: 1.5, transparent: true, opacity: 0.85, toneMapped: false })
        )
      ),
      !screensaverMode &&
        h(
          Html,
          { position: [0, 2.08, 0], center: true, zIndexRange: [15, 0] },
          h(
            'button',
            {
              type: 'button',
              className: `astro-pin ${selectedStation === 'warroom_hub' ? 'is-selected' : ''}`,
              style: { '--pin-accent': '#fb7185' },
              onClick: (e) => {
                e.stopPropagation();
                onSelect('warroom_hub');
              },
            },
            h('span', { className: 'astro-pin-dot' }),
            h('span', { className: 'astro-pin-label' }, '워룸 전략 테이블'),
            h('span', { className: 'astro-pin-val num' }, 'D-30')
          )
        )
    ),

    /* --- Console 4: Left Side — AI 연구 콘솔 (직군분석·이력서) --- */
    h(
      'group',
      {
        position: [-3.55, 0.07, -0.75],
        rotation: [0, 1.28, 0],
        onClick: (e) => {
          e.stopPropagation();
          onSelect('research_lab');
        },
      },
      h(
        'mesh',
        { position: [0, 0.45, 0] },
        h('cylinderGeometry', { args: [0.52, 0.62, 0.9, 6] }),
        h('meshStandardMaterial', { color: '#24203b', roughness: 0.45, metalness: 0.55 })
      ),
      h(
        'mesh',
        { ref: crystalRef, position: [0, 1.48, 0] },
        h('icosahedronGeometry', { args: [0.28, 0] }),
        h('meshStandardMaterial', { color: '#ddd6fe', emissive: '#8b5cf6', emissiveIntensity: 1.8, toneMapped: false })
      ),
      !screensaverMode &&
        h(
          Html,
          { position: [0, 2.1, 0], center: true, zIndexRange: [15, 0] },
          h(
            'button',
            {
              type: 'button',
              className: `astro-pin ${selectedStation === 'research_lab' ? 'is-selected' : ''}`,
              style: { '--pin-accent': '#a78bfa' },
              onClick: (e) => {
                e.stopPropagation();
                onSelect('research_lab');
              },
            },
            h('span', { className: 'astro-pin-dot' }),
            h('span', { className: 'astro-pin-label' }, 'AI 연구 콘솔'),
            h('span', { className: 'astro-pin-val num' }, 'LAB')
          )
        )
    )
  );
}

/* ============================================================================
   6. Full 1st-Person Glass Dome Scene Assembly
   ============================================================================ */
function LunGlassDomeScene({ gameState, selectedStation, drawerOpen, onSelectStation, screensaverMode, burstSignal, resetSignal }) {
  const moodKey = resolveMoodKey(gameState.mood);
  const mood = SKY_MOODS[moodKey];
  const tracks = gameState.tracks || DEFAULT_GAME_STATE.tracks;
  const trk1 = tracks['TRK-01']?.rate ?? 0.33;
  const trk2 = tracks['TRK-02']?.rate ?? 0.33;
  const trk3 = tracks['TRK-03']?.rate ?? 0.33;
  const trk4 = tracks['TRK-04']?.rate ?? 0.33;

  return h(
    React.Fragment,
    null,
    h('color', { attach: 'background', args: [mood.bg] }),
    h('fog', { attach: 'fog', args: [mood.fog, 14, 72] }),

    h(
      Environment,
      { resolution: 256, frames: 1 },
      h(Lightformer, { form: 'rect', intensity: 1.8, color: mood.sunColor, position: [8, 10, -8], scale: [10, 4, 1], target: [0, 0, 0] }),
      h(Lightformer, { form: 'ring', intensity: 0.9, color: '#6ca6ff', position: [0, 8, 0], rotation: [Math.PI / 2, 0, 0], scale: 12 })
    ),

    h(FirstPersonLookRig, { selectedStation, drawerOpen, screensaverMode, resetSignal }),

    h('hemisphereLight', { args: [mood.hemiSky, mood.hemiGround, mood.hemiInt] }),
    h('directionalLight', { position: mood.sunPos, intensity: mood.sunInt, color: mood.sunColor }),

    // Visible Glowing Sun / Moon Disc in the Martian Sky
    h(
      'mesh',
      { position: mood.sunPos },
      h('sphereGeometry', { args: [moodKey === 'night' ? 1.4 : 2.8, 16, 16] }),
      h('meshBasicMaterial', { color: mood.sunColor })
    ),

    // Starfield (brightest at night & twilight)
    mood.starOpacity > 0 && h(Stars, { radius: 55, depth: 30, count: moodKey === 'night' ? 2200 : 800, factor: 3.4, saturation: 0.2, fade: true, speed: 0.4 }),

    !PREFERS_REDUCED_MOTION &&
      h(Sparkles, { count: 48, scale: [14, 5, 14], position: [0, 2.2, -3], size: 1.8, speed: 0.2, opacity: 0.35, color: '#ffd180' }),

    h(MartianHorizonWorld, { terrainColor: mood.terrainColor, aurora: mood.aurora }),

    // Exterior structures visible outside the 360° glass windows
    h(ExteriorWindTurbine, { pos: [-10.5, 0, -15.5], height: 5.8, rate: trk1 }),
    h(ExteriorWindTurbine, { pos: [-14.0, 0, -12.8], height: 5.0, rate: trk1 }),
    h(ExteriorWindTurbine, { pos: [-7.2, 0, -18.2], height: 5.4, rate: trk1 }),
    h(ExteriorRover, { radius: 13.5, phase: -1.1, dir: 1, rate: trk2 }),
    h(ExteriorRover, { radius: 16.5, phase: -2.2, dir: -1, rate: trk2 }),
    h(ExteriorHabitat, { pos: [11.5, 0, -13.5], rotY: -0.65, rate: trk4 }),
    h(ExteriorHabitat, { pos: [14.8, 0, -9.2], rotY: -0.95, rate: trk4 }),

    // Interior Glass Dome & Interactive Rune Consoles
    h(GlassDomeInterior, { trk3Rate: trk3 }),
    h(IndoorRuneConsoles, {
      gameState,
      selectedStation,
      onSelect: onSelectStation,
      screensaverMode,
      burstSignal,
    })
  );
}

/* ============================================================================
   7. React Root Wrapper + Event Bridge
   ============================================================================ */
function LunViewportApp() {
  const [gameState, setGameState] = useState(() => window.__MARS_GAME_STATE__ || DEFAULT_GAME_STATE);
  const [selectedStation, setSelectedStation] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [screensaverMode, setScreensaverMode] = useState(() => Boolean(window.__MARS_SCREENSAVER_MODE__));
  const [burstSignal, setBurstSignal] = useState(0);
  const [resetSignal, setResetSignal] = useState(0);

  useEffect(() => {
    const onGameUpdated = (ev) => {
      if (ev?.detail) setGameState({ ...ev.detail });
    };
    const onScreensaverChanged = (ev) => {
      const active = Boolean(ev?.detail?.active);
      setScreensaverMode(active);
      if (active) {
        setSelectedStation(null);
        setDrawerOpen(false);
      }
    };
    const onStationChanged = (ev) => {
      setSelectedStation(ev?.detail?.stationId || null);
      setDrawerOpen(Boolean(ev?.detail?.drawerOpen));
    };
    const onXpBurst = () => setBurstSignal((n) => n + 1);
    const onResetCamera = () => {
      setSelectedStation(null);
      setDrawerOpen(false);
      setResetSignal((n) => n + 1);
    };

    window.addEventListener('mars:game-updated', onGameUpdated);
    window.addEventListener('mars:screensaver', onScreensaverChanged);
    window.addEventListener('mars:station-changed', onStationChanged);
    window.addEventListener('mars:xp-burst', onXpBurst);
    window.addEventListener('mars:reset-camera', onResetCamera);
    return () => {
      window.removeEventListener('mars:game-updated', onGameUpdated);
      window.removeEventListener('mars:screensaver', onScreensaverChanged);
      window.removeEventListener('mars:station-changed', onStationChanged);
      window.removeEventListener('mars:xp-burst', onXpBurst);
      window.removeEventListener('mars:reset-camera', onResetCamera);
    };
  }, []);

  const handleSelectStation = (stationId) => {
    if (screensaverMode) return;
    if (!stationId) {
      setSelectedStation(null);
      setDrawerOpen(false);
      if (typeof window.closeMarsStationDrawer === 'function') window.closeMarsStationDrawer(true);
      return;
    }
    setSelectedStation(stationId);
    setDrawerOpen(true);
    if (typeof window.openMarsStation === 'function') window.openMarsStation(stationId, true);
  };

  return h(
    Canvas,
    {
      camera: { fov: 58, near: 0.1, far: 160, position: [0, 1.72, 0.35] },
      dpr: [1, 2],
      gl: { antialias: true, powerPreference: 'high-performance' },
      style: { width: '100%', height: '100%', display: 'block', touchAction: 'none' },
    },
    h(LunGlassDomeScene, {
      gameState,
      selectedStation,
      drawerOpen,
      onSelectStation: handleSelectStation,
      screensaverMode,
      burstSignal,
      resetSignal,
    })
  );
}

function mountLunDome() {
  const container = document.getElementById('marsCanvasRoot');
  if (!container) return;
  try {
    const root = createRoot(container);
    root.render(h(LunViewportApp));
    const loader = document.getElementById('marsLoadingBadge');
    if (loader) loader.style.display = 'none';
  } catch (err) {
    console.error('[PROJECT LUN] 3D Mount error:', err);
    const loader = document.getElementById('marsLoadingBadge');
    if (loader) loader.textContent = '3D WebGL 초기화 실패';
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountLunDome);
} else {
  mountLunDome();
}
