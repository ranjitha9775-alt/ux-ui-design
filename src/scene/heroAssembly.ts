import * as THREE from 'three';
import {
  createBrushedGoldTextures,
  createPedestalMetalTextures,
} from './textures';
import {
  createGlassCausticShellMaterial,
  createPurpleEnergyRingMaterial,
} from './shaders';

export interface HeroAssemblyHandle {
  group: THREE.Group;
  orbWorldCenter: THREE.Vector3;
  update: (delta: number, elapsed: number) => void;
  dispose: () => void;
}

export function createHeroAssembly(
  isSoftwareGl: boolean,
  maxAnisotropy: number
): HeroAssemblyHandle {
  const disposables: Array<{ dispose: () => void }> = [];

  const goldTextures = createBrushedGoldTextures(maxAnisotropy);
  const pedestalTextures = createPedestalMetalTextures(maxAnisotropy);
  disposables.push(goldTextures, pedestalTextures);

  // Main hero assembly positioned in the bottom-right pocket matching the reference composition
  const group = new THREE.Group();
  group.position.set(2.95, -1.05, 0.25);

  // =========================================================================
  // 1. MULTI-TIERED FUTURISTIC PEDESTAL
  // =========================================================================
  const pedestalGroup = new THREE.Group();
  pedestalGroup.position.set(0, -1.78, 0);
  group.add(pedestalGroup);

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#132238'),
    map: pedestalTextures.map,
    roughnessMap: pedestalTextures.roughnessMap,
    metalness: 0.88,
    roughness: 0.24,
    envMapIntensity: 1.45,
  });
  const obsidianPadMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#07101d'),
    metalness: 0.65,
    roughness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.6,
  });
  const cyanNeonMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#bae6fd'),
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 2.4,
    roughness: 0.15,
    metalness: 0.2,
  });
  const iceCyanRingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e0f2fe'),
    emissive: new THREE.Color('#67e8f9'),
    emissiveIntensity: 2.8,
    roughness: 0.1,
    metalness: 0.1,
  });
  const goldGlowRingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fde68a'),
    emissive: new THREE.Color('#f59e0b'),
    emissiveIntensity: 2.3,
    roughness: 0.15,
    metalness: 0.35,
  });
  const brassTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d99b38'),
    metalness: 0.94,
    roughness: 0.22,
    envMapIntensity: 1.6,
  });

  disposables.push(
    darkMetalMat,
    obsidianPadMat,
    cyanNeonMat,
    iceCyanRingMat,
    goldGlowRingMat,
    brassTrimMat
  );

  // Tiered Lathe profile for crisp stepped metallic bevels
  const tierProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(2.48, 0.0),
    new THREE.Vector2(2.44, 0.12),
    new THREE.Vector2(2.26, 0.18),
    new THREE.Vector2(2.05, 0.2),
    new THREE.Vector2(2.02, 0.32),
    new THREE.Vector2(1.82, 0.38),
    new THREE.Vector2(1.62, 0.4),
    new THREE.Vector2(1.58, 0.52),
    new THREE.Vector2(1.38, 0.58),
    new THREE.Vector2(1.22, 0.6),
    new THREE.Vector2(1.18, 0.68),
    new THREE.Vector2(0.96, 0.72),
    new THREE.Vector2(0.0, 0.72),
  ];
  const pedestalLatheGeo = new THREE.LatheGeometry(tierProfile, 96);
  const pedestalMesh = new THREE.Mesh(pedestalLatheGeo, darkMetalMat);
  pedestalMesh.receiveShadow = !isSoftwareGl;
  pedestalGroup.add(pedestalMesh);
  disposables.push(pedestalLatheGeo);

  // Top glossy obsidian pad inset
  const topPadGeo = new THREE.CylinderGeometry(0.93, 0.95, 0.04, 72);
  const topPadMesh = new THREE.Mesh(topPadGeo, obsidianPadMat);
  topPadMesh.position.y = 0.72;
  pedestalGroup.add(topPadMesh);
  disposables.push(topPadGeo);

  // Illuminated concentric rings matching the reference image's cyan + molten gold pedestal bands
  const ringSpecs: Array<{
    radius: number;
    tube: number;
    y: number;
    mat: THREE.Material;
  }> = [
    // Outer base electric cyan rim
    { radius: 2.42, tube: 0.028, y: 0.12, mat: cyanNeonMat },
    // Outer step warm molten-gold inner rim
    { radius: 2.16, tube: 0.022, y: 0.19, mat: goldGlowRingMat },
    // Mid-tier brushed brass trim
    { radius: 1.98, tube: 0.025, y: 0.33, mat: brassTrimMat },
    // Mid-tier glowing amber-gold energy band
    { radius: 1.72, tube: 0.024, y: 0.395, mat: goldGlowRingMat },
    // Upper-tier thin cyan accent
    { radius: 1.48, tube: 0.018, y: 0.54, mat: cyanNeonMat },
    // Upper-tier warm gold bevel glow
    { radius: 1.24, tube: 0.02, y: 0.6, mat: goldGlowRingMat },
    // Top platform brilliant ice-cyan halo ring
    { radius: 0.96, tube: 0.032, y: 0.735, mat: iceCyanRingMat },
  ];

  for (const spec of ringSpecs) {
    const geo = new THREE.TorusGeometry(spec.radius, spec.tube, 20, 128);
    geo.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, spec.mat);
    mesh.position.y = spec.y;
    pedestalGroup.add(mesh);
    disposables.push(geo);
  }

  // Soft radial cyan/gold emission disc on top of pedestal for subtle light bounce
  const padGlowGeo = new THREE.CircleGeometry(0.92, 64);
  padGlowGeo.rotateX(-Math.PI / 2);
  const padGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#38bdf8'),
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const padGlowMesh = new THREE.Mesh(padGlowGeo, padGlowMat);
  padGlowMesh.position.y = 0.745;
  pedestalGroup.add(padGlowMesh);
  disposables.push(padGlowGeo, padGlowMat);

  // Soft contact grounding shadow beneath pedestal
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(128, 128, 16, 128, 128, 128);
  sGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  sGrad.addColorStop(0.6, 'rgba(2, 10, 22, 0.35)');
  sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 256, 256);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const contactShadowGeo = new THREE.PlaneGeometry(6.4, 6.4);
  contactShadowGeo.rotateX(-Math.PI / 2);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85,
  });
  const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadow.position.y = -0.02;
  pedestalGroup.add(contactShadow);
  disposables.push(shadowTex, contactShadowGeo, contactShadowMat);

  // =========================================================================
  // 2. FLOATING TRANSPARENT GLASS ORB + GOLDEN CORE OBJECT INSIDE
  // =========================================================================
  const orbAnchor = new THREE.Group();
  orbAnchor.position.set(0, 0.16, 0);
  group.add(orbAnchor);

  // Tilted axis group matching the reference orb inclination
  const orbTiltGroup = new THREE.Group();
  orbTiltGroup.rotation.set(0.18, 0, -0.34);
  orbAnchor.add(orbTiltGroup);

  // 2A. Outer Transparent Glass Orb Group (rotates 360° continuously)
  const orbGlassGroup = new THREE.Group();
  orbTiltGroup.add(orbGlassGroup);

  // Sculpted slightly ovoid crystal orb so 360° rotation & refractions read vividly
  const glassOrbGeo = new THREE.SphereGeometry(0.98, 72, 72);
  glassOrbGeo.scale(1.0, 1.13, 0.95);
  const glassOrbMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dbeafe'),
    metalness: 0.0,
    roughness: 0.04,
    transmission: isSoftwareGl ? 0 : 0.94,
    transparent: true,
    opacity: isSoftwareGl ? 0.3 : 1.0,
    ior: 1.54,
    thickness: 1.65,
    attenuationColor: new THREE.Color('#1d4ed8'),
    attenuationDistance: 4.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    iridescence: 0.6,
    iridescenceIOR: 1.33,
    specularIntensity: 1.0,
    specularColor: new THREE.Color('#e0f2fe'),
    envMapIntensity: 2.35,
    depthWrite: false,
  });
  const glassOrbMesh = new THREE.Mesh(glassOrbGeo, glassOrbMat);
  glassOrbMesh.renderOrder = 4;
  orbGlassGroup.add(glassOrbMesh);
  disposables.push(glassOrbGeo, glassOrbMat);

  // Inner caustic & moving reflection-arc shell (makes light sweeps & rotation crisp)
  const causticShellGeo = new THREE.SphereGeometry(0.955, 64, 64);
  causticShellGeo.scale(1.0, 1.13, 0.95);
  const causticShellMat = createGlassCausticShellMaterial();
  const causticShellMesh = new THREE.Mesh(causticShellGeo, causticShellMat);
  causticShellMesh.renderOrder = 3;
  orbGlassGroup.add(causticShellMesh);
  disposables.push(causticShellGeo, causticShellMat);

  // Subtle internal curved glass refraction rib (gives genuine 360-degree rotational parallax on the glass shell)
  const innerGlassLensGeo = new THREE.TorusGeometry(0.92, 0.012, 16, 96);
  const innerGlassLensMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#7dd3fc'),
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 0.45,
    roughness: 0.05,
    metalness: 0.1,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glassHighlightArc1 = new THREE.Mesh(innerGlassLensGeo, innerGlassLensMat);
  glassHighlightArc1.rotation.set(Math.PI * 0.42, 0.35, 0);
  glassHighlightArc1.scale.set(1.0, 1.08, 1.0);
  glassHighlightArc1.renderOrder = 5;
  orbGlassGroup.add(glassHighlightArc1);

  const glassHighlightArc2 = new THREE.Mesh(innerGlassLensGeo, innerGlassLensMat);
  glassHighlightArc2.rotation.set(-Math.PI * 0.3, -0.5, 0.4);
  glassHighlightArc2.scale.set(0.98, 1.05, 0.98);
  glassHighlightArc2.renderOrder = 5;
  orbGlassGroup.add(glassHighlightArc2);
  disposables.push(innerGlassLensGeo, innerGlassLensMat);

  // 2B. Golden Object Inside the Glass Orb (spins independently!)
  // Multi-part sculpted golden ovoid/capsule sculpture with contrasting collar & meridian relief
  const goldenCorePivot = new THREE.Group();
  // Tilt core inside orb so its independent spin shows gleaming 3D asymmetry
  goldenCorePivot.rotation.set(0.28, 0.0, -0.45);
  orbAnchor.add(goldenCorePivot);

  const goldenCoreGroup = new THREE.Group();
  goldenCorePivot.add(goldenCoreGroup);

  const goldPrimaryMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffd369'),
    map: goldTextures.map,
    roughnessMap: goldTextures.roughnessMap,
    bumpMap: goldTextures.bumpMap,
    bumpScale: 0.012,
    metalness: 0.97,
    roughness: 0.16,
    anisotropy: 0.85,
    anisotropyRotation: 0.4,
    clearcoat: 0.75,
    clearcoatRoughness: 0.08,
    envMapIntensity: 2.3,
  });
  const goldMirrorTrimMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffe89e'),
    metalness: 1.0,
    roughness: 0.05,
    clearcoat: 1.0,
    envMapIntensity: 2.5,
  });
  const goldRecessedBronzeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8a5210'),
    metalness: 0.88,
    roughness: 0.44, // >= 0.25 roughness delta vs polished trim
    envMapIntensity: 1.4,
  });
  disposables.push(goldPrimaryMat, goldMirrorTrimMat, goldRecessedBronzeMat);

  // Primary sculpted golden egg/ovoid silhouette via LatheGeometry
  const coreLathePoints: THREE.Vector2[] = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 bottom -> 1 top
    const phi = t * Math.PI;
    // Slight sculptural egg taper + subtle equatorial indentation
    const eggTaper = 1.0 - 0.14 * Math.cos(phi);
    const waistGroove = 1.0 - 0.035 * Math.exp(-Math.pow((t - 0.5) * 14.0, 2));
    const r = Math.sin(phi) * 0.44 * eggTaper * waistGroove;
    const y = -Math.cos(phi) * 0.56;
    coreLathePoints.push(new THREE.Vector2(Math.max(0, r), y));
  }
  const coreBodyGeo = new THREE.LatheGeometry(coreLathePoints, 72);
  coreBodyGeo.computeVertexNormals();
  const coreBodyMesh = new THREE.Mesh(coreBodyGeo, goldPrimaryMat);
  coreBodyMesh.renderOrder = 1;
  goldenCoreGroup.add(coreBodyMesh);
  disposables.push(coreBodyGeo);

  // Recessed dark-bronze equatorial collar
  const collarRecessGeo = new THREE.TorusGeometry(0.422, 0.018, 16, 72);
  collarRecessGeo.rotateX(Math.PI / 2);
  const collarRecessMesh = new THREE.Mesh(collarRecessGeo, goldRecessedBronzeMat);
  collarRecessMesh.renderOrder = 1;
  goldenCoreGroup.add(collarRecessMesh);
  disposables.push(collarRecessGeo);

  // Polished mirror-gold oblique meridian band & polar finials so rotation is unmistakably clear
  const meridianBandGeo = new THREE.TorusGeometry(0.465, 0.016, 16, 72);
  const meridianBandMesh = new THREE.Mesh(meridianBandGeo, goldMirrorTrimMat);
  meridianBandMesh.scale.set(0.95, 1.2, 0.95);
  meridianBandMesh.rotation.set(0.25, 0.6, 0.35);
  meridianBandMesh.renderOrder = 1;
  goldenCoreGroup.add(meridianBandMesh);

  const secondaryMeridianMesh = new THREE.Mesh(meridianBandGeo, goldMirrorTrimMat);
  secondaryMeridianMesh.scale.set(0.94, 1.19, 0.94);
  secondaryMeridianMesh.rotation.set(-0.35, -0.8, 0.2);
  secondaryMeridianMesh.renderOrder = 1;
  goldenCoreGroup.add(secondaryMeridianMesh);
  disposables.push(meridianBandGeo);

  // Subtle warm internal point light inside the golden core
  const coreWarmLight = new THREE.PointLight('#fbbf24', 2.4, 4.5, 1.8);
  coreWarmLight.position.set(0, 0, 0);
  goldenCoreGroup.add(coreWarmLight);

  // =========================================================================
  // 3. GLOWING GOLDEN ORBITAL RING (Continuously orbits around glass orb)
  // =========================================================================
  const goldenRingOrbitGroup = new THREE.Group();
  goldenRingOrbitGroup.rotation.set(0.32, 0.18, 0.34);
  orbAnchor.add(goldenRingOrbitGroup);

  const goldenRingSpinner = new THREE.Group();
  goldenRingOrbitGroup.add(goldenRingSpinner);

  const goldenRingGeo = new THREE.TorusGeometry(1.56, 0.02, 24, 160);
  goldenRingGeo.rotateX(Math.PI / 2);
  const goldenRingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fef3c7'),
    emissive: new THREE.Color('#f59e0b'),
    emissiveIntensity: 3.1,
    roughness: 0.12,
    metalness: 0.4,
  });
  const goldenRingMesh = new THREE.Mesh(goldenRingGeo, goldenRingMat);
  goldenRingMesh.renderOrder = 6;
  goldenRingSpinner.add(goldenRingMesh);

  // Soft additive outer bloom sheath on the golden orbital ring
  const goldenHaloGeo = new THREE.TorusGeometry(1.56, 0.055, 16, 128);
  goldenHaloGeo.rotateX(Math.PI / 2);
  const goldenHaloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#fbbf24'),
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const goldenHaloMesh = new THREE.Mesh(goldenHaloGeo, goldenHaloMat);
  goldenHaloMesh.renderOrder = 6;
  goldenRingSpinner.add(goldenHaloMesh);

  // Traveling luminous orbital flares along the golden ring so orbital speed is super legible
  const flareGeo = new THREE.SphereGeometry(0.048, 20, 20);
  const flareMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#fffbeb'),
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
  });
  const flareGlowGeo = new THREE.SphereGeometry(0.14, 16, 16);
  const flareGlowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#fbbf24'),
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const flare1 = new THREE.Mesh(flareGeo, flareMat);
  flare1.position.set(1.56, 0, 0);
  const flare1Glow = new THREE.Mesh(flareGlowGeo, flareGlowMat);
  flare1.add(flare1Glow);
  goldenRingSpinner.add(flare1);

  const flare2 = new THREE.Mesh(flareGeo, flareMat);
  flare2.scale.setScalar(0.7);
  flare2.position.set(-1.56, 0, 0);
  const flare2Glow = new THREE.Mesh(flareGlowGeo, flareGlowMat);
  flare2.add(flare2Glow);
  goldenRingSpinner.add(flare2);

  // Small orbiting light attached to flare1 so golden reflections sweep across the glass orb!
  const ringSweepLight = new THREE.PointLight('#fcd34d', 3.2, 5.2, 1.5);
  flare1.add(ringSweepLight);

  disposables.push(
    goldenRingGeo,
    goldenRingMat,
    goldenHaloGeo,
    goldenHaloMat,
    flareGeo,
    flareMat,
    flareGlowGeo,
    flareGlowMat
  );

  // =========================================================================
  // 4. LARGE PURPLE ENERGY RING (Rotates in the opposite direction)
  // =========================================================================
  const purpleRingTiltGroup = new THREE.Group();
  purpleRingTiltGroup.position.set(0, -0.18, -0.1);
  purpleRingTiltGroup.rotation.set(1.18, -0.22, 0.34);
  group.add(purpleRingTiltGroup);

  const purpleRingGeo = new THREE.RingGeometry(1.75, 2.55, 128, 4);
  const purpleRingMat = createPurpleEnergyRingMaterial();
  const purpleRingMesh = new THREE.Mesh(purpleRingGeo, purpleRingMat);
  purpleRingMesh.renderOrder = 2;
  purpleRingTiltGroup.add(purpleRingMesh);

  // Secondary crisp inner purple filament ring for depth
  const purpleFilamentGeo = new THREE.TorusGeometry(2.08, 0.018, 16, 140);
  const purpleFilamentMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#c084fc'),
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const purpleFilamentMesh = new THREE.Mesh(purpleFilamentGeo, purpleFilamentMat);
  purpleFilamentMesh.renderOrder = 2;
  purpleRingTiltGroup.add(purpleFilamentMesh);

  disposables.push(
    purpleRingGeo,
    purpleRingMat,
    purpleFilamentGeo,
    purpleFilamentMat
  );

  // World center of the orb for camera targeting
  const orbWorldCenter = new THREE.Vector3(2.95, -0.89, 0.25);

  return {
    group,
    orbWorldCenter,
    update: (delta: number, elapsed: number) => {
      // Gentle zero-gravity levitation of orb + golden ring above the pedestal
      const floatY = Math.sin(elapsed * 0.9) * 0.065;
      orbAnchor.position.y = 0.16 + floatY;

      // 1. Transparent glass orb slowly rotates 360 degrees continuously
      orbGlassGroup.rotation.y += delta * 0.34;
      causticShellMat.uniforms.uTime.value = elapsed;

      // 2. Golden object inside spins independently (opposite/faster gyroscopic spin)
      goldenCoreGroup.rotation.y -= delta * 0.88;
      goldenCoreGroup.rotation.x = Math.sin(elapsed * 0.45) * 0.18;
      goldenCoreGroup.rotation.z += delta * 0.22;

      // 3. Glowing golden ring continuously orbits around the glass orb
      goldenRingSpinner.rotation.y += delta * 0.78;
      goldenRingOrbitGroup.rotation.z = 0.34 + Math.sin(elapsed * 0.38) * 0.08;
      goldenRingOrbitGroup.rotation.x = 0.32 + Math.cos(elapsed * 0.31) * 0.07;

      // 4. Large purple energy ring rotates in the opposite direction
      purpleRingMesh.rotation.z -= delta * 0.48;
      purpleRingTiltGroup.rotation.y -= delta * 0.14;
      purpleRingMat.uniforms.uTime.value = elapsed;

      // Subtle living pulse on pedestal neon rings
      iceCyanRingMat.emissiveIntensity = 2.6 + Math.sin(elapsed * 1.4) * 0.25;
      goldGlowRingMat.emissiveIntensity = 2.2 + Math.cos(elapsed * 1.1) * 0.2;
    },
    dispose: () => {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}
