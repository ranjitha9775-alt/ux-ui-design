import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface MountedBearHamsterScene {
  replay: () => void;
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

/**
 * Generates procedural soft plush fur albedo + micro-fiber bump textures
 * with zero external asset dependencies.
 */
function createPlushFurTextures(maxAnisotropy: number) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Soft warm beige base
  cCtx.fillStyle = '#efd8b8';
  cCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle multi-layered fur fibers
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 5 + rand() * 9;
    const ang = Math.PI * 0.5 + (rand() - 0.5) * 0.45;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;

    const tone = rand();
    cCtx.strokeStyle =
      tone < 0.35
        ? 'rgba(255, 246, 232, 0.36)'
        : tone < 0.72
          ? 'rgba(232, 198, 152, 0.34)'
          : 'rgba(209, 169, 118, 0.25)';
    cCtx.lineWidth = 1.1 + rand() * 1.1;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.lineTo(x + dx, y + dy);
    cCtx.stroke();

    const bVal = Math.floor(108 + tone * 52);
    bCtx.strokeStyle = `rgba(${bVal},${bVal},${bVal},0.35)`;
    bCtx.lineWidth = 1.2;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + dx, y + dy);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(130, 108, 86, 0.32)');
  grad.addColorStop(0.55, 'rgba(130, 108, 86, 0.12)');
  grad.addColorStop(1, 'rgba(130, 108, 86, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHeartGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.14);
  shape.bezierCurveTo(0.18, -0.02, 0.24, 0.16, 0.12, 0.22);
  shape.bezierCurveTo(0.05, 0.25, 0.0, 0.17, 0, 0.12);
  shape.bezierCurveTo(0.0, 0.17, -0.05, 0.25, -0.12, 0.22);
  shape.bezierCurveTo(-0.24, 0.16, -0.18, -0.02, 0, -0.14);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.035,
    bevelThickness: 0.035,
  });
  geom.center();
  return geom;
}

