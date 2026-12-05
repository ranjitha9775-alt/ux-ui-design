import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type SocialTierId = 'bronze' | 'silver' | 'gold' | 'diamond';

export interface SocialStarHeroHandle {
  pulseCelebration: () => void;
  dispose: () => void;
}

export interface TierBadgeHandle {
  setTier: (tierId: SocialTierId) => void;
  dispose: () => void;
}

function detectSoftwareWebGL(): boolean {
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) ?? '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

/**
 * Builds a sculptural 3D faceted 5-point star BufferGeometry with true front/back pyramid peaks.
 */
function createFacetedStarGeometry(
  outerRadius: number,
  innerRadius: number,
  depth: number,
  points = 5
): THREE.BufferGeometry {
  const positions: number[] = [];
  const totalRingVertices = points * 2;
  const ring: Array<[number, number]> = [];

  for (let i = 0; i < totalRingVertices; i++) {
    const angle = (i * Math.PI) / points + Math.PI / 2;
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    ring.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }

  for (let i = 0; i < totalRingVertices; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % totalRingVertices];

    // Front face triangle
    positions.push(0, 0, depth, x1, y1, 0, x2, y2, 0);
    // Back face triangle
    positions.push(0, 0, -depth, x2, y2, 0, x1, y1, 0);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createSoftGlowSprite(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 248, 224, 1)');
    grad.addColorStop(0.35, 'rgba(237, 213, 165, 0.72)');
    grad.addColorStop(0.7, 'rgba(168, 85, 247, 0.28)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function mountSocialStarHeroScene(
  container: HTMLElement,
  onContextLost?: () => void,
  onContextRestored?: () => void
): SocialStarHeroHandle {
  const isSoftwareGl = detectSoftwareWebGL();
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
  camera.position.set(0, 0.12, 6.2);

  // Lighting: rich champagne gold + royal purple rim
  const ambient = new THREE.AmbientLight('#2b124d', 0.9);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight('#fff2d6', 2.8);
  keyLight.position.set(3.5, 4.5, 5.2);
  scene.add(keyLight);

  const purpleRim = new THREE.PointLight('#a855f7', 5.2, 16, 1.4);
  purpleRim.position.set(-3.4, -1.6, 2.2);
  scene.add(purpleRim);

  const goldUnderLight = new THREE.PointLight('#fbbf24', 3.4, 14, 1.5);
  goldUnderLight.position.set(2.8, -2.5, 2.6);
  scene.add(goldUnderLight);

  // Root hero star assembly
  const heroGroup = new THREE.Group();
  scene.add(heroGroup);

  const starMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f4cf7a'),
    metalness: 0.94,
    roughness: 0.14,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    emissive: new THREE.Color('#5a3908'),
    emissiveIntensity: 0.35,
    flatShading: true,
  });

  const coreStarGeo = createFacetedStarGeometry(1.42, 0.56, 0.48, 5);
  const coreStar = new THREE.Mesh(coreStarGeo, starMat);
  heroGroup.add(coreStar);

  // Delicate secondary 5-point halo star rotated 36deg behind main star
  const innerHaloStarGeo = createFacetedStarGeometry(0.95, 0.36, 0.18, 5);
  const innerHaloMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d8b4fe'),
    metalness: 0.72,
    roughness: 0.18,
    emissive: new THREE.Color('#581c87'),
    emissiveIntensity: 0.45,
    flatShading: true,
  });
  const innerHaloStar = new THREE.Mesh(innerHaloStarGeo, innerHaloMat);
  innerHaloStar.rotation.z = Math.PI / 5;
  innerHaloStar.position.z = -0.18;
  heroGroup.add(innerHaloStar);

  // Twin orbital champagne gold rings
  const ringMatGold = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#edd5a5'),
    metalness: 0.92,
    roughness: 0.18,
    emissive: new THREE.Color('#78350f'),
    emissiveIntensity: 0.22,
  });
  const ring1Geo = new THREE.TorusGeometry(1.92, 0.022, 16, 100);
  const ring1 = new THREE.Mesh(ring1Geo, ringMatGold);
  ring1.rotation.set(Math.PI * 0.34, Math.PI * 0.14, 0);
  heroGroup.add(ring1);

  const ringMatPurple = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c084fc'),
    metalness: 0.84,
    roughness: 0.22,
    emissive: new THREE.Color('#6b21a8'),
    emissiveIntensity: 0.4,
  });
  const ring2Geo = new THREE.TorusGeometry(2.24, 0.016, 16, 100);
  const ring2 = new THREE.Mesh(ring2Geo, ringMatPurple);
  ring2.rotation.set(-Math.PI * 0.28, -Math.PI * 0.22, 0.4);
  heroGroup.add(ring2);

  // Orbiting mini golden stars
  const miniStarGeo = createFacetedStarGeometry(0.16, 0.065, 0.06, 5);
  const miniStars: Array<{
    mesh: THREE.Mesh;
    radius: number;
    speed: number;
    phase: number;
    yAmp: number;
    inclination: number;
  }> = [];

  for (let i = 0; i < 8; i++) {
    const mesh = new THREE.Mesh(miniStarGeo, i % 3 === 0 ? innerHaloMat : starMat);
    const radius = 2.0 + (i % 4) * 0.28;
    const speed = (i % 2 === 0 ? 1 : -1) * (0.35 + (i % 3) * 0.14);
    const phase = (i * Math.PI * 2) / 8;
    const yAmp = 0.28 + (i % 3) * 0.18;
    const inclination = (i - 3.5) * 0.14;
    heroGroup.add(mesh);
    miniStars.push({ mesh, radius, speed, phase, yAmp, inclination });
  }

  // Cosmic floating golden & amethyst dust particles
  const particleCount = isSoftwareGl ? 70 : 140;
  const pPos = new Float32Array(particleCount * 3);
  const pColor = new Float32Array(particleCount * 3);
  const cGold = new THREE.Color('#fde68a');
  const cViolet = new THREE.Color('#c084fc');

  for (let i = 0; i < particleCount; i++) {
    const r = 1.8 + Math.random() * 4.5;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    pPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pPos[i * 3 + 1] = (Math.random() - 0.5) * 4.4;
    pPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 0.8;

    const mixed = i % 3 === 0 ? cViolet : cGold;
    pColor[i * 3] = mixed.r;
    pColor[i * 3 + 1] = mixed.g;
    pColor[i * 3 + 2] = mixed.b;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(pColor, 3));
  const glowSprite = createSoftGlowSprite();
  const particleMat = new THREE.PointsMaterial({
    size: 0.17,
    map: glowSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  let pointerX = 0;
  let pointerY = 0;
  let pulseBoost = 0;
  let rafId = 0;
  let disposed = false;
  const startTime = performance.now();

  const onPointerMove = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  };

  const onClick = () => {
    pulseBoost = 1.0;
  };

  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('click', onClick);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    onContextLost?.();
  };
  const handleContextRestored = () => {
    onContextRestored?.();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const nextW = Math.max(Math.floor(entry.contentRect.width), 1);
      const nextH = Math.max(Math.floor(entry.contentRect.height), 1);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    }
  });
  resizeObserver.observe(container);

  const renderFrame = () => {
    if (disposed) return;
    rafId = window.requestAnimationFrame(renderFrame);

    const t = (performance.now() - startTime) * 0.001;
    pulseBoost *= 0.94;

    const targetRotY = pointerX * 0.45 + t * (0.42 + pulseBoost * 1.6);
    const targetRotX = pointerY * 0.22 + Math.sin(t * 0.7) * 0.08;

    heroGroup.rotation.y += (targetRotY - heroGroup.rotation.y) * 0.07;
    heroGroup.rotation.x += (targetRotX - heroGroup.rotation.x) * 0.07;
    heroGroup.position.y = Math.sin(t * 1.45) * 0.14;

    const scalePulse = 1 + pulseBoost * 0.12;
    coreStar.scale.setScalar(scalePulse);
    innerHaloStar.rotation.z = Math.PI / 5 - t * 0.25;

    ring1.rotation.z = t * 0.22;
    ring2.rotation.z = -t * 0.18;

    for (const item of miniStars) {
      const a = t * item.speed + item.phase;
      item.mesh.position.set(
        Math.cos(a) * item.radius,
        Math.sin(a * 1.3) * item.yAmp + Math.sin(a) * item.inclination,
        Math.sin(a) * item.radius * 0.75
      );
      item.mesh.rotation.y = t * 1.4 + item.phase;
      item.mesh.rotation.z = t * 0.9;
    }

    particles.rotation.y = t * 0.06;
    particles.rotation.x = Math.sin(t * 0.18) * 0.05;

    renderer.render(scene, camera);
  };

  renderFrame();

  return {
    pulseCelebration: () => {
      pulseBoost = 1.0;
    },
    dispose: () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('click', onClick);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      coreStarGeo.dispose();
      innerHaloStarGeo.dispose();
      miniStarGeo.dispose();
      ring1Geo.dispose();
      ring2Geo.dispose();
      particleGeo.dispose();
      starMat.dispose();
      innerHaloMat.dispose();
      ringMatGold.dispose();
      ringMatPurple.dispose();
      particleMat.dispose();
      glowSprite.dispose();
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}

