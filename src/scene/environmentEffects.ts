import * as THREE from 'three';
import {
  createBackdropSkyMaterial,
  createEnergyWaveRibbonMaterial,
  createGoldenParticleMaterial,
  createVolumetricRayMaterial,
} from './shaders';

export interface EnvironmentEffectsHandle {
  group: THREE.Group;
  update: (delta: number, elapsed: number, pixelRatio: number) => void;
  dispose: () => void;
}

interface BubbleState {
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  y: number;
  speedY: number;
  driftX: number;
  swayAmpX: number;
  swayAmpZ: number;
  freq: number;
  phase: number;
  minY: number;
  maxY: number;
}

export function createEnvironmentEffects(
  isSoftwareGl: boolean
): EnvironmentEffectsHandle {
  const disposables: Array<{ dispose: () => void }> = [];
  const group = new THREE.Group();

  // =========================================================================
  // 1. COSMIC DEEP-TEAL & OBSIDIAN SKY DOME
  // =========================================================================
  const skyGeo = new THREE.SphereGeometry(48, 48, 32);
  const skyMat = createBackdropSkyMaterial();
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);
  disposables.push(skyGeo, skyMat);

  // =========================================================================
  // 2. VOLUMETRIC TOP TEAL / CYAN LIGHT RAYS
  // =========================================================================
  const raysGroup = new THREE.Group();
  group.add(raysGroup);

  const raySpecs = [
    { x: -0.4, z: -4.2, rotZ: 0.22, w: 3.4, h: 11.5, color: 0x0e7490, op: 0.16, phase: 0.2 },
    { x: 0.4, z: -3.5, rotZ: 0.08, w: 2.8, h: 12.0, color: 0x22d3ee, op: 0.13, phase: 1.4 },
    { x: 1.2, z: -3.8, rotZ: -0.05, w: 3.2, h: 12.2, color: 0x06b6d4, op: 0.14, phase: 2.7 },
    { x: 2.1, z: -4.6, rotZ: -0.18, w: 3.6, h: 11.8, color: 0x0891b2, op: 0.15, phase: 3.9 },
    { x: 0.85, z: -2.6, rotZ: -0.02, w: 1.9, h: 10.8, color: 0x67e8f9, op: 0.1, phase: 5.1 },
    { x: -1.4, z: -5.2, rotZ: 0.31, w: 3.0, h: 11.0, color: 0x155e75, op: 0.12, phase: 0.8 },
  ];

  const rayMaterials: THREE.ShaderMaterial[] = [];
  const rayMeshes: Array<{ mesh: THREE.Mesh; baseRotZ: number; phase: number }> = [];

  for (const spec of raySpecs) {
    const geo = new THREE.PlaneGeometry(spec.w, spec.h, 1, 1);
    const mat = createVolumetricRayMaterial(spec.color, spec.op, spec.phase);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(spec.x, 2.2, spec.z);
    mesh.rotation.z = spec.rotZ;
    mesh.renderOrder = 1;
    raysGroup.add(mesh);
    rayMaterials.push(mat);
    rayMeshes.push({ mesh, baseRotZ: spec.rotZ, phase: spec.phase });
    disposables.push(geo, mat);
  }

  // =========================================================================
  // 3. FLOWING BLUE AND VIOLET ENERGY WAVES
  // =========================================================================
  const energyWavesGroup = new THREE.Group();
  group.add(energyWavesGroup);

  const waveMaterials: THREE.ShaderMaterial[] = [];

  const waveCurves: Array<{
    points: THREE.Vector3[];
    width: number;
    colorA: number;
    colorB: number;
    speed: number;
    phase: number;
  }> = [
    // Sweeping electric-blue & violet ribbon passing behind the orb from lower-left to upper-right
    {
      points: [
        new THREE.Vector3(-6.8, -2.1, -2.8),
        new THREE.Vector3(-2.6, -1.2, -1.6),
        new THREE.Vector3(1.1, -0.4, -1.3),
        new THREE.Vector3(4.8, 0.7, -2.2),
      ],
      width: 0.95,
      colorA: 0x0ea5e9,
      colorB: 0x8b5cf6,
      speed: 0.85,
      phase: 0.0,
    },
    // Violet-indigo counter-wave curving gracefully around the midground
    {
      points: [
        new THREE.Vector3(-5.8, 0.9, -3.5),
        new THREE.Vector3(-1.8, 0.1, -2.2),
        new THREE.Vector3(2.1, -0.9, -1.8),
        new THREE.Vector3(5.6, -1.8, -3.0),
      ],
      width: 0.82,
      colorA: 0x7c3aed,
      colorB: 0x38bdf8,
      speed: 0.72,
      phase: 2.1,
    },
    // Foreground-lower cyan-blue wave sweeping softly beneath the hero horizon
    {
      points: [
        new THREE.Vector3(-5.2, -2.6, 0.4),
        new THREE.Vector3(-1.4, -1.9, -0.4),
        new THREE.Vector3(2.3, -1.5, -0.8),
        new THREE.Vector3(5.8, -1.1, -1.8),
      ],
      width: 0.65,
      colorA: 0x0284c7,
      colorB: 0x6366f1,
      speed: 1.02,
      phase: 4.3,
    },
    // Upper cosmic violet-cyan energy current
    {
      points: [
        new THREE.Vector3(-6.2, 2.3, -4.0),
        new THREE.Vector3(-2.0, 1.4, -2.9),
        new THREE.Vector3(1.8, 1.0, -2.5),
        new THREE.Vector3(5.4, 1.9, -3.4),
      ],
      width: 0.72,
      colorA: 0x6d28d9,
      colorB: 0x22d3ee,
      speed: 0.68,
      phase: 1.2,
    },
  ];

  for (const wc of waveCurves) {
    const curve = new THREE.CatmullRomCurve3(wc.points);
    const ribbonGeo = createRibbonGeometry(curve, 96, wc.width);
    const mat = createEnergyWaveRibbonMaterial(
      wc.colorA,
      wc.colorB,
      wc.speed,
      wc.phase
    );
    const mesh = new THREE.Mesh(ribbonGeo, mat);
    mesh.renderOrder = 2;
    energyWavesGroup.add(mesh);
    waveMaterials.push(mat);
    disposables.push(ribbonGeo, mat);
  }

  // =========================================================================
  // 4. SMALL TRANSPARENT GLASS BUBBLES (Floating upward and sideways)
  // =========================================================================
  const bubblesGroup = new THREE.Group();
  group.add(bubblesGroup);

  const bubbleGeo = new THREE.SphereGeometry(1, 32, 32);
  const bubbleMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c7d2fe'),
    metalness: 0.0,
    roughness: 0.03,
    transmission: isSoftwareGl ? 0 : 0.94,
    transparent: true,
    opacity: isSoftwareGl ? 0.34 : 1.0,
    ior: 1.48,
    thickness: 0.35,
    attenuationColor: new THREE.Color('#4338ca'),
    attenuationDistance: 1.8,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.9,
    iridescenceIOR: 1.32,
    specularIntensity: 1.0,
    specularColor: new THREE.Color('#e0f2fe'),
    envMapIntensity: 2.3,
    depthWrite: false,
  });
  disposables.push(bubbleGeo, bubbleMat);

  // Subtle cyan/violet rim highlight shell for glass bubbles so they sparkle in dark space
  const bubbleRimMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#93c5fd'),
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.BackSide,
  });
  disposables.push(bubbleRimMat);

  // Deterministic seeded placement preserving the reference bubbles (upper-left of orb, lower-left of pedestal, left cascade)
  const bubbleSeeds: Array<{
    x: number;
    y: number;
    z: number;
    r: number;
    speedY: number;
    driftX: number;
    swayX: number;
    swayZ: number;
    freq: number;
    phase: number;
  }> = [
    // Hero-adjacent reference bubbles (very prominent in the uploaded image)
    { x: 0.85, y: 0.55, z: 0.55, r: 0.11, speedY: 0.22, driftX: 0.04, swayX: 0.16, swayZ: 0.08, freq: 0.75, phase: 0.4 },
    { x: 0.42, y: -1.45, z: 0.82, r: 0.19, speedY: 0.19, driftX: 0.05, swayX: 0.2, swayZ: 0.1, freq: 0.62, phase: 1.7 },
    { x: 3.15, y: 1.35, z: -0.45, r: 0.12, speedY: 0.24, driftX: -0.03, swayX: 0.18, swayZ: 0.09, freq: 0.7, phase: 2.9 },
    // Left-side & atmospheric floating glass bubbles
    { x: -3.6, y: -1.9, z: 0.6, r: 0.15, speedY: 0.26, driftX: 0.07, swayX: 0.24, swayZ: 0.12, freq: 0.55, phase: 0.9 },
    { x: -2.4, y: -2.4, z: -0.4, r: 0.1, speedY: 0.31, driftX: 0.06, swayX: 0.19, swayZ: 0.1, freq: 0.82, phase: 3.4 },
    { x: -4.2, y: 0.2, z: -0.8, r: 0.13, speedY: 0.21, driftX: 0.05, swayX: 0.22, swayZ: 0.11, freq: 0.65, phase: 4.5 },
    { x: -1.5, y: 1.4, z: -1.1, r: 0.085, speedY: 0.28, driftX: 0.04, swayX: 0.15, swayZ: 0.08, freq: 0.9, phase: 1.1 },
    { x: -3.0, y: 2.1, z: -1.5, r: 0.115, speedY: 0.23, driftX: 0.06, swayX: 0.18, swayZ: 0.1, freq: 0.68, phase: 5.2 },
    { x: -0.6, y: -2.1, z: -0.7, r: 0.075, speedY: 0.34, driftX: 0.05, swayX: 0.17, swayZ: 0.09, freq: 0.88, phase: 2.3 },
    { x: 1.3, y: 2.2, z: -1.4, r: 0.095, speedY: 0.25, driftX: -0.04, swayX: 0.16, swayZ: 0.08, freq: 0.73, phase: 3.9 },
    { x: 3.8, y: -0.5, z: -0.9, r: 0.135, speedY: 0.22, driftX: -0.05, swayX: 0.2, swayZ: 0.1, freq: 0.6, phase: 0.2 },
    { x: -4.8, y: -0.9, z: -1.2, r: 0.09, speedY: 0.29, driftX: 0.08, swayX: 0.21, swayZ: 0.1, freq: 0.78, phase: 4.1 },
    { x: -1.9, y: -0.3, z: 0.9, r: 0.07, speedY: 0.33, driftX: 0.05, swayX: 0.15, swayZ: 0.07, freq: 0.94, phase: 1.8 },
    { x: 2.6, y: -2.3, z: 0.5, r: 0.08, speedY: 0.3, driftX: -0.04, swayX: 0.14, swayZ: 0.08, freq: 0.85, phase: 5.8 },
    { x: -0.3, y: 0.9, z: -1.6, r: 0.105, speedY: 0.24, driftX: 0.04, swayX: 0.18, swayZ: 0.1, freq: 0.71, phase: 2.6 },
    { x: -3.4, y: 0.9, z: 0.4, r: 0.065, speedY: 0.36, driftX: 0.06, swayX: 0.16, swayZ: 0.09, freq: 1.02, phase: 0.7 },
    { x: 4.3, y: 1.6, z: -1.3, r: 0.1, speedY: 0.27, driftX: -0.05, swayX: 0.17, swayZ: 0.08, freq: 0.77, phase: 3.1 },
    { x: -2.7, y: -1.1, z: -1.8, r: 0.125, speedY: 0.2, driftX: 0.06, swayX: 0.2, swayZ: 0.12, freq: 0.64, phase: 4.9 },
  ];

  const bubbleStates: BubbleState[] = [];

  for (const b of bubbleSeeds) {
    const mesh = new THREE.Mesh(bubbleGeo, bubbleMat);
    mesh.scale.setScalar(b.r);
    mesh.position.set(b.x, b.y, b.z);
    mesh.renderOrder = 6;

    const rim = new THREE.Mesh(bubbleGeo, bubbleRimMat);
    rim.scale.setScalar(1.06);
    mesh.add(rim);

    bubblesGroup.add(mesh);
    bubbleStates.push({
      mesh,
      baseX: b.x,
      baseZ: b.z,
      y: b.y,
      speedY: b.speedY,
      driftX: b.driftX,
      swayAmpX: b.swayX,
      swayAmpZ: b.swayZ,
      freq: b.freq,
      phase: b.phase,
      minY: -3.2,
      maxY: 3.6,
    });
  }

  // =========================================================================
  // 5. GOLDEN PARTICLES (Drifting naturally through the environment)
  // =========================================================================
  const particleCount = 340;
  const pPositions = new Float32Array(particleCount * 3);
  const pSizes = new Float32Array(particleCount);
  const pPhases = new Float32Array(particleCount);
  const pWarmth = new Float32Array(particleCount);
  const pVelocities = new Float32Array(particleCount * 3);

  // Deterministic pseudo-random helper so initial distribution is rich & balanced
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < particleCount; i++) {
    const x = (rand() - 0.48) * 14.0;
    const y = (rand() - 0.5) * 8.0;
    const z = (rand() - 0.55) * 8.0 - 0.8;

    pPositions[i * 3] = x;
    pPositions[i * 3 + 1] = y;
    pPositions[i * 3 + 2] = z;

    pVelocities[i * 3] = (rand() - 0.35) * 0.12; // subtle rightward/sideways drift
    pVelocities[i * 3 + 1] = 0.08 + rand() * 0.2; // gentle natural upward rise
    pVelocities[i * 3 + 2] = (rand() - 0.5) * 0.06;

    // Mix of crisp micro-sparks and larger soft bokeh motes
    pSizes[i] = rand() > 0.82 ? 0.24 + rand() * 0.28 : 0.07 + rand() * 0.13;
    pPhases[i] = rand();
    pWarmth[i] = rand();
  }

  const particleGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pPositions, 3);
  particleGeo.setAttribute('position', posAttr);
  particleGeo.setAttribute('aSize', new THREE.BufferAttribute(pSizes, 1));
  particleGeo.setAttribute('aPhase', new THREE.BufferAttribute(pPhases, 1));
  particleGeo.setAttribute('aWarmth', new THREE.BufferAttribute(pWarmth, 1));

  const particleMat = createGoldenParticleMaterial();
  const particles = new THREE.Points(particleGeo, particleMat);
  particles.renderOrder = 7;
  group.add(particles);
  disposables.push(particleGeo, particleMat);

  return {
    group,
    update: (delta: number, elapsed: number, pixelRatio: number) => {
      skyMat.uniforms.uTime.value = elapsed;

      // Volumetric top rays gentle sway & shimmer
      for (const rm of rayMaterials) {
        rm.uniforms.uTime.value = elapsed;
      }
      for (const r of rayMeshes) {
        r.mesh.rotation.z = r.baseRotZ + Math.sin(elapsed * 0.22 + r.phase) * 0.025;
      }

      // Blue and violet energy waves continuous flow
      for (const wm of waveMaterials) {
        wm.uniforms.uTime.value = elapsed;
      }

      // Small transparent glass bubbles floating upward and sideways
      for (const b of bubbleStates) {
        b.y += b.speedY * delta;
        b.baseX += b.driftX * delta;

        if (b.y > b.maxY) {
          b.y = b.minY;
        }
        if (b.baseX > 5.8) b.baseX = -5.4;
        if (b.baseX < -5.8) b.baseX = 5.4;

        const swayX = Math.sin(elapsed * b.freq + b.phase) * b.swayAmpX;
        const swayZ = Math.cos(elapsed * b.freq * 0.85 + b.phase) * b.swayAmpZ;
        b.mesh.position.set(b.baseX + swayX, b.y, b.baseZ + swayZ);
        b.mesh.rotation.y += delta * 0.25;
      }

      // Golden particles natural drift (zero GC buffer update)
      particleMat.uniforms.uTime.value = elapsed;
      particleMat.uniforms.uPixelRatio.value = pixelRatio;

      for (let i = 0; i < particleCount; i++) {
        const idx = i * 3;
        const phase = pPhases[i] * 6.2831;
        let x =
          pPositions[idx] +
          (pVelocities[idx] + Math.sin(elapsed * 0.45 + phase) * 0.045) * delta;
        let y = pPositions[idx + 1] + pVelocities[idx + 1] * delta;
        let z =
          pPositions[idx + 2] +
          (pVelocities[idx + 2] + Math.cos(elapsed * 0.38 + phase) * 0.03) * delta;

        if (y > 4.2) y = -3.8;
        if (x > 7.2) x = -6.8;
        if (x < -7.2) x = 6.8;
        if (z > 3.2) z = -4.6;
        if (z < -4.8) z = 3.0;

        pPositions[idx] = x;
        pPositions[idx + 1] = y;
        pPositions[idx + 2] = z;
      }
      posAttr.needsUpdate = true;
    },
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}

function createRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  width: number
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const halfW = width * 0.5;
  const p = new THREE.Vector3();
  const offset = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    curve.getPointAt(u, p);
    const binormal = frames.binormals[i];

    offset.copy(binormal).multiplyScalar(halfW);

    positions.push(p.x - offset.x, p.y - offset.y, p.z - offset.z);
    positions.push(p.x + offset.x, p.y + offset.y, p.z + offset.z);

    uvs.push(u, 0);
    uvs.push(u, 1);

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
