import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import type { ProductPropType } from '../data/catalog';
import {
  createBrushedGoldTextures,
  createPedestalMetalTextures,
} from './textures';

export interface MountedProductExperience {
  toggleInteractive: () => boolean;
  dispose: () => void;
}

function detectSoftwareWebGL(): boolean {
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export function mountProductExperienceScene(
  container: HTMLElement,
  propType: ProductPropType,
  onContextLost?: () => void,
  onContextRestored?: () => void
): MountedProductExperience {
  const isSoftwareGl = detectSoftwareWebGL();
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const disposables: Array<{ dispose: () => void }> = [];

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#020710');
  scene.fog = new THREE.FogExp2('#020710', 0.04);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  roomEnv.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
  const updateFraming = (w: number, h: number) => {
    const aspect = w / Math.max(h, 1);
    camera.aspect = aspect;
    const zDist = aspect < 0.78 ? 6.4 : 4.8;
    camera.position.set(1.6, 1.85, zDist);
    camera.lookAt(0, 0.75, 0);
    camera.updateProjectionMatrix();
  };
  updateFraming(width, height);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.75, 0);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 2.6;
  controls.maxDistance = 8.5;
  controls.maxPolarAngle = Math.PI * 0.56;

  // Studio Lighting Rig
  const hemiLight = new THREE.HemisphereLight('#7dd3fc', '#090e1a', 0.85);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#fff1d6', 2.4);
  keyLight.position.set(3.8, 6.2, 4.5);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 20;
    const d = 3.0;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimCyan = new THREE.DirectionalLight('#38bdf8', 1.8);
  rimCyan.position.set(-4.5, 3.0, -3.5);
  scene.add(rimCyan);

  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
    const softbox = new THREE.RectAreaLight('#fef3c7', 3.5, 4.5, 1.5);
    softbox.position.set(0, 4.5, 2.5);
    softbox.lookAt(0, 0.75, 0);
    scene.add(softbox);
  }

  // Shared Studio Textures & Materials
  const goldTex = createBrushedGoldTextures(maxAnisotropy);
  const darkTex = createPedestalMetalTextures(maxAnisotropy);
  disposables.push(
    goldTex.map,
    goldTex.roughnessMap,
    goldTex.bumpMap,
    darkTex.map,
    darkTex.roughnessMap
  );

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: '#f5cc78',
    map: goldTex.map,
    roughnessMap: goldTex.roughnessMap,
    bumpMap: goldTex.bumpMap,
    bumpScale: 0.008,
    metalness: 0.96,
    roughness: 0.16,
    anisotropy: 0.8,
    clearcoat: 0.4,
  });

  const obsidianMat = new THREE.MeshPhysicalMaterial({
    color: '#0c1320',
    map: darkTex.map,
    roughnessMap: darkTex.roughnessMap,
    metalness: 0.55,
    roughness: 0.32,
    clearcoat: 0.5,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#dff6ff',
    roughness: 0.04,
    metalness: 0.0,
    transmission: isSoftwareGl ? 0 : 0.92,
    transparent: true,
    opacity: isSoftwareGl ? 0.36 : 1.0,
    ior: 1.54,
    thickness: 1.2,
    clearcoat: 1.0,
  });

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#22d3ee',
    emissive: '#0ea5e9',
    emissiveIntensity: 1.1,
    roughness: 0.2,
    transparent: true,
    opacity: 0.76,
  });

  disposables.push(goldMat, obsidianMat, glassMat, cyanGlowMat);

  // Pedestal Base
  const plinthGroup = new THREE.Group();
  const baseDiscGeom = new THREE.CylinderGeometry(1.55, 1.7, 0.16, 48);
  const baseDisc = new THREE.Mesh(baseDiscGeom, obsidianMat);
  baseDisc.position.y = 0.08;
  baseDisc.receiveShadow = true;
  plinthGroup.add(baseDisc);

  const ringTrimGeom = new THREE.TorusGeometry(1.54, 0.025, 12, 64);
  const ringTrim = new THREE.Mesh(ringTrimGeom, goldMat);
  ringTrim.rotation.x = Math.PI / 2;
  ringTrim.position.y = 0.16;
  plinthGroup.add(ringTrim);

  const glowRingGeom = new THREE.TorusGeometry(1.22, 0.012, 10, 64);
  const glowRing = new THREE.Mesh(glowRingGeom, cyanGlowMat);
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.165;
  plinthGroup.add(glowRing);

  scene.add(plinthGroup);
  disposables.push(baseDiscGeom, ringTrimGeom, glowRingGeom);

  // =========================================================================
  // SELECTED PRODUCT 3D HERO ASSEMBLY
  // =========================================================================
  const heroGroup = new THREE.Group();
  heroGroup.position.set(0, 0.2, 0);
  scene.add(heroGroup);

  let interactiveActive = true;
  let animValue = 1;
  let updateHero: (elapsed: number, dt: number, activeFactor: number) => void =
    () => {};

  if (propType === 'umbrella' || propType === 'invisible-umbrella') {
    const isInvisible = propType === 'invisible-umbrella';
    const canopyMat = isInvisible
      ? glassMat
      : new THREE.MeshPhysicalMaterial({
          color: '#101622',
          roughness: 0.38,
          sheen: 0.9,
          sheenColor: new THREE.Color('#94a3b8'),
          side: THREE.DoubleSide,
        });
    if (!isInvisible) {
      disposables.push(canopyMat);
    }

    const umbPivot = new THREE.Group();
    umbPivot.position.set(0, 0.85, 0);
    umbPivot.rotation.z = -0.18;
    heroGroup.add(umbPivot);

    const shaftGeom = new THREE.CylinderGeometry(0.024, 0.028, 1.45, 16);
    const shaft = new THREE.Mesh(shaftGeom, goldMat);
    shaft.castShadow = true;
    umbPivot.add(shaft);

    const handleGeom = new THREE.TorusGeometry(0.11, 0.032, 12, 24, Math.PI);
    const handle = new THREE.Mesh(handleGeom, goldMat);
    handle.position.set(0.11, -0.72, 0);
    handle.rotation.z = Math.PI;
    umbPivot.add(handle);

    const canopyPivot = new THREE.Group();
    canopyPivot.position.set(0, 0.66, 0);

    const canopyGeom = new THREE.ConeGeometry(1.18, 0.42, 24, 1, true);
    const canopy = new THREE.Mesh(canopyGeom, canopyMat);
    canopy.position.y = -0.15;
    canopy.castShadow = !isInvisible;
    canopyPivot.add(canopy);

    const ribTrimGeom = new THREE.TorusGeometry(1.17, 0.015, 8, 24);
    const ribTrim = new THREE.Mesh(ribTrimGeom, isInvisible ? cyanGlowMat : goldMat);
    ribTrim.rotation.x = Math.PI / 2;
    ribTrim.position.y = -0.35;
    canopyPivot.add(ribTrim);

    // Architectural brass ribs visible clearly inside the glass canopy
    if (isInvisible) {
      const ribGeom = new THREE.CylinderGeometry(0.009, 0.009, 1.24, 8);
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const rib = new THREE.Mesh(ribGeom, goldMat);
        rib.position.set(Math.cos(angle) * 0.58, -0.15, Math.sin(angle) * 0.58);
        rib.rotation.z = Math.PI / 2 - 0.34;
        rib.rotation.y = -angle;
        canopyPivot.add(rib);
      }
      disposables.push(ribGeom);
    }

    const tipGeom = new THREE.ConeGeometry(0.04, 0.18, 14);
    const tip = new THREE.Mesh(tipGeom, goldMat);
    tip.position.y = 0.14;
    canopyPivot.add(tip);

    umbPivot.add(canopyPivot);
    disposables.push(shaftGeom, handleGeom, canopyGeom, ribTrimGeom, tipGeom);

    updateHero = (elapsed, _dt, f) => {
      umbPivot.position.y = 0.9 + Math.sin(elapsed * 1.6) * 0.05;
      umbPivot.rotation.y = elapsed * 0.45;
      const xz = THREE.MathUtils.lerp(0.16, 1.0, f);
      const y = THREE.MathUtils.lerp(1.45, 0.92, f);
      canopyPivot.scale.set(xz, y, xz);
    };
  } else if (propType === 'pocket-sunset') {
    const horizonGlowMat = new THREE.MeshStandardMaterial({
      color: '#ff9d5c',
      emissive: '#f97316',
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    const seaDarkMat = new THREE.MeshPhysicalMaterial({
      color: '#1e1b2e',
      roughness: 0.18,
      metalness: 0.4,
      clearcoat: 0.9,
    });
    disposables.push(horizonGlowMat, seaDarkMat);

    const capsulePivot = new THREE.Group();
    capsulePivot.position.set(0, 0.92, 0);
    heroGroup.add(capsulePivot);

    // Brushed Brass Bezel & Crown
    const bezelGeom = new THREE.TorusGeometry(0.76, 0.095, 20, 48);
    const bezel = new THREE.Mesh(bezelGeom, goldMat);
    bezel.castShadow = true;
    capsulePivot.add(bezel);

    const backPlateGeom = new THREE.CylinderGeometry(0.76, 0.76, 0.16, 42);
    const backPlate = new THREE.Mesh(backPlateGeom, goldMat);
    backPlate.rotation.x = Math.PI / 2;
    backPlate.position.z = -0.06;
    capsulePivot.add(backPlate);

    const crownGeom = new THREE.CylinderGeometry(0.085, 0.085, 0.16, 18);
    const crown = new THREE.Mesh(crownGeom, goldMat);
    crown.position.y = 0.88;
    capsulePivot.add(crown);

    // Sealed Glass Lens + Internal Horizon Silhouette & Glowing Sun
    const lensGeom = new THREE.SphereGeometry(0.72, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.45);
    const lens = new THREE.Mesh(lensGeom, glassMat);
    lens.rotation.x = Math.PI / 2;
    lens.scale.set(1, 0.35, 1);
    lens.position.z = 0.03;
    capsulePivot.add(lens);

    const lowerSeaGeom = new THREE.CylinderGeometry(0.68, 0.68, 0.06, 32, 1, false, 0, Math.PI);
    const lowerSea = new THREE.Mesh(lowerSeaGeom, seaDarkMat);
    lowerSea.rotation.z = -Math.PI / 2;
    lowerSea.rotation.y = Math.PI / 2;
    lowerSea.position.set(0, -0.04, 0.01);
    capsulePivot.add(lowerSea);

    const sunGeom = new THREE.SphereGeometry(0.24, 24, 20);
    const sunOrb = new THREE.Mesh(sunGeom, horizonGlowMat);
    sunOrb.position.set(0, 0.08, 0.02);
    capsulePivot.add(sunOrb);

    const sunsetLight = new THREE.PointLight('#fb923c', 3.2, 5.5, 1.8);
    sunsetLight.position.set(0, 0.15, 0.55);
    capsulePivot.add(sunsetLight);

    disposables.push(bezelGeom, backPlateGeom, crownGeom, lensGeom, lowerSeaGeom, sunGeom);

    updateHero = (elapsed, _dt, f) => {
      capsulePivot.rotation.y = Math.sin(elapsed * 0.6) * 0.55;
      sunOrb.position.y = THREE.MathUtils.lerp(-0.1, 0.22, f) + Math.sin(elapsed * 1.4) * 0.02;
      horizonGlowMat.emissiveIntensity = 0.7 + f * 1.35 + Math.sin(elapsed * 2.2) * 0.15;
      sunsetLight.intensity = 1.2 + f * 3.0;
    };
  } else if (propType === 'portable-puddle') {
    const waterSurfaceMat = new THREE.MeshPhysicalMaterial({
      color: '#a5f3fc',
      roughness: 0.05,
      metalness: 0.18,
      clearcoat: 1.0,
      iridescence: 0.85,
      transparent: true,
      opacity: 0.86,
    });
    disposables.push(waterSurfaceMat);

    const basinPivot = new THREE.Group();
    basinPivot.position.set(0, 0.25, 0);
    heroGroup.add(basinPivot);

    const outerBasinGeom = new THREE.CylinderGeometry(1.06, 1.12, 0.24, 48);
    const outerBasin = new THREE.Mesh(outerBasinGeom, obsidianMat);
    outerBasin.castShadow = true;
    basinPivot.add(outerBasin);

    const brassLipGeom = new THREE.TorusGeometry(0.96, 0.045, 14, 56);
    const brassLip = new THREE.Mesh(brassLipGeom, goldMat);
    brassLip.rotation.x = Math.PI / 2;
    brassLip.position.y = 0.13;
    basinPivot.add(brassLip);

    const poolGeom = new THREE.CylinderGeometry(0.91, 0.91, 0.05, 48);
    const poolMesh = new THREE.Mesh(poolGeom, waterSurfaceMat);
    poolMesh.position.y = 0.11;
    basinPivot.add(poolMesh);

    const rippleMeshes: THREE.Mesh[] = [];
    const rippleRingGeom = new THREE.TorusGeometry(0.32, 0.011, 10, 48);
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(rippleRingGeom, cyanGlowMat);
      r.rotation.x = Math.PI / 2;
      r.position.y = 0.14;
      basinPivot.add(r);
      rippleMeshes.push(r);
    }

    disposables.push(outerBasinGeom, brassLipGeom, poolGeom, rippleRingGeom);

    updateHero = (elapsed, _dt, f) => {
      basinPivot.rotation.y = elapsed * 0.22;
      rippleMeshes.forEach((ring, idx) => {
        const phase = (elapsed * (0.45 + f * 0.4) + idx * 0.33) % 1;
        const scale = 0.25 + phase * 2.4;
        ring.scale.set(scale, scale, 1);
        ring.position.y = 0.135 + Math.sin(phase * Math.PI) * 0.02 * f;
      });
    };
  } else if (propType === 'bottle') {
    const bottlePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.38, 0.0),
      new THREE.Vector2(0.42, 0.12),
      new THREE.Vector2(0.44, 0.65),
      new THREE.Vector2(0.36, 1.02),
      new THREE.Vector2(0.2, 1.18),
      new THREE.Vector2(0.2, 1.32),
    ];
    const bottleGeom = new THREE.LatheGeometry(bottlePts, 36);
    const bottle = new THREE.Mesh(bottleGeom, glassMat);
    bottle.castShadow = true;
    heroGroup.add(bottle);

    const coreGeom = new THREE.CylinderGeometry(0.33, 0.35, 0.85, 28);
    const waterCore = new THREE.Mesh(coreGeom, cyanGlowMat);
    waterCore.position.y = 0.5;
    heroGroup.add(waterCore);

    const capGeom = new THREE.CylinderGeometry(0.22, 0.22, 0.24, 32);
    const cap = new THREE.Mesh(capGeom, goldMat);
    cap.position.y = 1.44;
    cap.castShadow = true;
    heroGroup.add(cap);

    const waterGlow = new THREE.PointLight('#22d3ee', 2.4, 5, 2);
    waterGlow.position.set(0, 0.6, 0);
    heroGroup.add(waterGlow);

    disposables.push(bottleGeom, coreGeom, capGeom);

    updateHero = (elapsed, _dt, f) => {
      heroGroup.rotation.y = elapsed * 0.38;
      cap.position.y = 1.44 + (1 - f) * 0.35;
      waterGlow.intensity = 1.4 + f * 1.8 + Math.sin(elapsed * 2.5) * 0.35;
    };
  } else if (propType === 'bag') {
    const leatherMat = new THREE.MeshPhysicalMaterial({
      color: '#111622',
      roughness: 0.4,
      metalness: 0.06,
      clearcoat: 0.3,
    });
    disposables.push(leatherMat);

    const bagPivot = new THREE.Group();
    bagPivot.position.y = 0.48;
    heroGroup.add(bagPivot);

    const bodyGeom = new THREE.BoxGeometry(1.12, 0.88, 0.52);
    const body = new THREE.Mesh(bodyGeom, leatherMat);
    body.castShadow = true;
    bagPivot.add(body);

    const flapPivot = new THREE.Group();
    flapPivot.position.set(0, 0.44, -0.26);
    const flapGeom = new THREE.BoxGeometry(1.14, 0.42, 0.54);
    const flap = new THREE.Mesh(flapGeom, leatherMat);
    flap.position.set(0, -0.02, 0.26);
    flapPivot.add(flap);
    bagPivot.add(flapPivot);

    const claspGeom = new THREE.OctahedronGeometry(0.14, 0);
    const clasp = new THREE.Mesh(claspGeom, goldMat);
    clasp.scale.set(1.25, 0.9, 0.5);
    clasp.position.set(0, 0.06, 0.28);
    bagPivot.add(clasp);

    const handleGeom = new THREE.TorusGeometry(0.32, 0.055, 14, 32, Math.PI);
    const handle = new THREE.Mesh(handleGeom, goldMat);
    handle.position.set(0, 0.44, 0);
    bagPivot.add(handle);

    disposables.push(bodyGeom, flapGeom, claspGeom, handleGeom);

    updateHero = (elapsed, _dt, f) => {
      bagPivot.rotation.y = elapsed * 0.36;
      flapPivot.rotation.x = -(1 - f) * 0.72;
      clasp.rotation.y = (1 - f) * Math.PI * 0.5;
    };
  } else if (propType === 'seashell') {
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: '#e8f1f5',
      roughness: 0.2,
      metalness: 0.08,
      iridescence: 1.0,
      iridescenceIOR: 1.38,
      clearcoat: 0.85,
      side: THREE.DoubleSide,
    });
    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: '#fff6e2',
      emissive: '#f5be62',
      emissiveIntensity: 1.15,
      roughness: 0.1,
      metalness: 0.1,
      iridescence: 0.9,
      clearcoat: 1.0,
    });
    disposables.push(shellMat, pearlMat);

    const shellPivot = new THREE.Group();
    shellPivot.position.y = 0.58;
    heroGroup.add(shellPivot);

    const halfGeom = new THREE.SphereGeometry(0.84, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.48);
    const bottomShell = new THREE.Mesh(halfGeom, shellMat);
    bottomShell.rotation.x = Math.PI;
    bottomShell.scale.set(1.18, 0.58, 1.0);
    bottomShell.castShadow = true;
    shellPivot.add(bottomShell);

    const topPivot = new THREE.Group();
    topPivot.position.set(0, 0.04, -0.8);
    const topShell = new THREE.Mesh(halfGeom, shellMat);
    topShell.position.set(0, 0, 0.8);
    topShell.scale.set(1.18, 0.58, 1.0);
    topShell.castShadow = true;
    topPivot.add(topShell);
    shellPivot.add(topPivot);

    const pearlGeom = new THREE.SphereGeometry(0.28, 32, 24);
    const pearl = new THREE.Mesh(pearlGeom, pearlMat);
    pearl.position.set(0, 0.16, 0.04);
    shellPivot.add(pearl);

    const pearlLight = new THREE.PointLight('#fde68a', 3.4, 6, 1.6);
    pearlLight.position.set(0, 0.45, 0.25);
    shellPivot.add(pearlLight);

    disposables.push(halfGeom, pearlGeom);

    updateHero = (elapsed, _dt, f) => {
      shellPivot.rotation.y = Math.sin(elapsed * 0.65) * 0.45;
      topPivot.rotation.x = -f * 1.02;
      pearl.position.y = 0.14 + f * 0.14 + Math.sin(elapsed * 2.2) * 0.025;
      pearlLight.intensity = 0.5 + f * 3.8;
    };
  } else {
    // Bespoke 3D Sculptures for the 6 Core Luxury Artifacts
    const corePivot = new THREE.Group();
    corePivot.position.y = 0.86;
    heroGroup.add(corePivot);

    if (propType === 'pendulum') {
      const standGeom = new THREE.TorusGeometry(0.85, 0.04, 14, 48, Math.PI);
      const stand = new THREE.Mesh(standGeom, obsidianMat);
      stand.position.y = -0.3;
      corePivot.add(stand);

      const armPivot = new THREE.Group();
      armPivot.position.y = 0.55;
      const rodGeom = new THREE.CylinderGeometry(0.025, 0.025, 1.15, 16);
      const rod = new THREE.Mesh(rodGeom, goldMat);
      rod.position.y = -0.55;
      armPivot.add(rod);

      const weightGeom = new THREE.SphereGeometry(0.26, 28, 22);
      const weight = new THREE.Mesh(weightGeom, cyanGlowMat);
      weight.position.y = -1.12;
      armPivot.add(weight);
      corePivot.add(armPivot);
      disposables.push(standGeom, rodGeom, weightGeom);

      updateHero = (elapsed, _dt, f) => {
        armPivot.rotation.z = Math.sin(elapsed * (1.8 + f * 1.4)) * (0.45 + f * 0.35);
        corePivot.rotation.y = elapsed * 0.25;
      };
    } else if (propType === 'cube') {
      const boxGeom = new THREE.BoxGeometry(0.95, 0.95, 0.95);
      const box = new THREE.Mesh(boxGeom, goldMat);
      box.castShadow = true;
      corePivot.add(box);

      const coreGeom = new THREE.SphereGeometry(0.32, 24, 18);
      const inner = new THREE.Mesh(coreGeom, cyanGlowMat);
      inner.position.z = 0.32;
      corePivot.add(inner);
      disposables.push(boxGeom, coreGeom);

      updateHero = (elapsed, _dt, f) => {
        corePivot.rotation.y = elapsed * (0.45 + f * 0.45);
        corePivot.rotation.x = Math.sin(elapsed * 1.1) * 0.18;
      };
    } else if (propType === 'prism') {
      const prismGeom = new THREE.CylinderGeometry(0.58, 0.58, 1.28, 3);
      const prism = new THREE.Mesh(prismGeom, glassMat);
      prism.castShadow = true;
      corePivot.add(prism);

      const coreGeom = new THREE.OctahedronGeometry(0.28, 0);
      const inner = new THREE.Mesh(coreGeom, cyanGlowMat);
      corePivot.add(inner);
      disposables.push(prismGeom, coreGeom);

      updateHero = (elapsed, _dt, f) => {
        corePivot.rotation.y = elapsed * 0.55;
        corePivot.rotation.z = 0.22 + (1 - f) * 0.35;
      };
    } else if (propType === 'vault') {
      const chestGeom = new THREE.BoxGeometry(1.18, 0.52, 0.85);
      const chest = new THREE.Mesh(chestGeom, obsidianMat);
      chest.position.y = -0.22;
      corePivot.add(chest);

      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 0.04, -0.42);
      const lidGeom = new THREE.BoxGeometry(1.2, 0.16, 0.86);
      const lid = new THREE.Mesh(lidGeom, goldMat);
      lid.position.set(0, 0.08, 0.42);
      lidPivot.add(lid);
      corePivot.add(lidPivot);

      const orbGeom = new THREE.SphereGeometry(0.24, 24, 18);
      const goldOrb = new THREE.Mesh(orbGeom, goldMat);
      goldOrb.position.y = 0.02;
      corePivot.add(goldOrb);
      disposables.push(chestGeom, lidGeom, orbGeom);

      updateHero = (elapsed, _dt, f) => {
        corePivot.rotation.y = elapsed * 0.3;
        lidPivot.rotation.x = -f * 1.05;
        goldOrb.position.y = 0.02 + f * 0.34 + Math.sin(elapsed * 2.2) * 0.04;
      };
    } else {
      // Aurelia Orb / Chronos Vessel
      const outerGeom = new THREE.SphereGeometry(0.68, 36, 28);
      const outer = new THREE.Mesh(outerGeom, glassMat);
      corePivot.add(outer);

      const innerGeom = new THREE.SphereGeometry(0.32, 28, 22);
      const inner = new THREE.Mesh(innerGeom, goldMat);
      inner.scale.set(1.15, 0.85, 0.95);
      corePivot.add(inner);

      const ringGeom = new THREE.TorusGeometry(0.88, 0.018, 12, 64);
      const ring = new THREE.Mesh(ringGeom, goldMat);
      ring.rotation.x = 1.15;
      corePivot.add(ring);
      disposables.push(outerGeom, innerGeom, ringGeom);

      updateHero = (elapsed, _dt, f) => {
        corePivot.position.y = 0.86 + Math.sin(elapsed * 1.8) * 0.06;
        ring.rotation.z = elapsed * (0.65 + f * 0.6);
        inner.rotation.y = -elapsed * 0.9;
      };
    }
  }

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  const handleResize = () => {
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    const pr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    updateFraming(w, h);
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', handleResize);
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);

  const handleLost = (e: Event) => {
    e.preventDefault();
    onContextLost?.();
  };
  const handleRestored = () => onContextRestored?.();
  renderer.domElement.addEventListener('webglcontextlost', handleLost);
  renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

  const clock = new THREE.Clock();
  let frameId = 0;
  let disposed = false;

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function tick() {
    if (disposed) return;
    const delta = Math.min(clock.getDelta(), 0.08);
    const elapsed = clock.elapsedTime;
    animValue = THREE.MathUtils.damp(
      animValue,
      interactiveActive ? 1 : 0,
      5.5,
      delta
    );
    updateHero(elapsed, delta, animValue);
    controls.update();
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    toggleInteractive: () => {
      interactiveActive = !interactiveActive;
      return interactiveActive;
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