function smoothWindow(t: number, start: number, end: number, fade = 0.22): number {
  if (t <= start || t >= end) return 0;
  const fadeIn = THREE.MathUtils.smoothstep(t, start, Math.min(end, start + fade));
  const fadeOut = 1 - THREE.MathUtils.smoothstep(t, Math.max(start, end - fade), end);
  return fadeIn * fadeOut;
}

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export interface BearHamsterOptions {
  transparentBackground?: boolean;
  onCycleComplete?: () => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export function mountBearHamsterScene(
  container: HTMLElement,
  options: BearHamsterOptions = {}
): MountedBearHamsterScene {
  const {
    transparentBackground = false,
    onCycleComplete,
    onContextLost,
    onContextRestored,
  } = options;
  const isSoftwareGl = detectSoftwareWebGL();
  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  renderer.setClearColor(0xffffff, transparentBackground ? 0 : 1);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const disposables: Array<{ dispose: () => void }> = [];
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  if (!transparentBackground) {
    scene.background = new THREE.Color('#ffffff');
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  roomEnv.dispose();
  pmrem.dispose();

  // Centered framing with generous empty space around the creature
  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 50);
  const updateCameraFraming = (w: number, h: number) => {
    const aspect = w / Math.max(h, 1);
    camera.aspect = aspect;
    // Generous pure-white studio margins on both portrait mobile and wide desktop
    const zDist = aspect < 0.72 ? 8.8 : aspect < 1.0 ? 7.6 : 6.9;
    camera.position.set(0, 1.05, zDist);
    camera.lookAt(0, 0.94, 0);
    camera.updateProjectionMatrix();
  };
  updateCameraFraming(width, height);

  // Soft Pixar Studio Lighting Rig
  const hemiLight = new THREE.HemisphereLight('#ffffff', '#ecd7be', 1.35);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#fff8ec', 1.95);
  keyLight.position.set(3.2, 5.8, 5.4);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 18;
    const d = 2.6;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#eef6ff', 0.9);
  fillLight.position.set(-4.2, 2.5, 4.0);
  scene.add(fillLight);

  // Soft rim light to catch peach-fuzz fur sheen on edges & ears
  const rimLight = new THREE.DirectionalLight('#fff2da', 1.45);
  rimLight.position.set(-1.5, 4.0, -4.5);
  scene.add(rimLight);

  // Procedural Fur & Plush Materials
  const furTex = createPlushFurTextures(maxAnisotropy);
  const contactTex = createContactShadowTexture();
  disposables.push(furTex.map, furTex.bumpMap, contactTex);

  const furMat = new THREE.MeshPhysicalMaterial({
    color: '#f2d9b8',
    map: furTex.map,
    bumpMap: furTex.bumpMap,
    bumpScale: 0.015,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 1.0,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color('#fff9f0'),
    envMapIntensity: 0.42,
  });

  const creamMat = new THREE.MeshPhysicalMaterial({
    color: '#fff6e8',
    bumpMap: furTex.bumpMap,
    bumpScale: 0.01,
    roughness: 0.84,
    metalness: 0.0,
    sheen: 0.9,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('#ffffff'),
    envMapIntensity: 0.4,
  });

  const blushMat = new THREE.MeshPhysicalMaterial({
    color: '#fca5b4',
    roughness: 0.68,
    metalness: 0.0,
    sheen: 0.7,
    sheenColor: new THREE.Color('#ffdce2'),
    envMapIntensity: 0.35,
  });

  const noseMat = new THREE.MeshPhysicalMaterial({
    color: '#6d3e34',
    roughness: 0.25,
    metalness: 0.0,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });

  const eyeDarkMat = new THREE.MeshPhysicalMaterial({
    color: '#120a07',
    roughness: 0.04,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.15,
  });

  const irisMat = new THREE.MeshPhysicalMaterial({
    color: '#4e2d1a',
    roughness: 0.14,
    clearcoat: 0.9,
  });

  const catchlightMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  const mouthInnerMat = new THREE.MeshStandardMaterial({
    color: '#6e1e2b',
    roughness: 0.55,
  });

  const tongueMat = new THREE.MeshStandardMaterial({
    color: '#fb7185',
    roughness: 0.45,
  });

  const heartMat = new THREE.MeshPhysicalMaterial({
    color: '#fb7185',
    emissive: '#f43f5e',
    emissiveIntensity: 0.18,
    roughness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    transparent: true,
    opacity: 0,
  });

  const contactMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });

  disposables.push(
    furMat,
    creamMat,
    blushMat,
    noseMat,
    eyeDarkMat,
    irisMat,
    catchlightMat,
    mouthInnerMat,
    tongueMat,
    heartMat,
    contactMat
  );

  // Ground Contact Shadow Plane (centered at y = 0)
  const shadowPlaneGeom = new THREE.PlaneGeometry(2.1, 2.1);
  const contactShadow = new THREE.Mesh(shadowPlaneGeom, contactMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.005;
  scene.add(contactShadow);
  disposables.push(shadowPlaneGeom);

  if (!isSoftwareGl) {
    const floorShadowMat = new THREE.ShadowMaterial({ opacity: 0.08 });
    const floorShadowGeom = new THREE.PlaneGeometry(6, 6);
    const floorShadow = new THREE.Mesh(floorShadowGeom, floorShadowMat);
    floorShadow.rotation.x = -Math.PI / 2;
    floorShadow.receiveShadow = true;
    scene.add(floorShadow);
    disposables.push(floorShadowMat, floorShadowGeom);
  }

  // =========================================================================
  // COMPOSITE CUTE PLUMP BEAR-HAMSTER CHARACTER RIG (Bottom-Center Pivot)
  // =========================================================================
  const characterRoot = new THREE.Group();
  scene.add(characterRoot);

  // Squash & stretch anchor sits at foot level (y = 0)
  const squashPivot = new THREE.Group();
  characterRoot.add(squashPivot);

  // Hip / Torso pivot
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.72, 0);
  squashPivot.add(torsoGroup);

  // 1. Plump Pear-Shaped Hamster Body (LatheGeometry)
  const torsoPts = [
    new THREE.Vector2(0.0, -0.56),
    new THREE.Vector2(0.42, -0.52),
    new THREE.Vector2(0.68, -0.32),
    new THREE.Vector2(0.76, -0.05),
    new THREE.Vector2(0.7, 0.24),
    new THREE.Vector2(0.56, 0.44),
    new THREE.Vector2(0.0, 0.5),
  ];
  const bodyGeom = new THREE.LatheGeometry(torsoPts, 36);
  const bodyMesh = new THREE.Mesh(bodyGeom, furMat);
  bodyMesh.scale.set(1.02, 1.0, 0.94);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  torsoGroup.add(bodyMesh);
  disposables.push(bodyGeom);

  // Cream Fluffy Belly Oval
  const bellyGeom = new THREE.SphereGeometry(0.52, 28, 22);
  const bellyMesh = new THREE.Mesh(bellyGeom, creamMat);
  bellyMesh.position.set(0, -0.06, 0.36);
  bellyMesh.scale.set(0.92, 0.96, 0.52);
  torsoGroup.add(bellyMesh);
  disposables.push(bellyGeom);

  // Little Fluffy Pom-Pom Tail in Back
  const tailGeom = new THREE.SphereGeometry(0.18, 20, 16);
  const tailMesh = new THREE.Mesh(tailGeom, creamMat);
  tailMesh.position.set(0, -0.32, -0.68);
  torsoGroup.add(tailMesh);
  disposables.push(tailGeom);

  // 2. Stubby Plump Feet (pivoted under torso)
  const footGeom = new THREE.CapsuleGeometry(0.145, 0.14, 10, 18);
  const toePadGeom = new THREE.CircleGeometry(0.085, 18);
  disposables.push(footGeom, toePadGeom);

  function buildFoot(xPos: number) {
    const footPivot = new THREE.Group();
    footPivot.position.set(xPos, 0.14, 0.08);
    const foot = new THREE.Mesh(footGeom, furMat);
    foot.rotation.x = Math.PI / 2;
    foot.scale.set(1.05, 1.0, 0.82);
    foot.castShadow = true;
    footPivot.add(foot);

    const sole = new THREE.Mesh(toePadGeom, blushMat);
    sole.position.set(0, -0.01, 0.21);
    footPivot.add(sole);

    squashPivot.add(footPivot);
    return footPivot;
  }

  const leftFoot = buildFoot(-0.34);
  const rightFoot = buildFoot(0.34);

  // 3. Big Round Fluffy Head Group
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.44, 0.02);
  torsoGroup.add(headPivot);

  const headGeom = new THREE.SphereGeometry(0.68, 36, 28);
  const headMesh = new THREE.Mesh(headGeom, furMat);
  headMesh.position.set(0, 0.42, 0);
  headMesh.scale.set(1.08, 0.94, 0.98);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);
  disposables.push(headGeom);

  // Chubby Hamster Cheek Puffs (Lower-Left & Lower-Right)
  const cheekPuffGeom = new THREE.SphereGeometry(0.28, 24, 18);
  const leftCheekPuff = new THREE.Mesh(cheekPuffGeom, furMat);
  leftCheekPuff.position.set(-0.46, 0.26, 0.34);
  leftCheekPuff.scale.set(1.08, 0.86, 0.88);
  const rightCheekPuff = new THREE.Mesh(cheekPuffGeom, furMat);
  rightCheekPuff.position.set(0.46, 0.26, 0.34);
  rightCheekPuff.scale.set(1.08, 0.86, 0.88);
  headPivot.add(leftCheekPuff, rightCheekPuff);
  disposables.push(cheekPuffGeom);

  // Soft Cream Muzzle Patch
  const muzzleGeom = new THREE.SphereGeometry(0.26, 24, 18);
  const muzzleMesh = new THREE.Mesh(muzzleGeom, creamMat);
  muzzleMesh.position.set(0, 0.27, 0.56);
  muzzleMesh.scale.set(1.22, 0.84, 0.56);
  headPivot.add(muzzleMesh);
  disposables.push(muzzleGeom);

  // Soft Fluffy Hair Tuft on Top of Head (3 tiny curved fur curls)
  const tuftGeom = new THREE.ConeGeometry(0.085, 0.22, 16);
  const tuftGroup = new THREE.Group();
  tuftGroup.position.set(0, 1.05, 0.06);
  const t1 = new THREE.Mesh(tuftGeom, furMat);
  t1.rotation.z = 0.25;
  t1.position.set(-0.04, 0.02, 0);
  const t2 = new THREE.Mesh(tuftGeom, creamMat);
  t2.scale.set(0.8, 0.85, 0.8);
  t2.rotation.z = -0.35;
  t2.position.set(0.06, 0.0, 0.02);
  tuftGroup.add(t1, t2);
  headPivot.add(tuftGroup);
  disposables.push(tuftGeom);

  // Tiny Round Bear-Hamster Ears
  const outerEarGeom = new THREE.SphereGeometry(0.19, 22, 18);
  const innerEarGeom = new THREE.SphereGeometry(0.115, 18, 14);
  disposables.push(outerEarGeom, innerEarGeom);

  function buildEar(xPos: number, tilt: number) {
    const earPivot = new THREE.Group();
    earPivot.position.set(xPos, 0.92, -0.02);
    earPivot.rotation.z = tilt;

    const outer = new THREE.Mesh(outerEarGeom, furMat);
    outer.scale.set(1.0, 1.05, 0.55);
    outer.castShadow = true;
    earPivot.add(outer);

    const inner = new THREE.Mesh(innerEarGeom, blushMat);
    inner.position.set(0, -0.01, 0.058);
    inner.scale.set(1.0, 1.0, 0.45);
    earPivot.add(inner);

    headPivot.add(earPivot);
    return earPivot;
  }

  const leftEar = buildEar(-0.5, 0.48);
  const rightEar = buildEar(0.5, -0.48);

  // 4. Big Expressive Pixar Eyes + Eyelids (Supports Wide-Open & Wink!)
  const eyeBallGeom = new THREE.SphereGeometry(0.145, 28, 22);
  const irisGeom = new THREE.SphereGeometry(0.132, 24, 18);
  const catchMainGeom = new THREE.SphereGeometry(0.046, 16, 12);
  const catchSubGeom = new THREE.SphereGeometry(0.022, 12, 10);
  const lidGeom = new THREE.SphereGeometry(0.156, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const winkArcGeom = new THREE.TorusGeometry(0.105, 0.02, 12, 24, Math.PI);
  disposables.push(eyeBallGeom, irisGeom, catchMainGeom, catchSubGeom, lidGeom, winkArcGeom);

  interface EyeRig {
    pivot: THREE.Group;
    ball: THREE.Group;
    upperLid: THREE.Mesh;
    winkArc: THREE.Mesh;
  }

  function buildEye(xPos: number): EyeRig {
    const pivot = new THREE.Group();
    pivot.position.set(xPos, 0.45, 0.57);
    pivot.rotation.y = xPos > 0 ? 0.16 : -0.16;

    const ball = new THREE.Group();
    const sclera = new THREE.Mesh(eyeBallGeom, eyeDarkMat);
    sclera.scale.set(1.0, 1.08, 0.76);
    ball.add(sclera);

    const iris = new THREE.Mesh(irisGeom, irisMat);
    iris.position.set(0, -0.01, 0.018);
    iris.scale.set(0.94, 0.98, 0.72);
    ball.add(iris);

    const g1 = new THREE.Mesh(catchMainGeom, catchlightMat);
    g1.position.set(0.048, 0.056, 0.092);
    ball.add(g1);

    const g2 = new THREE.Mesh(catchSubGeom, catchlightMat);
    g2.position.set(-0.042, -0.042, 0.095);
    ball.add(g2);

    pivot.add(ball);

    const upperLid = new THREE.Mesh(lidGeom, furMat);
    upperLid.scale.set(1.02, 1.08, 0.8);
    upperLid.rotation.x = -1.45; // open by default
    pivot.add(upperLid);

    // Cute happy wink/blink crescent curve (shown when blinking or winking)
    const winkArc = new THREE.Mesh(winkArcGeom, noseMat);
    winkArc.position.set(0, -0.02, 0.11);
    winkArc.visible = false;
    pivot.add(winkArc);

    headPivot.add(pivot);
    return { pivot, ball, upperLid, winkArc };
  }

  const leftEye = buildEye(-0.27);
  const rightEye = buildEye(0.27);

  // Rosy Blush Cheeks
  const blushPatchGeom = new THREE.SphereGeometry(0.11, 18, 14);
  const leftBlush = new THREE.Mesh(blushPatchGeom, blushMat);
  leftBlush.position.set(-0.43, 0.28, 0.53);
  leftBlush.scale.set(1.25, 0.72, 0.42);
  leftBlush.rotation.y = -0.45;

  const rightBlush = new THREE.Mesh(blushPatchGeom, blushMat);
  rightBlush.position.set(0.43, 0.28, 0.53);
  rightBlush.scale.set(1.25, 0.72, 0.42);
  rightBlush.rotation.y = 0.45;
  headPivot.add(leftBlush, rightBlush);
  disposables.push(blushPatchGeom);

  // Tiny Button Nose
  const noseGeom = new THREE.SphereGeometry(0.068, 20, 16);
  const noseMesh = new THREE.Mesh(noseGeom, noseMat);
  noseMesh.position.set(0, 0.32, 0.71);
  noseMesh.scale.set(1.25, 0.88, 0.8);
  headPivot.add(noseMesh);
  disposables.push(noseGeom);

  // Expressive Open-Mouth Happy Smile + Kiss 'O' Mouth Rig
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, 0.2, 0.68);
  headPivot.add(mouthGroup);

  const smileShape = new THREE.Shape();
  smileShape.moveTo(-0.13, 0.03);
  smileShape.quadraticCurveTo(0, 0.01, 0.13, 0.03);
  smileShape.quadraticCurveTo(0.11, -0.13, 0, -0.14);
  smileShape.quadraticCurveTo(-0.11, -0.13, -0.13, 0.03);

  const openMouthGeom = new THREE.ShapeGeometry(smileShape, 20);
  const openMouth = new THREE.Mesh(openMouthGeom, mouthInnerMat);
  mouthGroup.add(openMouth);

  const tongueGeom = new THREE.SphereGeometry(0.058, 16, 12);
  const tongue = new THREE.Mesh(tongueGeom, tongueMat);
  tongue.position.set(0, -0.085, 0.014);
  tongue.scale.set(1.15, 0.65, 0.45);
  mouthGroup.add(tongue);

  const kissMouthGeom = new THREE.TorusGeometry(0.036, 0.016, 12, 24);
  const kissMouth = new THREE.Mesh(kissMouthGeom, tongueMat);
  kissMouth.position.set(0, -0.01, 0.025);
  kissMouth.visible = false;
  mouthGroup.add(kissMouth);
  disposables.push(openMouthGeom, tongueGeom, kissMouthGeom);

  // 5. Articulated Plump Arms + Hands + Expressive Point & Thumbs-Up Digits
  const armGeom = new THREE.CapsuleGeometry(0.13, 0.28, 10, 18);
  const handGeom = new THREE.SphereGeometry(0.135, 20, 16);
  const fingerGeom = new THREE.CapsuleGeometry(0.042, 0.12, 8, 12);
  const thumbGeom = new THREE.CapsuleGeometry(0.048, 0.11, 8, 12);
  disposables.push(armGeom, handGeom, fingerGeom, thumbGeom);

  interface ArmRig {
    shoulder: THREE.Group;
    hand: THREE.Group;
    pointFinger: THREE.Mesh;
    thumbDigit: THREE.Mesh;
  }

  function buildArm(side: 'left' | 'right'): ArmRig {
    const dir = side === 'left' ? -1 : 1;
    const shoulder = new THREE.Group();
    shoulder.position.set(dir * 0.66, 0.18, 0.08);

    const upper = new THREE.Mesh(armGeom, furMat);
    upper.position.set(dir * 0.14, -0.12, 0);
    upper.rotation.z = dir * 0.65;
    upper.castShadow = true;
    shoulder.add(upper);

    const hand = new THREE.Group();
    hand.position.set(dir * 0.3, -0.26, 0.05);

    const palm = new THREE.Mesh(handGeom, creamMat);
    palm.scale.set(1.0, 0.95, 0.85);
    palm.castShadow = true;
    hand.add(palm);

    // Pointing index finger (extends smoothly when pointing!)
    const pointFinger = new THREE.Mesh(fingerGeom, creamMat);
    pointFinger.position.set(0, 0.02, 0.12);
    pointFinger.rotation.x = Math.PI / 2;
    pointFinger.scale.set(0.01, 0.01, 0.01);
    hand.add(pointFinger);

    // Thumbs-up digit (extends smoothly during thumbs up!)
    const thumbDigit = new THREE.Mesh(thumbGeom, creamMat);
    thumbDigit.position.set(-dir * 0.04, 0.13, 0.03);
    thumbDigit.scale.set(0.01, 0.01, 0.01);
    hand.add(thumbDigit);

    shoulder.add(hand);
    torsoGroup.add(shoulder);
    return { shoulder, hand, pointFinger, thumbDigit };
  }

  const leftArm = buildArm('left');
  const rightArm = buildArm('right');

  // 6. Floating 3D Glossy Kiss Heart (appears when blowing a kiss)
  const heartGeom = createHeartGeometry();
  const kissHeart = new THREE.Mesh(heartGeom, heartMat);
  kissHeart.visible = false;
  scene.add(kissHeart);
  disposables.push(heartGeom);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // =========================================================================
  // CHOREOGRAPHY LOOP (~9.0s Loopable Reaction Clip)
  // =========================================================================
  const LOOP_DURATION = 9.0;
  const clock = new THREE.Clock();
  let animTime = 0;
  let frameId = 0;
  let disposed = false;

  const handleResize = () => {
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    const pr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    updateCameraFraming(w, h);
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
  const handleRestored = () => {
    onContextRestored?.();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleLost);
  renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

  let cycleFired = false;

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
    animTime = (animTime + delta) % LOOP_DURATION;
    const t = animTime;

    // -----------------------------------------------------------------------
    // Phase Weights across the 9.0s Loop
    // 0.00 - 0.85: Pop up from bottom with cute bounce
    // 0.85 - 2.15: Jump happily & clap hands
    // 2.15 - 3.35: Point eagerly towards camera / product
    // 3.35 - 4.75: Quick happy dance & sway side to side
    // 4.75 - 5.85: Wave arms & tilt head
    // 5.85 - 7.05: Blow a kiss (+ floating 3D heart)
    // 7.05 - 8.45: Thumbs up & cute wink
    // 8.45 - 9.00: Playful zip down into loop restart
    // -----------------------------------------------------------------------
    const clapW = smoothWindow(t, 0.9, 2.12, 0.22);
    const pointW = smoothWindow(t, 2.12, 3.38, 0.24);
    const danceW = smoothWindow(t, 3.38, 4.75, 0.24);
    const waveW = smoothWindow(t, 4.75, 5.88, 0.22);
    const kissW = smoothWindow(t, 5.88, 7.08, 0.22);
    const thumbW = smoothWindow(t, 7.08, 8.48, 0.22);

    // Base vertical pop-up + bounce + jumps + zip-down
    let posY = 0;
    let posX = 0;
    let squashY = 1.0;

    if (t < 0.85) {
      // Sudden pop up from bottom with overshoot & landing squash
      const p = THREE.MathUtils.clamp(t / 0.56, 0, 1);
      const pop = easeOutBack(p);
      posY = THREE.MathUtils.lerp(-2.8, 0, pop);
      const settle = Math.exp(-Math.max(0, t - 0.45) * 6.5) * Math.sin((t - 0.45) * 18);
      squashY = p < 0.7 ? 1.14 : 1.0 - settle * 0.22;
    } else if (t >= 8.55) {
      // Quick elastic dip out at end of loop so pop-up replays crisply
      const exitP = THREE.MathUtils.smoothstep(t, 8.55, 9.0);
      posY = -2.8 * exitP * exitP;
      squashY = 1.0 + exitP * 0.16;
    } else {
      // Jumps during clap phase
      if (t >= 0.92 && t <= 2.08) {
        const jumpPhase = ((t - 0.92) / 1.16) * Math.PI * 2;
        const hop = Math.abs(Math.sin(jumpPhase));
        posY += hop * 0.46;
        squashY = hop < 0.15 ? 0.86 : 1.0 + hop * 0.12;
      }

      // Quick happy dance bounce & side-to-side sway
      if (danceW > 0) {
        const beat = (t - 3.38) * 9.5;
        posX += Math.sin(beat) * 0.26 * danceW;
        posY += Math.abs(Math.sin(beat)) * 0.14 * danceW;
        squashY *= 1.0 - Math.abs(Math.cos(beat)) * 0.08 * danceW;
      }
    }

    // Volume-preserving squash & stretch
    const squashXZ = 1 / Math.sqrt(Math.max(squashY, 0.6));
    characterRoot.position.set(posX, posY, 0);
    squashPivot.scale.set(squashXZ, squashY, squashXZ);

    // Contact shadow tracks height & entry/exit smoothly
    const airborneScale = Math.max(0.45, 1.0 - Math.max(0, posY) * 0.45);
    const groundVis =
      t < 0.35
        ? THREE.MathUtils.smoothstep(t, 0.2, 0.45)
        : t > 8.55
          ? 1 - THREE.MathUtils.smoothstep(t, 8.55, 8.85)
          : 1;
    contactShadow.scale.setScalar(airborneScale);
    contactMat.opacity = 0.72 * airborneScale * groundVis;

    // Torso lean & happy sway
    const swayRotZ =
      danceW * Math.sin((t - 3.38) * 9.5) * 0.18 +
      waveW * Math.sin((t - 4.75) * 6.5) * 0.08;
    const leanForwardX = pointW * 0.16 + kissW * 0.1;
    const turnBodyY =
      pointW * 0.24 - // turns slightly toward product on the right!
      danceW * Math.sin((t - 3.38) * 4.75) * 0.22 +
      thumbW * -0.14;

    torsoGroup.rotation.set(leanForwardX, turnBodyY, swayRotZ);

    // Cute Stubby Feet Dance / Jump Tuck
    const airFactor = Math.min(1, Math.max(0, posY * 2.1));
    const danceStep = danceW * Math.sin((t - 3.38) * 9.5);
    leftFoot.position.y = 0.14 + Math.max(0, danceStep) * 0.12 - airFactor * 0.04;
    rightFoot.position.y = 0.14 + Math.max(0, -danceStep) * 0.12 - airFactor * 0.04;
    leftFoot.rotation.x = airFactor * 0.35 - Math.max(0, danceStep) * 0.3;
    rightFoot.rotation.x = airFactor * 0.35 - Math.max(0, -danceStep) * 0.3;

    // Head Tilts, Excitement Nods & Ear Bounces
    const headTiltZ =
      pointW * -0.14 +
      waveW * Math.sin((t - 4.75) * 5.2) * 0.26 +
      kissW * 0.14 +
      thumbW * 0.18;
    const headNodX =
      Math.sin(t * 7.5) * 0.04 + pointW * -0.08 - waveW * 0.06;
    const headYawY = pointW * 0.18 + danceW * Math.sin((t - 3.38) * 4.75) * 0.15;
    headPivot.rotation.set(headNodX, headYawY, headTiltZ);

    const earBounce = Math.sin(t * 11) * 0.09 + (squashY - 1) * 0.55;
    leftEar.rotation.z = 0.48 + earBounce;
    rightEar.rotation.z = -0.48 - earBounce;

    // -----------------------------------------------------------------------
    // Eyes & Facial Expressions:
    // Wide-open excited + occasional blink + kiss squint + cute wink!
    // -----------------------------------------------------------------------
    const blinkCycle = t % 2.9;
    const autoBlink = blinkCycle > 2.75 && blinkCycle < 2.88 ? 1 : 0;

    // Right eye performs a cute crisp wink at 7.45s - 8.25s!
    const winkAmt = smoothWindow(t, 7.4, 8.28, 0.14);
    const leftClose = autoBlink;
    const rightClose = Math.max(autoBlink, winkAmt);

    // Wide-open excitement during pop-up & pointing
    const wideOpenPop = t < 2.8 ? 1.07 : 1.0;

    leftEye.ball.scale.setScalar(wideOpenPop);
    rightEye.ball.scale.setScalar(wideOpenPop);

    leftEye.upperLid.rotation.x = THREE.MathUtils.lerp(-1.45, -0.05, leftClose);
    rightEye.upperLid.rotation.x = THREE.MathUtils.lerp(-1.45, -0.05, rightClose);

    leftEye.ball.visible = leftClose < 0.72;
    leftEye.winkArc.visible = leftClose >= 0.72;

    rightEye.ball.visible = rightClose < 0.72;
    rightEye.winkArc.visible = rightClose >= 0.72;

    // Mouth: Open-mouth happy smile vs puckered 'o' kiss mouth
    const isKissPucker = kissW > 0.35 && t < 6.45;
    openMouth.visible = !isKissPucker;
    tongue.visible = !isKissPucker;
    kissMouth.visible = isKissPucker;

    const smileScale = 1 + (clapW + waveW + thumbW) * 0.16;
    mouthGroup.scale.set(smileScale, smileScale, 1);

    // -----------------------------------------------------------------------
    // Arm Choreography (Idle -> Clap -> Point -> Dance -> Wave -> Kiss -> Thumbs Up)
    // -----------------------------------------------------------------------
    // Default friendly pose
    let lRotX = 0.15;
    let lRotY = 0.15;
    let lRotZ = 0.25 + Math.sin(t * 6) * 0.08;

    let rRotX = 0.15;
    let rRotY = -0.15;
    let rRotZ = -0.25 - Math.sin(t * 6) * 0.08;

    // 1. Clapping Hands!
    if (clapW > 0) {
      const clapOsc = Math.abs(Math.sin((t - 0.9) * 14.5));
      lRotX = THREE.MathUtils.lerp(lRotX, -1.05, clapW);
      rRotX = THREE.MathUtils.lerp(rRotX, -1.05, clapW);
      lRotY = THREE.MathUtils.lerp(lRotY, 0.72 - clapOsc * 0.48, clapW);
      rRotY = THREE.MathUtils.lerp(rRotY, -0.72 + clapOsc * 0.48, clapW);
      lRotZ = THREE.MathUtils.lerp(lRotZ, -0.35 + clapOsc * 0.28, clapW);
      rRotZ = THREE.MathUtils.lerp(rRotZ, 0.35 - clapOsc * 0.28, clapW);
    }

    // 2. Points Towards Camera / Towards the Product!
    if (pointW > 0) {
      rRotX = THREE.MathUtils.lerp(rRotX, -1.28, pointW);
      rRotY = THREE.MathUtils.lerp(rRotY, 0.32, pointW); // aims slightly toward camera-right product
      rRotZ = THREE.MathUtils.lerp(rRotZ, 0.22 + Math.sin((t - 2.12) * 12) * 0.06, pointW);
      // Left arm cute cheer pose
      lRotX = THREE.MathUtils.lerp(lRotX, -0.35, pointW);
      lRotZ = THREE.MathUtils.lerp(lRotZ, -0.65, pointW);
    }

    // 3. Quick Happy Dance Arms
    if (danceW > 0) {
      const beat = (t - 3.38) * 9.5;
      lRotX = THREE.MathUtils.lerp(lRotX, -0.55 + Math.sin(beat) * 0.45, danceW);
      rRotX = THREE.MathUtils.lerp(rRotX, -0.55 - Math.sin(beat) * 0.45, danceW);
      lRotZ = THREE.MathUtils.lerp(lRotZ, -0.65 - Math.cos(beat) * 0.25, danceW);
      rRotZ = THREE.MathUtils.lerp(rRotZ, 0.65 + Math.cos(beat) * 0.25, danceW);
    }

    // 4. Waves Both Arms Enthusiastically
    if (waveW > 0) {
      const waveSwing = Math.sin((t - 4.75) * 14);
      lRotX = THREE.MathUtils.lerp(lRotX, -0.45, waveW);
      rRotX = THREE.MathUtils.lerp(rRotX, -0.45, waveW);
      lRotZ = THREE.MathUtils.lerp(lRotZ, -1.35 + waveSwing * 0.34, waveW);
      rRotZ = THREE.MathUtils.lerp(rRotZ, 1.35 + waveSwing * 0.34, waveW);
    }

    // 5. Blows a Kiss (Hand to Mouth -> Outward Sweep!)
    if (kissW > 0) {
      const kissProgress = THREE.MathUtils.clamp((t - 5.88) / 1.15, 0, 1);
      const blowOut = THREE.MathUtils.smoothstep(kissProgress, 0.35, 0.85);
      // Right hand lifts to mouth, then pushes forward toward camera
      rRotX = THREE.MathUtils.lerp(rRotX, THREE.MathUtils.lerp(-1.45, -1.05, blowOut), kissW);
      rRotY = THREE.MathUtils.lerp(rRotY, THREE.MathUtils.lerp(-0.62, 0.1, blowOut), kissW);
      rRotZ = THREE.MathUtils.lerp(rRotZ, THREE.MathUtils.lerp(0.65, -0.25, blowOut), kissW);
      // Left arm tucked sweetly
      lRotZ = THREE.MathUtils.lerp(lRotZ, 0.35, kissW);
    }

    // 6. Thumbs Up Pose!
    if (thumbW > 0) {
      rRotX = THREE.MathUtils.lerp(rRotX, -1.02, thumbW);
      rRotY = THREE.MathUtils.lerp(rRotY, -0.18, thumbW);
      rRotZ = THREE.MathUtils.lerp(rRotZ, 0.06 + Math.sin((t - 7.08) * 9) * 0.05, thumbW);
      lRotX = THREE.MathUtils.lerp(lRotX, 0.1, thumbW);
      lRotZ = THREE.MathUtils.lerp(lRotZ, 0.45, thumbW);
    }

    leftArm.shoulder.rotation.set(lRotX, lRotY, lRotZ);
    rightArm.shoulder.rotation.set(rRotX, rRotY, rRotZ);

    // Keep hand level in world space during thumbs-up so the thumb points straight up!
    rightArm.hand.rotation.set(-rRotX * thumbW, 0, -rRotZ * thumbW * 0.6);

    // Expressive Pointing Finger & Thumbs-Up Extension
    const pScale = THREE.MathUtils.lerp(0.01, 1.0, pointW);
    rightArm.pointFinger.scale.setScalar(pScale);

    const thScale = THREE.MathUtils.lerp(0.01, 1.25, thumbW);
    rightArm.thumbDigit.scale.setScalar(thScale);

    // Floating 3D Kiss Heart Trajectory
    if (t >= 6.22 && t <= 7.45) {
      const hp = (t - 6.22) / 1.23;
      kissHeart.visible = true;
      kissHeart.position.set(
        THREE.MathUtils.lerp(0.18, 0.65, hp),
        THREE.MathUtils.lerp(1.22, 1.78, hp) + Math.sin(hp * 6) * 0.04,
        THREE.MathUtils.lerp(0.85, 2.2, hp)
      );
      const hScale = THREE.MathUtils.smoothstep(hp, 0, 0.2) * (1 - THREE.MathUtils.smoothstep(hp, 0.72, 1.0));
      kissHeart.scale.setScalar(0.5 + hScale * 0.65);
      kissHeart.rotation.set(0.1, Math.sin(hp * 4) * 0.3, Math.sin(hp * 5) * 0.18);
      heartMat.opacity = hScale * 0.95;
    } else {
      kissHeart.visible = false;
    }

    if (t >= 8.42 && !cycleFired) {
      cycleFired = true;
      onCycleComplete?.();
    }

    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    replay: () => {
      animTime = 0;
      cycleFired = false;
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      disposables.forEach((d) => d.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