const TIER_VISUALS: Record<
  SocialTierId,
  {
    starColor: string;
    emissive: string;
    ringColor: string;
    metalness: number;
    roughness: number;
    transmission: number;
    ior: number;
  }
> = {
  bronze: {
    starColor: '#d98a4e',
    emissive: '#4d2209',
    ringColor: '#92400e',
    metalness: 0.9,
    roughness: 0.24,
    transmission: 0,
    ior: 1.5,
  },
  silver: {
    starColor: '#e2e8f0',
    emissive: '#334155',
    ringColor: '#94a3b8',
    metalness: 0.96,
    roughness: 0.12,
    transmission: 0,
    ior: 1.5,
  },
  gold: {
    starColor: '#f6d27a',
    emissive: '#6d4407',
    ringColor: '#edd5a5',
    metalness: 0.95,
    roughness: 0.12,
    transmission: 0,
    ior: 1.5,
  },
  diamond: {
    starColor: '#e9d5ff',
    emissive: '#6b21a8',
    ringColor: '#c084fc',
    metalness: 0.18,
    roughness: 0.04,
    transmission: 0.86,
    ior: 2.35,
  },
};

export function mountTierBadgeScene(
  container: HTMLElement,
  initialTier: SocialTierId
): TierBadgeHandle {
  const isSoftwareGl = detectSoftwareWebGL();
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
  camera.position.set(0, 0, 4.4);

  scene.add(new THREE.AmbientLight('#2e1065', 1.1));
  const key = new THREE.DirectionalLight('#fff5db', 2.8);
  key.position.set(3, 3.5, 4);
  scene.add(key);
  const violetFill = new THREE.PointLight('#a855f7', 4.0, 12);
  violetFill.position.set(-2.5, -1.8, 2.4);
  scene.add(violetFill);

  const badgeGroup = new THREE.Group();
  scene.add(badgeGroup);

  const cfg = TIER_VISUALS[initialTier];
  const starGeo = createFacetedStarGeometry(0.98, 0.42, 0.34, 5);
  const starMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(cfg.starColor),
    emissive: new THREE.Color(cfg.emissive),
    emissiveIntensity: 0.4,
    metalness: cfg.metalness,
    roughness: cfg.roughness,
    transmission: cfg.transmission,
    ior: cfg.ior,
    thickness: 0.8,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    flatShading: true,
  });
  const starMesh = new THREE.Mesh(starGeo, starMat);
  badgeGroup.add(starMesh);

  const bezelGeo = new THREE.TorusGeometry(1.25, 0.065, 20, 80);
  const bezelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cfg.ringColor),
    metalness: 0.92,
    roughness: 0.16,
  });
  const bezelMesh = new THREE.Mesh(bezelGeo, bezelMat);
  badgeGroup.add(bezelMesh);

  const innerRingGeo = new THREE.TorusGeometry(1.12, 0.018, 12, 72);
  const innerRingMesh = new THREE.Mesh(innerRingGeo, bezelMat);
  badgeGroup.add(innerRingMesh);

  let disposed = false;
  let rafId = 0;
  const start = performance.now();

  const resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const nextW = Math.max(Math.floor(entry.contentRect.width), 1);
      const nextH = Math.max(Math.floor(entry.contentRect.height), 1);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    }
  });
  resizeObserver.observe(container);

  const tick = () => {
    if (disposed) return;
    rafId = window.requestAnimationFrame(tick);
    const t = (performance.now() - start) * 0.001;
    badgeGroup.rotation.y = t * 0.85;
    badgeGroup.rotation.x = Math.sin(t * 1.1) * 0.16;
    badgeGroup.position.y = Math.sin(t * 1.6) * 0.06;
    renderer.render(scene, camera);
  };
  tick();

  return {
    setTier: (tierId: SocialTierId) => {
      const next = TIER_VISUALS[tierId];
      starMat.color.set(next.starColor);
      starMat.emissive.set(next.emissive);
      starMat.metalness = next.metalness;
      starMat.roughness = next.roughness;
      starMat.transmission = next.transmission;
      starMat.ior = next.ior;
      starMat.needsUpdate = true;
      bezelMat.color.set(next.ringColor);
      bezelMat.needsUpdate = true;
    },
    dispose: () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      starGeo.dispose();
      bezelGeo.dispose();
      innerRingGeo.dispose();
      starMat.dispose();
      bezelMat.dispose();
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
