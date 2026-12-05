import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type UnlockStage =
  | 'idle'
  | 'button_activation'
  | 'robot_guide'
  | 'ring_appear'
  | 'archive_unlocked'
  | 'complete';

export interface MountedRobotWelcomeScene {
  setPointerNormalized: (nx: number, ny: number) => void;
  setHoverExplore: (hovering: boolean) => void;
  triggerArchiveUnlock: () => void;
  triggerExit: () => void;
  replay: () => void;
  dispose: () => void;
}

interface RobotSceneOptions {
  onContextLost?: () => void;
  onContextRestored?: () => void;
  onSpeechVisibleChange?: (visible: boolean) => void;
  onUnlockStageChange?: (stage: UnlockStage) => void;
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

interface FingerRig {
  base: THREE.Group;
  curl: number;
}

/**
 * Radial golden glow + soft lens bokeh ShaderMaterial for multi-depth particles.
 * Allows crisp 80/20 delicate dust vs soft golden bokeh & brighter highlights cleanly.
 */
function createGoldParticleMaterial(
  pixelRatio: number,
  isBokehLayer: boolean
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: pixelRatio },
      uTime: { value: 0 },
      uGlobalFade: { value: 1.0 },
      uIsBokeh: { value: isBokehLayer ? 1.0 : 0.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aPhase;
      attribute vec3 aColor;

      uniform float uPixelRatio;
      uniform float uTime;

      varying float vAlpha;
      varying float vPhase;
      varying vec3 vColor;

      void main() {
        vAlpha = aAlpha;
        vPhase = aPhase;
        vColor = aColor;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = max(1.2, -mvPosition.z);
        gl_PointSize = aSize * uPixelRatio * (5.2 / dist);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying float vAlpha;
      varying float vPhase;
      varying vec3 vColor;

      uniform float uTime;
      uniform float uGlobalFade;
      uniform float uIsBokeh;

      void main() {
        vec2 cxy = 2.0 * gl_PointCoord - 1.0;
        float r = length(cxy);
        if (r > 1.0) discard;

        // Soft organic twinkle
        float twinkle = 0.72 + 0.28 * sin(uTime * 1.45 + vPhase);

        float shape;
        if (uIsBokeh > 0.5) {
          // Soft luxury photographic bokeh circle with faint golden rim
          float inner = smoothstep(1.0, 0.25, r);
          float softRim = exp(-pow((r - 0.62) * 3.8, 2.0)) * 0.35;
          shape = pow(inner, 1.55) * 0.68 + softRim;
        } else {
          // Crisp warm-gold pinpoint spark + soft halo
          float core = exp(-r * r * 7.5);
          float halo = exp(-r * r * 2.2) * 0.42;
          shape = core + halo;
        }

        float alpha = vAlpha * shape * twinkle * uGlobalFade;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
  });
}

function createGoldenFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
    grad.addColorStop(0, 'rgba(255, 226, 150, 0.55)');
    grad.addColorStop(0.35, 'rgba(218, 165, 62, 0.24)');
    grad.addColorStop(0.7, 'rgba(130, 88, 22, 0.08)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function mountRobotWelcomeScene(
  container: HTMLElement,
  options: RobotSceneOptions = {}
): MountedRobotWelcomeScene {
  const isSoftwareGl = detectSoftwareWebGL();
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  // Deep rich obsidian black universe backdrop
  renderer.setClearColor('#030201', 1);
  container.appendChild(renderer.domElement);

  const disposables: Array<{ dispose: () => void }> = [];
  const scene = new THREE.Scene();

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  roomEnv.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);

  const robotAnchor = { x: 0.88, y: -0.66 };
  const portalCenter = new THREE.Vector3(0, 0.14, 0.18);
  let isMobileViewport = false;
  const updateResponsiveFraming = (w: number, h: number) => {
    const aspect = w / Math.max(h, 1);
    camera.aspect = aspect;
    isMobileViewport = aspect < 0.85;
    if (isMobileViewport) {
      camera.position.set(0, 0.44, 6.45);
      robotAnchor.x = 0.0;
      robotAnchor.y = -0.56;
      portalCenter.set(0, 0.84, 0.18);
    } else {
      camera.position.set(0, 0.36, 5.25);
      robotAnchor.x = aspect > 1.35 ? 0.96 : 0.78;
      robotAnchor.y = -0.66;
      portalCenter.set(0, 0.15, 0.18);
    }
    camera.lookAt(0, 0.14, 0);
    camera.updateProjectionMatrix();
  };
  updateResponsiveFraming(width, height);

  // =========================================================================
  // LIGHTING: Preserves Pure Pearl-White Robot + Warm Golden Floor Aura
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight('#FFFBF2', '#1A1105', 1.15);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#FFFFFF', 2.45);
  keyLight.position.set(2.4, 4.4, 4.8);
  scene.add(keyLight);

  const goldRimLeft = new THREE.DirectionalLight('#F3CA7A', 1.05);
  goldRimLeft.position.set(-4.0, 2.0, -2.6);
  scene.add(goldRimLeft);

  const amberRimRight = new THREE.DirectionalLight('#C88E2B', 0.75);
  amberRimRight.position.set(3.8, -1.2, -2.4);
  scene.add(amberRimRight);

  // Warm champagne-gold floor pool glow beneath the robot's boots
  const floorGlowTex = createGoldenFloorTexture();
  const floorGlowGeom = new THREE.CircleGeometry(1.35, 36);
  const floorGlowMat = new THREE.MeshBasicMaterial({
    map: floorGlowTex,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const floorGlow = new THREE.Mesh(floorGlowGeom, floorGlowMat);
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.set(robotAnchor.x, robotAnchor.y - 0.54, 0.12);
  scene.add(floorGlow);

  const robotFootLight = new THREE.PointLight('#F5C86A', 2.8, 3.6, 1.8);
  robotFootLight.position.set(robotAnchor.x, robotAnchor.y - 0.32, 0.3);
  scene.add(robotFootLight);

  disposables.push(floorGlowTex, floorGlowGeom, floorGlowMat);

  // =========================================================================
  // BLACK & GOLD 80/20 PARTICLE UNIVERSE
  // - 80% tiny delicate golden dust (deep layers + slow float)
  // - 20% brighter larger golden sparks & soft golden bokeh circles
  // - 2 flowing diagonal streams of golden sparkles + subtle golden light trails
  // - Mouse repulsion + ripple + return to path
  // =========================================================================
  const goldDustMat = createGoldParticleMaterial(pixelRatio, false);
  const goldBokehMat = createGoldParticleMaterial(pixelRatio, true);
  disposables.push(goldDustMat, goldBokehMat);

  // Subtle golden light trail ribbons behind diagonal streams (pure amber gold)
  const createLightTrailShader = () =>
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFade: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        uniform float uFade;
        void main() {
          float cross = exp(-pow((vUv.y - 0.5) * 4.2, 2.0));
          float ends = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
          float shimmer = 0.72 + 0.28 * sin(vUv.x * 8.0 - uTime * 0.85);
          vec3 col = mix(vec3(0.75, 0.51, 0.14), vec3(0.98, 0.84, 0.52), cross);
          gl_FragColor = vec4(col, cross * ends * shimmer * 0.085 * uFade);
        }
      `,
    });

  const trailMat = createLightTrailShader();
  disposables.push(trailMat);

  // Stream 1 ribbon curve (upper-left -> lower-right diagonal flow)
  const streamCurve1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-6.2, 2.35, -3.2),
    new THREE.Vector3(-2.1, 1.05, -2.4),
    new THREE.Vector3(1.6, -0.35, -1.8),
    new THREE.Vector3(5.8, -1.85, -2.6),
  ]);
  const trailGeom1 = new THREE.TubeGeometry(streamCurve1, 48, 0.34, 4, false);
  const trailMesh1 = new THREE.Mesh(trailGeom1, trailMat);
  trailMesh1.scale.y = 0.28;
  scene.add(trailMesh1);
  disposables.push(trailGeom1);

  // Stream 2 ribbon curve (lower-left -> upper-right secondary sweeping ribbon)
  const streamCurve2 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-5.8, -1.75, -3.6),
    new THREE.Vector3(-1.4, -0.55, -2.8),
    new THREE.Vector3(2.2, 0.95, -2.2),
    new THREE.Vector3(6.2, 2.25, -3.0),
  ]);
  const trailGeom2 = new THREE.TubeGeometry(streamCurve2, 48, 0.28, 4, false);
  const trailMesh2 = new THREE.Mesh(trailGeom2, trailMat);
  trailMesh2.scale.y = 0.24;
  scene.add(trailMesh2);
  disposables.push(trailGeom2);

  // --- LAYER A: 80% TINY DELICATE GOLDEN PARTICLES & DIAGONAL STREAM DUST ---
  const dustCount = isSoftwareGl ? 160 : 320;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustBasePos = new Float32Array(dustCount * 3);
  const dustOffset = new Float32Array(dustCount * 3);
  const dustSizes = new Float32Array(dustCount);
  const dustAlphas = new Float32Array(dustCount);
  const dustBaseAlphas = new Float32Array(dustCount);
  const dustPhases = new Float32Array(dustCount);
  const dustColors = new Float32Array(dustCount * 3);
  // 0 = ambient depth dust, 1 = diagonal stream 1, 2 = diagonal stream 2
  const dustMode = new Uint8Array(dustCount);
  const dustStreamT = new Float32Array(dustCount);
  const dustStreamOffset = new Float32Array(dustCount * 2);
  const dustSpeed = new Float32Array(dustCount);

  const goldPalettes = [
    new THREE.Color('#FFF2C6'), // warm candlelight peak
    new THREE.Color('#F2CA74'), // champagne gold
    new THREE.Color('#D49B38'), // rich honey amber
    new THREE.Color('#9E6D1F'), // deep antique bronze gold
  ];

  const _tmpVec = new THREE.Vector3();

  for (let i = 0; i < dustCount; i++) {
    const mode = i < dustCount * 0.42 ? 0 : i < dustCount * 0.74 ? 1 : 2;
    dustMode[i] = mode;
    dustSpeed[i] = 0.018 + Math.random() * 0.032;
    dustPhases[i] = Math.random() * Math.PI * 2;
    dustSizes[i] = 2.4 + Math.random() * 4.2; // delicate micro sparks
    const baseAlpha = 0.16 + Math.random() * 0.36;
    dustAlphas[i] = baseAlpha;
    dustBaseAlphas[i] = baseAlpha;

    const c = goldPalettes[i % 3 === 0 ? 1 : i % 2 === 0 ? 2 : 3];
    dustColors[i * 3] = c.r;
    dustColors[i * 3 + 1] = c.g;
    dustColors[i * 3 + 2] = c.b;

    if (mode === 0) {
      const bx = (Math.random() - 0.5) * 10.2;
      const by = (Math.random() - 0.5) * 6.0;
      const bz = -3.6 + Math.random() * 4.4;
      dustBasePos[i * 3] = bx;
      dustBasePos[i * 3 + 1] = by;
      dustBasePos[i * 3 + 2] = bz;
      dustPositions[i * 3] = bx;
      dustPositions[i * 3 + 1] = by;
      dustPositions[i * 3 + 2] = bz;
    } else {
      const t = Math.random();
      dustStreamT[i] = t;
      dustStreamOffset[i * 2] = (Math.random() - 0.5) * 0.72;
      dustStreamOffset[i * 2 + 1] = (Math.random() - 0.5) * 0.55;
      const curve = mode === 1 ? streamCurve1 : streamCurve2;
      curve.getPointAt(t, _tmpVec);
      dustBasePos[i * 3] = _tmpVec.x + dustStreamOffset[i * 2];
      dustBasePos[i * 3 + 1] = _tmpVec.y + dustStreamOffset[i * 2 + 1];
      dustBasePos[i * 3 + 2] = _tmpVec.z;
      dustPositions[i * 3] = dustBasePos[i * 3];
      dustPositions[i * 3 + 1] = dustBasePos[i * 3 + 1];
      dustPositions[i * 3 + 2] = dustBasePos[i * 3 + 2];
    }
  }

  const dustGeom = new THREE.BufferGeometry();
  dustGeom.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeom.setAttribute('aSize', new THREE.BufferAttribute(dustSizes, 1));
  dustGeom.setAttribute('aAlpha', new THREE.BufferAttribute(dustAlphas, 1));
  dustGeom.setAttribute('aPhase', new THREE.BufferAttribute(dustPhases, 1));
  dustGeom.setAttribute('aColor', new THREE.BufferAttribute(dustColors, 3));
  const dustPoints = new THREE.Points(dustGeom, goldDustMat);
  scene.add(dustPoints);
  disposables.push(dustGeom);

  // --- LAYER B: 20% BRIGHTER SPARKS + SOFT GOLDEN BOKEH CIRCLES ---
  const highlightCount = isSoftwareGl ? 40 : 80; // Strictly 20% of total!
  const bokehPos = new Float32Array(highlightCount * 3);
  const bokehBasePos = new Float32Array(highlightCount * 3);
  const bokehOffset = new Float32Array(highlightCount * 3);
  const bokehSizes = new Float32Array(highlightCount);
  const bokehAlphas = new Float32Array(highlightCount);
  const bokehBaseAlphas = new Float32Array(highlightCount);
  const bokehPhases = new Float32Array(highlightCount);
  const bokehColors = new Float32Array(highlightCount * 3);
  const bokehStreamMode = new Uint8Array(highlightCount);
  const bokehStreamT = new Float32Array(highlightCount);
  const bokehStreamOff = new Float32Array(highlightCount * 2);
  const bokehSpeed = new Float32Array(highlightCount);

  for (let i = 0; i < highlightCount; i++) {
    const isSoftBokeh = i < highlightCount * 0.45;
    bokehStreamMode[i] = isSoftBokeh ? 0 : i % 2 === 0 ? 1 : 2;
    bokehSpeed[i] = 0.012 + Math.random() * 0.022;
    bokehPhases[i] = Math.random() * Math.PI * 2;
    // Soft bokeh orbs vs brighter slightly larger pinpoint highlights
    bokehSizes[i] = isSoftBokeh ? 14.0 + Math.random() * 18.0 : 6.2 + Math.random() * 5.2;
    const baseA = isSoftBokeh ? 0.14 + Math.random() * 0.2 : 0.45 + Math.random() * 0.35;
    bokehAlphas[i] = baseA;
    bokehBaseAlphas[i] = baseA;

    const c = goldPalettes[isSoftBokeh ? 2 : i % 2 === 0 ? 0 : 1];
    bokehColors[i * 3] = c.r;
    bokehColors[i * 3 + 1] = c.g;
    bokehColors[i * 3 + 2] = c.b;

    if (bokehStreamMode[i] === 0) {
      const bx = (Math.random() - 0.5) * 9.5;
      const by = (Math.random() - 0.5) * 5.4;
      const bz = -3.4 + Math.random() * 3.8;
      bokehBasePos[i * 3] = bx;
      bokehBasePos[i * 3 + 1] = by;
      bokehBasePos[i * 3 + 2] = bz;
      bokehPos[i * 3] = bx;
      bokehPos[i * 3 + 1] = by;
      bokehPos[i * 3 + 2] = bz;
    } else {
      const t = Math.random();
      bokehStreamT[i] = t;
      bokehStreamOff[i * 2] = (Math.random() - 0.5) * 0.48;
      bokehStreamOff[i * 2 + 1] = (Math.random() - 0.5) * 0.38;
      const curve = bokehStreamMode[i] === 1 ? streamCurve1 : streamCurve2;
      curve.getPointAt(t, _tmpVec);
      bokehBasePos[i * 3] = _tmpVec.x + bokehStreamOff[i * 2];
      bokehBasePos[i * 3 + 1] = _tmpVec.y + bokehStreamOff[i * 2 + 1];
      bokehBasePos[i * 3 + 2] = _tmpVec.z + 0.15;
      bokehPos[i * 3] = bokehBasePos[i * 3];
      bokehPos[i * 3 + 1] = bokehBasePos[i * 3 + 1];
      bokehPos[i * 3 + 2] = bokehBasePos[i * 3 + 2];
    }
  }

  const bokehGeom = new THREE.BufferGeometry();
  bokehGeom.setAttribute('position', new THREE.BufferAttribute(bokehPos, 3));
  bokehGeom.setAttribute('aSize', new THREE.BufferAttribute(bokehSizes, 1));
  bokehGeom.setAttribute('aAlpha', new THREE.BufferAttribute(bokehAlphas, 1));
  bokehGeom.setAttribute('aPhase', new THREE.BufferAttribute(bokehPhases, 1));
  bokehGeom.setAttribute('aColor', new THREE.BufferAttribute(bokehColors, 3));
  const bokehPoints = new THREE.Points(bokehGeom, goldBokehMat);
  scene.add(bokehPoints);
  disposables.push(bokehGeom);

  // --- LAYER C: ROBOT INTERACTIVE GOLDEN SPARKS (Orbiting + Hand Wave + Jump Bursts) ---
  const interactiveCount = 54;
  // 0..23 = gentle orbiting robot sparks, 24..37 = hand wave sparks, 38..53 = jump burst sparks
  const iPos = new Float32Array(interactiveCount * 3);
  const iVel = new Float32Array(interactiveCount * 3);
  const iLife = new Float32Array(interactiveCount);
  const iSizes = new Float32Array(interactiveCount);
  const iAlphas = new Float32Array(interactiveCount);
  const iPhases = new Float32Array(interactiveCount);
  const iColors = new Float32Array(interactiveCount * 3);

  for (let i = 0; i < interactiveCount; i++) {
    iPhases[i] = Math.random() * Math.PI * 2;
    iSizes[i] = i < 24 ? 3.2 + Math.random() * 2.5 : 4.2 + Math.random() * 3.0;
    iAlphas[i] = i < 24 ? 0.55 : 0;
    iLife[i] = i < 24 ? 1.0 : 0.0;
    const c = i % 3 === 0 ? goldPalettes[0] : goldPalettes[1];
    iColors[i * 3] = c.r;
    iColors[i * 3 + 1] = c.g;
    iColors[i * 3 + 2] = c.b;
  }

  const interactiveGeom = new THREE.BufferGeometry();
  interactiveGeom.setAttribute('position', new THREE.BufferAttribute(iPos, 3));
  interactiveGeom.setAttribute('aSize', new THREE.BufferAttribute(iSizes, 1));
  interactiveGeom.setAttribute('aAlpha', new THREE.BufferAttribute(iAlphas, 1));
  interactiveGeom.setAttribute('aPhase', new THREE.BufferAttribute(iPhases, 1));
  interactiveGeom.setAttribute('aColor', new THREE.BufferAttribute(iColors, 3));
  const interactivePoints = new THREE.Points(interactiveGeom, goldDustMat);
  scene.add(interactivePoints);
  disposables.push(interactiveGeom);

  // Subtle golden ripple ring reacting gently to cursor velocity
  const cursorRippleGeom = new THREE.RingGeometry(0.18, 0.24, 36);
  const cursorRippleMat = new THREE.MeshBasicMaterial({
    color: '#F2CA74',
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cursorRipple = new THREE.Mesh(cursorRippleGeom, cursorRippleMat);
  cursorRipple.position.set(0, 0, -0.5);
  scene.add(cursorRipple);
  disposables.push(cursorRippleGeom, cursorRippleMat);

  // =========================================================================
  // THE GOLDEN ARCHIVE UNLOCK – 3D GOLDEN PORTAL RING ASSEMBLY
  // Multi-part architectural golden doorway + rotating golden particles
  // =========================================================================
  const portalGroup = new THREE.Group();
  portalGroup.position.copy(portalCenter);
  portalGroup.visible = false;
  scene.add(portalGroup);

  // 1. Ignition pinpoint core light where the robot points
  const ignitionMat = new THREE.ShaderMaterial({
    uniforms: {
      uIntensity: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uIntensity;
      uniform float uTime;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float core = exp(-r * r * 14.0);
        float flare = exp(-abs(p.y) * 18.0) * exp(-abs(p.x) * 3.5) * 0.65;
        float halo = exp(-r * r * 3.2) * 0.45;
        float pulse = 0.9 + 0.1 * sin(uTime * 5.0);
        vec3 col = mix(vec3(0.88, 0.63, 0.18), vec3(1.0, 0.96, 0.84), core);
        gl_FragColor = vec4(col, (core + flare + halo) * uIntensity * pulse);
      }
    `,
  });
  const ignitionGeom = new THREE.PlaneGeometry(0.95, 0.95);
  const ignitionMesh = new THREE.Mesh(ignitionGeom, ignitionMat);
  portalGroup.add(ignitionMesh);
  disposables.push(ignitionMat, ignitionGeom);

  // 2. Sculpted outer brushed champagne-gold torus frame
  const portalTorusMat = new THREE.MeshPhysicalMaterial({
    color: '#F5CE78',
    emissive: '#D49B38',
    emissiveIntensity: 0.55,
    metalness: 0.92,
    roughness: 0.14,
    clearcoat: 0.85,
    transparent: true,
    opacity: 0.0,
  });
  const portalTorusGeom = new THREE.TorusGeometry(0.98, 0.022, 20, 96);
  const portalTorusMesh = new THREE.Mesh(portalTorusGeom, portalTorusMat);
  portalGroup.add(portalTorusMesh);
  disposables.push(portalTorusMat, portalTorusGeom);

  // 3. Incandescent golden filament inner ring with flowing light shader
  const portalEnergyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uOpacity: { value: 0.0 },
      uBrightness: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uBrightness;
      void main() {
        float wave1 = 0.65 + 0.35 * sin(vUv.x * 18.8495 - uTime * 2.8);
        float wave2 = 0.5 + 0.5 * sin(vUv.x * 37.699 + uTime * 1.9);
        float arc = pow(wave1 * 0.7 + wave2 * 0.3, 1.4);
        vec3 gold = mix(vec3(0.84, 0.56, 0.15), vec3(1.0, 0.95, 0.78), arc);
        gl_FragColor = vec4(gold * uBrightness, arc * uOpacity);
      }
    `,
  });
  const portalEnergyGeom = new THREE.TorusGeometry(0.955, 0.015, 16, 96);
  const portalEnergyMesh = new THREE.Mesh(portalEnergyGeom, portalEnergyMat);
  portalGroup.add(portalEnergyMesh);
  disposables.push(portalEnergyMat, portalEnergyGeom);

  // 4. Soft golden halo aura around the ring perimeter
  const portalHaloMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uOpacity: { value: 0.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uOpacity;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ringBand = exp(-pow((r - 0.74) * 7.5, 2.0));
        float innerMist = smoothstep(0.76, 0.0, r) * 0.16;
        float angle = atan(p.y, p.x);
        float shimmer = 0.85 + 0.15 * sin(angle * 4.0 - uTime * 2.4);
        vec3 col = mix(vec3(0.80, 0.52, 0.14), vec3(1.0, 0.92, 0.72), ringBand);
        gl_FragColor = vec4(col, (ringBand * 0.72 + innerMist) * shimmer * uOpacity);
      }
    `,
  });
  const portalHaloGeom = new THREE.PlaneGeometry(2.65, 2.65);
  const portalHaloMesh = new THREE.Mesh(portalHaloGeom, portalHaloMat);
  portalHaloMesh.position.z = -0.02;
  portalGroup.add(portalHaloMesh);
  disposables.push(portalHaloMat, portalHaloGeom);

  // 5. Rotating golden sparks around the portal ring (80% tiny delicate, 20% brighter)
  const ringSparkCount = isSoftwareGl ? 32 : 48;
  const ringSparkPos = new Float32Array(ringSparkCount * 3);
  const ringSparkSizes = new Float32Array(ringSparkCount);
  const ringSparkAlphas = new Float32Array(ringSparkCount);
  const ringSparkBaseAlphas = new Float32Array(ringSparkCount);
  const ringSparkPhases = new Float32Array(ringSparkCount);
  const ringSparkColors = new Float32Array(ringSparkCount * 3);
  const ringSparkAngles = new Float32Array(ringSparkCount);
  const ringSparkRadii = new Float32Array(ringSparkCount);
  const ringSparkSpeeds = new Float32Array(ringSparkCount);

  for (let i = 0; i < ringSparkCount; i++) {
    const isBright = i % 5 === 0;
    ringSparkAngles[i] = (i / ringSparkCount) * Math.PI * 2;
    ringSparkRadii[i] = 0.93 + (Math.random() - 0.5) * 0.14;
    ringSparkSpeeds[i] = 0.75 + Math.random() * 0.55;
    ringSparkPhases[i] = Math.random() * Math.PI * 2;
    ringSparkSizes[i] = isBright ? 6.2 + Math.random() * 3.8 : 2.6 + Math.random() * 2.2;
    const baseA = isBright ? 0.78 : 0.45;
    ringSparkBaseAlphas[i] = baseA;
    ringSparkAlphas[i] = 0;
    const c = isBright ? goldPalettes[0] : goldPalettes[1];
    ringSparkColors[i * 3] = c.r;
    ringSparkColors[i * 3 + 1] = c.g;
    ringSparkColors[i * 3 + 2] = c.b;
  }

  const ringSparkGeom = new THREE.BufferGeometry();
  ringSparkGeom.setAttribute('position', new THREE.BufferAttribute(ringSparkPos, 3));
  ringSparkGeom.setAttribute('aSize', new THREE.BufferAttribute(ringSparkSizes, 1));
  ringSparkGeom.setAttribute('aAlpha', new THREE.BufferAttribute(ringSparkAlphas, 1));
  ringSparkGeom.setAttribute('aPhase', new THREE.BufferAttribute(ringSparkPhases, 1));
  ringSparkGeom.setAttribute('aColor', new THREE.BufferAttribute(ringSparkColors, 3));
  const ringSparkMat = createGoldParticleMaterial(pixelRatio, false);
  const ringSparkPoints = new THREE.Points(ringSparkGeom, ringSparkMat);
  portalGroup.add(ringSparkPoints);
  disposables.push(ringSparkGeom, ringSparkMat);

  // 6. Warm golden light cast from the portal onto the pearl-white robot
  const portalLight = new THREE.PointLight('#F5C86A', 0, 6.0, 1.6);
  portalLight.position.copy(portalCenter);
  scene.add(portalLight);

  // =========================================================================
  // PRESERVED PEARL-WHITE & CYAN 3D ROBOT (Unchanged Character Appearance)
  // =========================================================================
  const pearlWhiteMat = new THREE.MeshPhysicalMaterial({
    color: '#F8F5F0',
    roughness: 0.16,
    metalness: 0.05,
    clearcoat: 0.94,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.25,
  });

  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: '#cfd8e6',
    roughness: 0.16,
    metalness: 0.88,
    clearcoat: 0.55,
    envMapIntensity: 1.4,
  });

  const darkJointMat = new THREE.MeshStandardMaterial({
    color: '#1b2638',
    roughness: 0.42,
    metalness: 0.45,
  });

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#67e8f9',
    emissive: '#06b6d4',
    emissiveIntensity: 1.85,
    roughness: 0.14,
  });

  const eyeSocketMat = new THREE.MeshPhysicalMaterial({
    color: '#060d1f',
    roughness: 0.05,
    metalness: 0.12,
    clearcoat: 1.0,
  });

  const irisMat = new THREE.MeshStandardMaterial({
    color: '#1d4ed8',
    emissive: '#0ea5e9',
    emissiveIntensity: 1.05,
    roughness: 0.14,
  });

  const pupilGlowMat = new THREE.MeshBasicMaterial({ color: '#7dd3fc' });
  const catchMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const smileMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.28 });

  disposables.push(
    pearlWhiteMat,
    chromeMat,
    darkJointMat,
    cyanGlowMat,
    eyeSocketMat,
    irisMat,
    pupilGlowMat,
    catchMat,
    smileMat
  );

  const robotRoot = new THREE.Group();
  robotRoot.position.set(robotAnchor.x, robotAnchor.y, -1.9);
  scene.add(robotRoot);

  const robotBodyRig = new THREE.Group();
  robotRoot.add(robotBodyRig);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.34, 0);
  robotBodyRig.add(torsoPivot);

  const torsoPts = [
    new THREE.Vector2(0.0, -0.26),
    new THREE.Vector2(0.18, -0.24),
    new THREE.Vector2(0.28, -0.1),
    new THREE.Vector2(0.31, 0.1),
    new THREE.Vector2(0.27, 0.24),
    new THREE.Vector2(0.17, 0.3),
    new THREE.Vector2(0.0, 0.3),
  ];
  const torsoGeom = new THREE.LatheGeometry(torsoPts, 28);
  const torsoMesh = new THREE.Mesh(torsoGeom, pearlWhiteMat);
  torsoMesh.scale.set(1.06, 1.0, 0.88);
  torsoPivot.add(torsoMesh);

  const waistTrimGeom = new THREE.TorusGeometry(0.265, 0.024, 10, 28);
  const waistTrim = new THREE.Mesh(waistTrimGeom, darkJointMat);
  waistTrim.rotation.x = Math.PI / 2;
  waistTrim.position.y = -0.09;
  waistTrim.scale.set(1.04, 0.88, 1);
  torsoPivot.add(waistTrim);

  const chestBtnGeom = new THREE.SphereGeometry(0.036, 16, 14);
  const chestBtn = new THREE.Mesh(chestBtnGeom, cyanGlowMat);
  chestBtn.scale.set(1, 1, 0.45);
  chestBtn.position.set(0, 0.12, 0.258);
  torsoPivot.add(chestBtn);

  const neckCollarGeom = new THREE.TorusGeometry(0.2, 0.042, 12, 32);
  const neckCollar = new THREE.Mesh(neckCollarGeom, cyanGlowMat);
  neckCollar.rotation.x = Math.PI / 2;
  neckCollar.position.y = 0.29;
  torsoPivot.add(neckCollar);

  const neckGlowLight = new THREE.PointLight('#22d3ee', 2.2, 2.2, 2);
  neckGlowLight.position.set(0, 0.32, 0.24);
  torsoPivot.add(neckGlowLight);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.28, 0);
  torsoPivot.add(neckPivot);

  const neckStemGeom = new THREE.CylinderGeometry(0.11, 0.125, 0.11, 18);
  const neckStem = new THREE.Mesh(neckStemGeom, darkJointMat);
  neckStem.position.y = 0.03;
  neckPivot.add(neckStem);

  disposables.push(torsoGeom, waistTrimGeom, chestBtnGeom, neckCollarGeom, neckStemGeom);

  const legUpperGeom = new THREE.CapsuleGeometry(0.105, 0.14, 8, 16);
  const kneeRingGeom = new THREE.CylinderGeometry(0.068, 0.068, 0.032, 18);
  const bootGeom = new THREE.SphereGeometry(0.135, 18, 14);
  const bootSoleGeom = new THREE.CylinderGeometry(0.145, 0.155, 0.045, 18);
  disposables.push(legUpperGeom, kneeRingGeom, bootGeom, bootSoleGeom);

  function buildRobotLeg(side: 'left' | 'right') {
    const dir = side === 'left' ? -1 : 1;
    const hip = new THREE.Group();
    hip.position.set(dir * 0.17, -0.18, 0);

    const leg = new THREE.Mesh(legUpperGeom, pearlWhiteMat);
    leg.position.y = -0.14;
    hip.add(leg);

    const kneeLight = new THREE.Mesh(kneeRingGeom, cyanGlowMat);
    kneeLight.rotation.z = Math.PI / 2;
    kneeLight.position.set(dir * 0.098, -0.06, 0.01);
    hip.add(kneeLight);

    const cuff = new THREE.Mesh(kneeRingGeom, chromeMat);
    cuff.scale.set(1.55, 1.4, 1.55);
    cuff.position.set(0, -0.25, 0);
    hip.add(cuff);

    const boot = new THREE.Mesh(bootGeom, pearlWhiteMat);
    boot.scale.set(0.95, 0.72, 1.28);
    boot.position.set(0, -0.32, 0.04);
    hip.add(boot);

    const sole = new THREE.Mesh(bootSoleGeom, darkJointMat);
    sole.scale.set(0.92, 1.0, 1.24);
    sole.position.set(0, -0.37, 0.04);
    hip.add(sole);

    torsoPivot.add(hip);
    return hip;
  }

  const leftLeg = buildRobotLeg('left');
  const rightLeg = buildRobotLeg('right');

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.06, 0);
  neckPivot.add(headPivot);

  const headShellGeom = new THREE.SphereGeometry(0.5, 36, 28);
  const headShell = new THREE.Mesh(headShellGeom, pearlWhiteMat);
  headShell.position.set(0, 0.4, 0);
  headShell.scale.set(1.12, 0.9, 0.96);
  headPivot.add(headShell);

  const archGeom = new THREE.TorusGeometry(0.515, 0.048, 14, 36, Math.PI);
  const arch = new THREE.Mesh(archGeom, chromeMat);
  arch.position.set(0, 0.39, -0.01);
  arch.scale.set(1.1, 0.92, 1.0);
  headPivot.add(arch);

  const crestGeom = new THREE.TorusGeometry(0.505, 0.022, 10, 28, Math.PI * 0.42);
  const crest = new THREE.Mesh(crestGeom, cyanGlowMat);
  crest.position.set(0, 0.41, 0.02);
  crest.rotation.z = Math.PI * 0.29;
  headPivot.add(crest);

  const earCupGeom = new THREE.CylinderGeometry(0.145, 0.145, 0.1, 24);
  const earRingGeom = new THREE.TorusGeometry(0.115, 0.018, 10, 24);
  [-1, 1].forEach((dir) => {
    const ear = new THREE.Mesh(earCupGeom, chromeMat);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(dir * 0.56, 0.38, -0.02);
    headPivot.add(ear);

    const earGlow = new THREE.Mesh(earRingGeom, cyanGlowMat);
    earGlow.rotation.y = Math.PI / 2;
    earGlow.position.set(dir * 0.612, 0.38, -0.02);
    headPivot.add(earGlow);
  });

  const eyeRingGeom = new THREE.TorusGeometry(0.14, 0.018, 12, 28);
  const eyeSocketGeom = new THREE.SphereGeometry(0.132, 24, 20);
  const irisGeom = new THREE.SphereGeometry(0.105, 22, 18);
  const pupilGeom = new THREE.SphereGeometry(0.045, 16, 14);
  const catchGeom = new THREE.SphereGeometry(0.024, 12, 10);
  const lidGeom = new THREE.SphereGeometry(
    0.138,
    20,
    14,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.55
  );
  const browDashGeom = new THREE.CapsuleGeometry(0.01, 0.038, 4, 8);
  disposables.push(
    headShellGeom,
    archGeom,
    crestGeom,
    earCupGeom,
    earRingGeom,
    eyeRingGeom,
    eyeSocketGeom,
    irisGeom,
    pupilGeom,
    catchGeom,
    lidGeom,
    browDashGeom
  );

  interface RobotEyeRig {
    pivot: THREE.Group;
    pupilGroup: THREE.Group;
    upperLid: THREE.Mesh;
    brow: THREE.Mesh;
  }

  function buildRobotEye(xPos: number): RobotEyeRig {
    const pivot = new THREE.Group();
    pivot.position.set(xPos, 0.4, 0.405);
    pivot.rotation.y = xPos > 0 ? 0.2 : -0.2;

    const cyanRing = new THREE.Mesh(eyeRingGeom, cyanGlowMat);
    cyanRing.position.z = 0.035;
    pivot.add(cyanRing);

    const socket = new THREE.Mesh(eyeSocketGeom, eyeSocketMat);
    socket.scale.set(1, 1, 0.48);
    pivot.add(socket);

    const pupilGroup = new THREE.Group();
    const iris = new THREE.Mesh(irisGeom, irisMat);
    iris.position.z = 0.024;
    iris.scale.set(1, 1, 0.45);
    pupilGroup.add(iris);

    const pupilCenter = new THREE.Mesh(pupilGeom, pupilGlowMat);
    pupilCenter.position.z = 0.056;
    pupilCenter.scale.set(1, 1, 0.4);
    pupilGroup.add(pupilCenter);

    const highlight1 = new THREE.Mesh(catchGeom, catchMat);
    highlight1.position.set(0.038, 0.045, 0.072);
    pupilGroup.add(highlight1);

    const highlight2 = new THREE.Mesh(catchGeom, catchMat);
    highlight2.scale.setScalar(0.55);
    highlight2.position.set(-0.04, -0.035, 0.068);
    pupilGroup.add(highlight2);

    pivot.add(pupilGroup);

    const upperLid = new THREE.Mesh(lidGeom, pearlWhiteMat);
    upperLid.scale.set(1.04, 1.04, 0.56);
    upperLid.rotation.x = -1.42;
    pivot.add(upperLid);

    const brow = new THREE.Mesh(browDashGeom, darkJointMat);
    brow.rotation.z = xPos > 0 ? Math.PI / 2 - 0.18 : Math.PI / 2 + 0.18;
    brow.position.set(0, 0.185, 0.025);
    pivot.add(brow);

    headPivot.add(pivot);
    return { pivot, pupilGroup, upperLid, brow };
  }

  const leftEye = buildRobotEye(-0.195);
  const rightEye = buildRobotEye(0.195);

  const smileGeom = new THREE.TorusGeometry(0.088, 0.013, 10, 22, Math.PI * 0.72);
  const smileMesh = new THREE.Mesh(smileGeom, smileMat);
  smileMesh.position.set(0, 0.255, 0.455);
  smileMesh.rotation.z = Math.PI * 1.14;
  headPivot.add(smileMesh);

  const surpriseMouthGeom = new THREE.TorusGeometry(0.034, 0.012, 10, 20);
  const surpriseMouth = new THREE.Mesh(surpriseMouthGeom, smileMat);
  surpriseMouth.position.set(0, 0.215, 0.468);
  surpriseMouth.scale.setScalar(0.01);
  headPivot.add(surpriseMouth);
  disposables.push(smileGeom, surpriseMouthGeom);

  const shoulderCapGeom = new THREE.SphereGeometry(0.105, 16, 14);
  const upperArmGeom = new THREE.CapsuleGeometry(0.068, 0.13, 6, 14);
  const foreArmGeom = new THREE.CapsuleGeometry(0.062, 0.13, 6, 14);
  const palmGeom = new THREE.BoxGeometry(0.115, 0.115, 0.055);
  const palmGlowGeom = new THREE.CircleGeometry(0.032, 16);
  const fingerGeom = new THREE.CapsuleGeometry(0.015, 0.062, 5, 10);
  disposables.push(
    shoulderCapGeom,
    upperArmGeom,
    foreArmGeom,
    palmGeom,
    palmGlowGeom,
    fingerGeom
  );

  interface RobotArmRig {
    shoulder: THREE.Group;
    elbow: THREE.Group;
    wrist: THREE.Group;
    fingers: FingerRig[];
  }

  function buildRobotArm(side: 'left' | 'right'): RobotArmRig {
    const dir = side === 'left' ? -1 : 1;
    const shoulder = new THREE.Group();
    shoulder.position.set(dir * 0.34, 0.22, 0);

    const pauldron = new THREE.Mesh(shoulderCapGeom, pearlWhiteMat);
    pauldron.scale.set(1.05, 0.9, 1.0);
    shoulder.add(pauldron);

    const upper = new THREE.Mesh(upperArmGeom, pearlWhiteMat);
    upper.position.y = -0.11;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.21;

    const elbowCollar = new THREE.Mesh(shoulderCapGeom, darkJointMat);
    elbowCollar.scale.setScalar(0.58);
    elbow.add(elbowCollar);

    const fore = new THREE.Mesh(foreArmGeom, pearlWhiteMat);
    fore.position.y = -0.11;
    elbow.add(fore);

    const wrist = new THREE.Group();
    wrist.position.y = -0.23;

    const palm = new THREE.Mesh(palmGeom, chromeMat);
    palm.position.y = -0.055;
    wrist.add(palm);

    const palmGlow = new THREE.Mesh(palmGlowGeom, cyanGlowMat);
    palmGlow.position.set(0, -0.055, 0.029);
    wrist.add(palmGlow);

    const fingers: FingerRig[] = [];
    const fingerOffsets = [
      { x: -dir * 0.068, y: -0.035, spread: dir * 0.65 },
      { x: -dir * 0.04, y: -0.115, spread: dir * 0.24 },
      { x: 0, y: -0.122, spread: 0.02 },
      { x: dir * 0.036, y: -0.115, spread: -dir * 0.16 },
      { x: dir * 0.062, y: -0.105, spread: -dir * 0.34 },
    ];

    fingerOffsets.forEach((f) => {
      const fBase = new THREE.Group();
      fBase.position.set(f.x, f.y, 0);
      fBase.rotation.z = f.spread;

      const fMesh = new THREE.Mesh(fingerGeom, pearlWhiteMat);
      fMesh.position.y = -0.038;
      fBase.add(fMesh);

      wrist.add(fBase);
      fingers.push({ base: fBase, curl: 0 });
    });

    elbow.add(wrist);
    shoulder.add(elbow);
    torsoPivot.add(shoulder);

    return { shoulder, elbow, wrist, fingers };
  }

  const robotRightArm = buildRobotArm('left');
  const robotLeftArm = buildRobotArm('right');

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Pre-allocated math helpers
  const _handPos = new THREE.Vector3();
  const _mouseWorld = new THREE.Vector3();

  // =========================================================================
  // INTERACTION & CHOREOGRAPHY STATE
  // =========================================================================
  let pointerTarget = { x: 0, y: 0 };
  let prevPointerTarget = { x: 0, y: 0 };
  let smoothPointer = { x: 0, y: 0 };
  let mouseEnergy = 0;
  let ripplePhase = 0;
  let hoveringExplore = false;
  let exiting = false;
  let exitElapsed = 0;
  let unlocking = false;
  let unlockElapsed = 0;
  let unlockStage: UnlockStage = 'idle';
  let animElapsed = 0;
  let speechShown = false;
  let landBurstFired = false;
  let exciteBurstFired = false;
  let handSpawnTimer = 0;
  let handSpawnIdx = 0;

  const setUnlockStage = (next: UnlockStage) => {
    if (unlockStage !== next) {
      unlockStage = next;
      options.onUnlockStageChange?.(next);
    }
  };

  const triggerJumpBurst = (originX: number, originY: number, originZ: number) => {
    for (let i = 38; i < interactiveCount; i++) {
      const angle = ((i - 38) / (interactiveCount - 38)) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 0.55 + Math.random() * 0.85;
      iPos[i * 3] = originX + Math.cos(angle) * 0.15;
      iPos[i * 3 + 1] = originY - 0.36;
      iPos[i * 3 + 2] = originZ + Math.sin(angle) * 0.15;
      iVel[i * 3] = Math.cos(angle) * spd;
      iVel[i * 3 + 1] = 0.35 + Math.random() * 0.55;
      iVel[i * 3 + 2] = Math.sin(angle) * spd;
      iLife[i] = 1.0;
    }
  };

  const joints = {
    rootX: robotAnchor.x,
    rootY: robotAnchor.y + 0.35,
    rootZ: -1.9,
    rootScaleY: 0.9,
    rootScaleXZ: 1.1,
    bodyRotX: 0,
    bodyRotY: -0.18,
    neckX: 0,
    neckY: 0,
    neckZ: 0,
    headX: 0,
    headY: 0,
    headZ: 0,
    rArmShX: 0,
    rArmShY: 0,
    rArmShZ: -0.32,
    rArmElX: -0.25,
    rWristZ: 0,
    lArmShX: 0,
    lArmShY: 0,
    lArmShZ: 0.32,
    lArmElX: -0.25,
    lWristZ: 0,
    lLegX: 0,
    rLegX: 0,
    eyeScale: 1,
    smileScale: 1,
    surpriseScale: 0.01,
    browLift: 0.185,
  };

  const resetCycle = () => {
    exiting = false;
    exitElapsed = 0;
    unlocking = false;
    unlockElapsed = 0;
    setUnlockStage('idle');
    portalGroup.visible = false;
    portalLight.intensity = 0;
    animElapsed = 0;
    speechShown = false;
    landBurstFired = false;
    exciteBurstFired = false;
    options.onSpeechVisibleChange?.(false);
    joints.rootX = robotAnchor.x;
    joints.rootY = robotAnchor.y + 0.35;
    joints.rootZ = -1.9;
  };

  const handleResize = () => {
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    const pr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    updateResponsiveFraming(w, h);
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h);
    goldDustMat.uniforms.uPixelRatio.value = pr;
    goldBokehMat.uniforms.uPixelRatio.value = pr;
    floorGlow.position.set(robotAnchor.x, robotAnchor.y - 0.54, 0.12);
    robotFootLight.position.set(robotAnchor.x, robotAnchor.y - 0.32, 0.3);
  };
  window.addEventListener('resize', handleResize);
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);

  const handleLost = (e: Event) => {
    e.preventDefault();
    options.onContextLost?.();
  };
  const handleRestored = () => options.onContextRestored?.();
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
    const rawDt = Math.min(clock.getDelta(), 0.08);
    // Scene 1: briefly slow ambient particle drift right on button activation
    let bgTimeScale = 1.0;
    if (unlocking && unlockElapsed < 0.65) {
      bgTimeScale = THREE.MathUtils.lerp(0.22, 1.0, unlockElapsed / 0.65);
    }
    const dt = (prefersReducedMotion ? rawDt * 0.12 : rawDt) * bgTimeScale;
    animElapsed += dt;

    if (unlocking) {
      unlockElapsed += rawDt;
      if (unlockElapsed < 0.34) {
        setUnlockStage('button_activation');
      } else if (unlockElapsed < 1.24) {
        setUnlockStage('robot_guide');
      } else if (unlockElapsed < 2.20) {
        setUnlockStage('ring_appear');
      } else if (unlockElapsed < 3.55) {
        setUnlockStage('archive_unlocked');
      } else {
        setUnlockStage('complete');
      }
    }

    // Cursor speed energy (particles move away + brief brightness + smooth return on stop)
    const speedDelta = Math.hypot(
      pointerTarget.x - prevPointerTarget.x,
      pointerTarget.y - prevPointerTarget.y
    );
    prevPointerTarget.x = pointerTarget.x;
    prevPointerTarget.y = pointerTarget.y;
    const targetEnergy = Math.min(1.0, speedDelta * 14.0);
    mouseEnergy = THREE.MathUtils.damp(
      mouseEnergy,
      targetEnergy,
      targetEnergy > mouseEnergy ? 14 : 2.5,
      dt
    );

    smoothPointer.x = THREE.MathUtils.damp(smoothPointer.x, pointerTarget.x, 7.2, dt);
    smoothPointer.y = THREE.MathUtils.damp(smoothPointer.y, pointerTarget.y, 7.2, dt);

    // Map cursor normalized coordinates to world plane around z = -0.5
    _mouseWorld.set(smoothPointer.x * 2.9, -smoothPointer.y * 1.65, -0.5);

    // Cursor ripple ring feedback
    if (mouseEnergy > 0.08) {
      ripplePhase = (ripplePhase + rawDt * 2.6) % 1.0;
      cursorRipple.position.set(_mouseWorld.x, _mouseWorld.y, -0.4);
      cursorRipple.scale.setScalar(0.6 + ripplePhase * 1.8);
      cursorRippleMat.opacity = (1.0 - ripplePhase) * mouseEnergy * 0.24;
    } else {
      cursorRippleMat.opacity = THREE.MathUtils.damp(cursorRippleMat.opacity, 0, 5, rawDt);
    }

    // 1. Robot Choreography (Preserving All Original Cute Articulated Animations)
    let targetRootX = robotAnchor.x;
    let targetRootY = robotAnchor.y + Math.sin(animElapsed * 2.1) * 0.026;
    let targetRootZ = 0.26;
    let targetScaleY = 1.0 + Math.sin(animElapsed * 2.1) * 0.01;
    let targetScaleXZ = 1.0;
    let targetBodyRotX = 0;
    let targetBodyRotY = -0.2 + smoothPointer.x * 0.14;

    let targetNeckX = -smoothPointer.y * 0.08;
    let targetNeckY = smoothPointer.x * 0.12;
    let targetNeckZ = Math.sin(animElapsed * 1.1) * 0.035;

    let targetHeadX = -smoothPointer.y * 0.16;
    let targetHeadY = smoothPointer.x * 0.24 - 0.04;
    let targetHeadZ = 0.06 * Math.sin(animElapsed * 1.2);

    let targetRArmShX = -0.1 + Math.sin(animElapsed * 1.8) * 0.05;
    let targetRArmShY = 0;
    let targetRArmShZ = -0.34 - Math.sin(animElapsed * 1.8) * 0.05;
    let targetRArmElX = -0.32;
    let targetRWristZ = Math.sin(animElapsed * 2.2) * 0.1;

    let targetLArmShX = 0.06 + Math.sin(animElapsed * 2.0) * 0.05;
    let targetLArmShY = 0;
    let targetLArmShZ = 0.34;
    let targetLArmElX = -0.26;
    let targetLWristZ = -Math.sin(animElapsed * 2.0) * 0.08;

    let targetLLegX = 0;
    let targetRLegX = 0;

    let targetEyeScale = 1.0;
    let targetSmileScale = 1.0;
    let targetSurpriseScale = 0.01;
    let targetBrowLift = 0.185;
    let forceBlink = false;
    let isWavingNow = false;

    if (animElapsed < 1.15) {
      const u = animElapsed / 1.15;
      targetBodyRotY = -0.15;
      targetHeadX = u < 0.65 ? -0.16 : 0.08;
      if (u < 0.68) {
        const leapT = u / 0.68;
        targetRootZ = THREE.MathUtils.lerp(-1.9, -0.35, leapT);
        targetRootY =
          robotAnchor.y + Math.sin(leapT * Math.PI) * 0.72 + (1 - leapT) * 0.24;
        targetBodyRotX = Math.sin(leapT * Math.PI) * 0.22;
        targetScaleY = 1.08;
        targetScaleXZ = 0.94;
        targetRArmShZ = -0.82;
        targetLArmShZ = 0.82;
        targetLLegX = 0.28;
        targetRLegX = -0.24;
      } else {
        if (!landBurstFired) {
          landBurstFired = true;
          triggerJumpBurst(robotAnchor.x, robotAnchor.y, -0.35);
        }
        const landT = (u - 0.68) / 0.32;
        targetRootZ = -0.35;
        targetRootY = robotAnchor.y + Math.sin(landT * Math.PI) * 0.15;
        targetScaleY = landT < 0.42 ? 0.86 : 1.04;
        targetScaleXZ = 1 / Math.sqrt(targetScaleY);
      }
    } else if (animElapsed < 2.15) {
      const u = animElapsed - 1.15;
      targetRootZ = -0.35;
      const lookWave = Math.sin(u * Math.PI * 2);
      targetHeadY = lookWave * 0.46;
      targetNeckY = lookWave * 0.2;
      targetHeadZ = -lookWave * 0.11;
      targetBrowLift = 0.2;
    } else if (animElapsed < 3.05) {
      const u = animElapsed - 2.15;
      targetRootZ = -0.35;
      if (u < 0.25) {
        forceBlink = true;
      } else if (u < 0.65) {
        targetHeadX = -0.12;
        targetEyeScale = 1.14;
        targetBrowLift = 0.215;
        targetSmileScale = 0.01;
        targetSurpriseScale = 1.15;
        targetRArmShZ = -0.66;
        targetLArmShZ = 0.66;
      } else {
        targetSmileScale = 1.22;
        targetBrowLift = 0.198;
        targetHeadZ = 0.09;
        if (!speechShown) {
          speechShown = true;
          options.onSpeechVisibleChange?.(true);
        }
      }
    } else if (animElapsed < 4.65) {
      const u = animElapsed - 3.05;
      const wavePhase = (u / 1.6) * Math.PI * 6;
      targetRootZ = -0.35;
      targetHeadZ = 0.08;
      targetSmileScale = 1.18;
      targetRArmShX = -0.32;
      targetRArmShZ = -2.2 + Math.sin(wavePhase) * 0.28;
      targetRArmElX = -0.36 + Math.sin(wavePhase + 0.4) * 0.26;
      targetRWristZ = Math.sin(wavePhase) * 0.2;
      isWavingNow = true;
    } else if (animElapsed < 5.65) {
      const stepT = (animElapsed - 4.65) / 1.0;
      const stride = Math.sin(stepT * Math.PI * 2);
      targetRootZ = THREE.MathUtils.lerp(-0.35, 0.28, stepT);
      targetRootY = robotAnchor.y + Math.abs(stride) * 0.09;
      targetLLegX = stride * 0.42;
      targetRLegX = -stride * 0.42;
      targetRArmShX = -stride * 0.34;
      targetLArmShX = stride * 0.34;
      targetHeadZ = stride * 0.07;
    } else if (animElapsed < 6.55) {
      if (!exciteBurstFired) {
        exciteBurstFired = true;
        triggerJumpBurst(robotAnchor.x, robotAnchor.y, 0.28);
      }
      const hopT = (animElapsed - 5.65) / 0.9;
      const hop = Math.abs(Math.sin(hopT * Math.PI * 2));
      targetRootZ = 0.28;
      targetRootY = robotAnchor.y + hop * 0.24;
      targetScaleY = hop < 0.2 ? 0.9 : 1.08;
      targetScaleXZ = 1 / Math.sqrt(targetScaleY);
      targetRArmShX = -0.25;
      targetRArmShZ = -2.15 + Math.sin(hopT * Math.PI * 4) * 0.24;
      targetLArmShX = -0.25;
      targetLArmShZ = 2.15 - Math.sin(hopT * Math.PI * 4) * 0.24;
      targetBrowLift = 0.208;
      targetSmileScale = 1.24;
    } else {
      if (!speechShown) {
        speechShown = true;
        options.onSpeechVisibleChange?.(true);
      }
      if (hoveringExplore && !exiting) {
        targetBodyRotY = -0.48;
        targetNeckY = -0.18;
        targetHeadY = -0.3;
        targetHeadZ = 0.1;
        targetRArmShX = -1.16;
        targetRArmShZ = -0.45 + Math.sin(animElapsed * 4.8) * 0.07;
        targetRArmElX = -0.12;
        targetRWristZ = 0;
        targetLArmShX = -0.42;
        targetLArmShZ = 0.68 + Math.sin(animElapsed * 5.2) * 0.1;
        targetBrowLift = 0.205;
        targetSmileScale = 1.18;
      }
    }

    let overrideEyeX: number | null = null;
    let overrideEyeY: number | null = null;
    let isPointingTrail = false;

    if (unlocking) {
      options.onSpeechVisibleChange?.(false);
      targetRootZ = isMobileViewport ? -0.15 : 0.02;

      if (unlockElapsed < 0.35) {
        // Scene 1: Robot notices click with a cute perk-up & excited glance
        targetRootY = isMobileViewport ? -0.96 : robotAnchor.y + 0.02;
        targetBodyRotY = isMobileViewport ? -0.05 : -0.34;
        targetNeckY = isMobileViewport ? 0 : -0.1;
        targetHeadY = isMobileViewport ? 0 : -0.14;
        targetHeadX = isMobileViewport ? -0.14 : -0.08;
        targetHeadZ = 0.07;
        targetEyeScale = 1.13;
        targetBrowLift = 0.21;
        targetSmileScale = 1.2;
        targetScaleY = 1.04;
        targetScaleXZ = 0.98;
      } else if (unlockElapsed < 1.22) {
        // Scene 2: Robot turns toward center, looks at visitor with excitement,
        // slowly raises right hand and points to the empty center; eyes follow hand!
        const p = Math.min(1, (unlockElapsed - 0.35) / 0.72);
        const ease = 1 - Math.pow(1 - p, 3);

        targetRootY = THREE.MathUtils.lerp(
          robotAnchor.y,
          isMobileViewport ? -1.04 : robotAnchor.y,
          ease
        );
        targetBodyRotY = THREE.MathUtils.lerp(-0.32, isMobileViewport ? -0.12 : -0.56, ease);
        targetNeckY = THREE.MathUtils.lerp(-0.08, isMobileViewport ? 0.0 : -0.22, ease);
        // Glance softly toward visitor briefly (0.35..0.62s) then follow pointing hand
        const glanceBlend = unlockElapsed < 0.68 ? 0.3 : 1.0;
        targetHeadY = isMobileViewport
          ? THREE.MathUtils.lerp(0.05, 0.0, ease)
          : THREE.MathUtils.lerp(-0.08, -0.34 * glanceBlend, ease);
        targetHeadX = isMobileViewport
          ? THREE.MathUtils.lerp(-0.08, -0.34, ease)
          : THREE.MathUtils.lerp(-0.06, -0.1, ease);
        targetHeadZ = 0.09 * ease;

        targetRArmShX = THREE.MathUtils.lerp(-0.18, isMobileViewport ? -2.26 : -1.84, ease);
        targetRArmShY = THREE.MathUtils.lerp(0, isMobileViewport ? -0.18 : -0.56, ease);
        targetRArmShZ = THREE.MathUtils.lerp(-0.34, 0, ease);
        targetRArmElX = THREE.MathUtils.lerp(-0.32, -0.04, ease);
        targetRWristZ = 0.08 * ease;

        targetLArmShX = -0.22 * ease;
        targetLArmShZ = 0.56;
        targetEyeScale = 1.15;
        targetBrowLift = 0.215;
        targetSmileScale = 1.26;

        // Eyes track the direction of its pointing hand
        overrideEyeX = isMobileViewport ? -0.006 * ease : -0.028 * ease;
        overrideEyeY = isMobileViewport ? 0.024 * ease : 0.008 * ease;
        isPointingTrail = p > 0.22;
      } else {
        // Scenes 3–5: Ring ignites & expands into golden doorway; robot watches excitedly
        const ringAge = unlockElapsed - 1.22;
        const openEase = Math.min(1, Math.max(0, (unlockElapsed - 2.45) / 0.95));

        targetBodyRotY = isMobileViewport ? -0.12 : -0.58;
        targetNeckY = isMobileViewport ? 0.0 : -0.24;
        targetHeadY = isMobileViewport ? 0.0 : -0.38;
        targetHeadX = isMobileViewport ? -0.36 : -0.12;
        targetHeadZ = 0.09 + Math.sin(animElapsed * 4.2) * 0.025;
        targetRootX = robotAnchor.x + (isMobileViewport ? 0 : openEase * 0.38);
        targetRootY =
          (isMobileViewport ? -1.04 - openEase * 0.14 : robotAnchor.y) +
          Math.abs(Math.sin(ringAge * 3.4)) * 0.045;

        if (unlockElapsed < 2.45) {
          // Sustain graceful pointing toward expanding golden ring
          targetRArmShX = isMobileViewport ? -2.26 : -1.84;
          targetRArmShY = isMobileViewport ? -0.18 : -0.56;
          targetRArmShZ = 0;
          targetRArmElX = -0.04;
          targetRWristZ = 0.08;
        } else {
          // Excited open gesture as Archive Unlocks & Products emerge
          targetRArmShX = -0.42;
          targetRArmShY = 0;
          targetRArmShZ = -2.18 + Math.sin(animElapsed * 8.0) * 0.22;
          targetRArmElX = -0.36;
          targetLArmShX = -0.36;
          targetLArmShZ = 1.95 - Math.sin(animElapsed * 8.0) * 0.2;
          isWavingNow = true;
        }

        targetEyeScale = 1.18;
        targetBrowLift = 0.218;
        targetSmileScale = 1.28;
        overrideEyeX = isMobileViewport ? 0.0 : -0.028;
        overrideEyeY = isMobileViewport ? 0.024 : 0.008;
      }
    } else if (exiting) {
      exitElapsed += rawDt;
      targetRootX = robotAnchor.x + exitElapsed * 2.85;
      targetRootZ = 0.1 - exitElapsed * 0.45;
      targetBodyRotY = -0.12;
      targetHeadZ = 0.12;
      targetRArmShX = -0.35;
      targetRArmShZ = -2.35 + Math.sin(animElapsed * 11) * 0.34;
      targetRArmElX = -0.42;
      targetSmileScale = 1.22;
      isWavingNow = true;
    }

    const rootRate = animElapsed < 1.15 ? 12 : 7.6;
    joints.rootX = THREE.MathUtils.damp(joints.rootX, targetRootX, 6.2, rawDt);
    joints.rootY = THREE.MathUtils.damp(joints.rootY, targetRootY, rootRate, rawDt);
    joints.rootZ = THREE.MathUtils.damp(joints.rootZ, targetRootZ, 6.5, rawDt);
    joints.rootScaleY = THREE.MathUtils.damp(joints.rootScaleY, targetScaleY, 10, rawDt);
    joints.rootScaleXZ = THREE.MathUtils.damp(joints.rootScaleXZ, targetScaleXZ, 10, rawDt);
    joints.bodyRotX = THREE.MathUtils.damp(joints.bodyRotX, targetBodyRotX, 8, rawDt);
    joints.bodyRotY = THREE.MathUtils.damp(joints.bodyRotY, targetBodyRotY, 7, rawDt);

    joints.neckX = THREE.MathUtils.damp(joints.neckX, targetNeckX, 7.5, rawDt);
    joints.neckY = THREE.MathUtils.damp(joints.neckY, targetNeckY, 7.5, rawDt);
    joints.neckZ = THREE.MathUtils.damp(joints.neckZ, targetNeckZ, 7.5, rawDt);

    joints.headX = THREE.MathUtils.damp(joints.headX, targetHeadX, 7.5, rawDt);
    joints.headY = THREE.MathUtils.damp(joints.headY, targetHeadY, 7.5, rawDt);
    joints.headZ = THREE.MathUtils.damp(joints.headZ, targetHeadZ, 7.5, rawDt);

    joints.rArmShX = THREE.MathUtils.damp(joints.rArmShX, targetRArmShX, 8.2, rawDt);
    joints.rArmShY = THREE.MathUtils.damp(joints.rArmShY, targetRArmShY, 8.2, rawDt);
    joints.rArmShZ = THREE.MathUtils.damp(joints.rArmShZ, targetRArmShZ, 8.2, rawDt);
    joints.rArmElX = THREE.MathUtils.damp(joints.rArmElX, targetRArmElX, 8.2, rawDt);
    joints.rWristZ = THREE.MathUtils.damp(joints.rWristZ, targetRWristZ, 8.2, rawDt);

    joints.lArmShX = THREE.MathUtils.damp(joints.lArmShX, targetLArmShX, 8.2, rawDt);
    joints.lArmShY = THREE.MathUtils.damp(joints.lArmShY, targetLArmShY, 8.2, rawDt);
    joints.lArmShZ = THREE.MathUtils.damp(joints.lArmShZ, targetLArmShZ, 8.2, rawDt);
    joints.lArmElX = THREE.MathUtils.damp(joints.lArmElX, targetLArmElX, 8.2, rawDt);
    joints.lWristZ = THREE.MathUtils.damp(joints.lWristZ, targetLWristZ, 8.2, rawDt);

    joints.lLegX = THREE.MathUtils.damp(joints.lLegX, targetLLegX, 9.5, rawDt);
    joints.rLegX = THREE.MathUtils.damp(joints.rLegX, targetRLegX, 9.5, rawDt);

    joints.eyeScale = THREE.MathUtils.damp(joints.eyeScale, targetEyeScale, 10, rawDt);
    joints.smileScale = THREE.MathUtils.damp(joints.smileScale, targetSmileScale, 10, rawDt);
    joints.surpriseScale = THREE.MathUtils.damp(joints.surpriseScale, targetSurpriseScale, 12, rawDt);
    joints.browLift = THREE.MathUtils.damp(joints.browLift, targetBrowLift, 9, rawDt);

    robotRoot.position.set(joints.rootX, joints.rootY, joints.rootZ);
    robotBodyRig.scale.set(joints.rootScaleXZ, joints.rootScaleY, joints.rootScaleXZ);
    torsoPivot.rotation.set(joints.bodyRotX, joints.bodyRotY, 0);
    neckPivot.rotation.set(joints.neckX, joints.neckY, joints.neckZ);
    headPivot.rotation.set(joints.headX, joints.headY, joints.headZ);

    robotRightArm.shoulder.rotation.set(joints.rArmShX, joints.rArmShY, joints.rArmShZ);
    robotRightArm.elbow.rotation.x = joints.rArmElX;
    robotRightArm.wrist.rotation.z = joints.rWristZ;

    robotLeftArm.shoulder.rotation.set(joints.lArmShX, joints.lArmShY, joints.lArmShZ);
    robotLeftArm.elbow.rotation.x = joints.lArmElX;
    robotLeftArm.wrist.rotation.z = joints.lWristZ;

    leftLeg.rotation.x = joints.lLegX;
    rightLeg.rotation.x = joints.rLegX;

    robotRightArm.fingers.forEach((f, idx) => {
      const pointingNow =
        (unlocking && unlockElapsed >= 0.35 && unlockElapsed < 2.45) ||
        (hoveringExplore && !exiting && animElapsed >= 6.55);
      const targetCurl = pointingNow
        ? idx === 1
          ? 0.02
          : 1.24
        : Math.sin(animElapsed * 5.2 + idx * 0.45) * 0.16 + 0.12;
      f.curl = THREE.MathUtils.damp(f.curl, targetCurl, 10, rawDt);
      f.base.rotation.x = f.curl;
    });

    robotLeftArm.fingers.forEach((f, idx) => {
      const targetCurl = 0.24 + Math.sin(animElapsed * 2.8 + idx * 0.35) * 0.14;
      f.curl = THREE.MathUtils.damp(f.curl, targetCurl, 8, rawDt);
      f.base.rotation.x = f.curl;
    });

    const pupilTargetX = overrideEyeX !== null ? overrideEyeX : smoothPointer.x * 0.026;
    const pupilTargetY = overrideEyeY !== null ? overrideEyeY : -smoothPointer.y * 0.02;
    const pupilOffsetX = THREE.MathUtils.damp(leftEye.pupilGroup.position.x, pupilTargetX, 8, rawDt);
    const pupilOffsetY = THREE.MathUtils.damp(leftEye.pupilGroup.position.y, pupilTargetY, 8, rawDt);
    leftEye.pupilGroup.position.set(pupilOffsetX, pupilOffsetY, 0);
    rightEye.pupilGroup.position.set(pupilOffsetX, pupilOffsetY, 0);
    leftEye.pivot.scale.setScalar(joints.eyeScale);
    rightEye.pivot.scale.setScalar(joints.eyeScale);

    const blinkCycle = animElapsed % 3.1;
    const periodicBlink = blinkCycle > 2.94 && blinkCycle < 3.07;
    const lidRot = forceBlink || periodicBlink ? -0.05 : -1.42;
    leftEye.upperLid.rotation.x = lidRot;
    rightEye.upperLid.rotation.x = lidRot;

    leftEye.brow.position.y = joints.browLift;
    rightEye.brow.position.y = joints.browLift;
    smileMesh.scale.setScalar(joints.smileScale);
    surpriseMouth.scale.setScalar(joints.surpriseScale);

    floorGlow.position.x = joints.rootX;
    robotFootLight.position.set(joints.rootX, joints.rootY - 0.32, joints.rootZ);
    const unlockFade = unlocking ? Math.max(0, 1 - Math.max(0, unlockElapsed - 3.15) / 0.55) : 1;
    floorGlowMat.opacity =
      (exiting ? Math.max(0, 1 - exitElapsed * 1.4) : 1) *
      unlockFade *
      (0.78 + Math.sin(animElapsed * 2.2) * 0.12);

    // =========================================================================
    // 1B. UPDATE 3D GOLDEN PORTAL RING & ROTATING RING SPARKS (Scenes 3–5)
    // =========================================================================
    if (unlocking && unlockElapsed >= 1.18) {
      portalGroup.visible = true;
      portalGroup.position.copy(portalCenter);
      portalLight.position.copy(portalCenter);

      const tRing = unlockElapsed - 1.18;
      // Pinpoint spark ignites cleanly first (0..0.35s) then settles as ring takes over
      const sparkAppear = Math.min(1, tRing / 0.16);
      const sparkFade = Math.max(0, 1 - Math.max(0, tRing - 0.38) / 0.45);
      ignitionMat.uniforms.uIntensity.value = sparkAppear * sparkFade * 1.35;
      ignitionMat.uniforms.uTime.value = animElapsed;

      // Ring expands smoothly from center point (0.12s..0.95s -> 1.0)
      const formP = Math.min(1, Math.max(0, (tRing - 0.08) / 0.85));
      const formEase = 1 - Math.pow(1 - formP, 3);

      // Doorway opens wide starting around 2.45s (tRing = 1.27s)
      const doorP = Math.min(1, Math.max(0, (unlockElapsed - 2.45) / 1.15));
      const doorEase = doorP * doorP * (3 - 2 * doorP);

      const baseScale = isMobileViewport ? 0.72 : 1.02;
      const ringScale = (0.04 + formEase * baseScale) * (1.0 + doorEase * 2.35);
      portalGroup.scale.setScalar(ringScale);

      const exitFade = Math.max(0, 1 - Math.max(0, unlockElapsed - 3.25) / 0.42);
      const brighten = 0.85 + Math.min(1, tRing / 1.1) * 0.65;

      portalTorusMat.opacity = formEase * exitFade * 0.92;
      portalTorusMat.emissiveIntensity = 0.55 * brighten;
      portalEnergyMat.uniforms.uTime.value = animElapsed;
      portalEnergyMat.uniforms.uOpacity.value = formEase * exitFade * 0.96;
      portalEnergyMat.uniforms.uBrightness.value = brighten;
      portalHaloMat.uniforms.uTime.value = animElapsed;
      portalHaloMat.uniforms.uOpacity.value = formEase * exitFade * (0.78 + doorEase * 0.22);

      portalLight.intensity = formEase * exitFade * (2.6 + brighten * 1.4);

      for (let i = 0; i < ringSparkCount; i++) {
        ringSparkAngles[i] += ringSparkSpeeds[i] * rawDt * (1.0 + doorEase * 0.65);
        const ang = ringSparkAngles[i];
        const rad = ringSparkRadii[i];
        ringSparkPos[i * 3] = Math.cos(ang) * rad;
        ringSparkPos[i * 3 + 1] = Math.sin(ang) * rad;
        ringSparkPos[i * 3 + 2] = Math.sin(ang * 2.0 + animElapsed) * 0.04;
        ringSparkAlphas[i] = ringSparkBaseAlphas[i] * formEase * exitFade;
      }
      (ringSparkGeom.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (ringSparkGeom.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
      ringSparkMat.uniforms.uTime.value = animElapsed;
      ringSparkMat.uniforms.uGlobalFade.value = 1.0;
    } else {
      portalGroup.visible = false;
      portalLight.intensity = 0;
    }

    // =========================================================================
    // 2. ANIMATE 80% DELICATE DUST + 20% BOKEH/HIGHLIGHTS + CURSOR & EXIT FLOW
    // =========================================================================
    const exitOutflow = exiting
      ? Math.min(1.0, exitElapsed / 0.85)
      : unlocking && unlockElapsed > 2.55
        ? Math.min(0.65, (unlockElapsed - 2.55) / 1.0)
        : 0;
    const unlockParticleFade = unlocking
      ? Math.max(0, 1.0 - Math.max(0, unlockElapsed - 3.22) / 0.45)
      : 1.0;
    const globalFade = (exiting ? Math.max(0, 1.0 - exitElapsed * 1.05) : 1.0) * unlockParticleFade;

    if (!prefersReducedMotion) {
      // Update 80% Delicate Dust Layer
      for (let i = 0; i < dustCount; i++) {
        const mode = dustMode[i];
        const idx3 = i * 3;
        if (mode === 0) {
          dustBasePos[idx3 + 1] += dustSpeed[i] * dt * 0.85;
          dustBasePos[idx3] += Math.sin(animElapsed * 0.45 + dustPhases[i]) * dt * 0.04;
          if (dustBasePos[idx3 + 1] > 3.1) {
            dustBasePos[idx3 + 1] = -3.1;
            dustBasePos[idx3] = (Math.random() - 0.5) * 10.0;
          }
        } else {
          dustStreamT[i] = (dustStreamT[i] + dustSpeed[i] * dt * 0.85) % 1.0;
          const curve = mode === 1 ? streamCurve1 : streamCurve2;
          curve.getPointAt(dustStreamT[i], _tmpVec);
          dustBasePos[idx3] = _tmpVec.x + dustStreamOffset[i * 2];
          dustBasePos[idx3 + 1] = _tmpVec.y + dustStreamOffset[i * 2 + 1];
          dustBasePos[idx3 + 2] = _tmpVec.z;
        }

        // Hover gather bias slightly leftward toward button when hovering Explore Collection
        if (hoveringExplore && !exiting) {
          dustOffset[idx3] = THREE.MathUtils.damp(dustOffset[idx3], -0.22, 2.2, dt);
        }

        // Cursor gentle repulsion + brief brightness boost
        const px = dustBasePos[idx3] + dustOffset[idx3];
        const py = dustBasePos[idx3 + 1] + dustOffset[idx3 + 1];
        const dx = px - _mouseWorld.x;
        const dy = py - _mouseWorld.y;
        const dist = Math.hypot(dx, dy);

        let boost = 0;
        if (dist < 1.15 && dist > 0.001) {
          const factor = (1.0 - dist / 1.15) * (0.28 + mouseEnergy * 0.9);
          dustOffset[idx3] += (dx / dist) * factor * dt * 2.2;
          dustOffset[idx3 + 1] += (dy / dist) * factor * dt * 2.2;
          boost = (1.0 - dist / 1.15) * 0.35;
        }

        // Outward golden flow on clicking Explore Collection
        if (exitOutflow > 0.01) {
          dustOffset[idx3] += px * exitOutflow * dt * 2.4;
          dustOffset[idx3 + 1] += py * exitOutflow * dt * 2.4;
        } else if (!hoveringExplore) {
          // Smooth return to normal paths when cursor rests
          dustOffset[idx3] = THREE.MathUtils.damp(dustOffset[idx3], 0, 1.8, dt);
          dustOffset[idx3 + 1] = THREE.MathUtils.damp(dustOffset[idx3 + 1], 0, 1.8, dt);
        }

        const fx = dustBasePos[idx3] + dustOffset[idx3];
        const fy = dustBasePos[idx3 + 1] + dustOffset[idx3 + 1];
        const fz = dustBasePos[idx3 + 2];

        // Keep particles clear of the robot's face & eyes
        const faceDist = Math.hypot(fx - joints.rootX, fy - (joints.rootY + 0.72));
        const faceMask = fz > -0.15 && faceDist < 0.56 ? faceDist / 0.56 : 1.0;

        dustPositions[idx3] = fx;
        dustPositions[idx3 + 1] = fy;
        dustPositions[idx3 + 2] = fz;
        dustAlphas[i] = Math.min(0.88, (dustBaseAlphas[i] + boost) * faceMask);
      }
      (dustGeom.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (dustGeom.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;

      // Update 20% Brighter Sparks & Soft Golden Bokeh Circles
      for (let i = 0; i < highlightCount; i++) {
        const mode = bokehStreamMode[i];
        const idx3 = i * 3;
        if (mode === 0) {
          bokehBasePos[idx3 + 1] += bokehSpeed[i] * dt * 0.7;
          bokehBasePos[idx3] += Math.cos(animElapsed * 0.35 + bokehPhases[i]) * dt * 0.03;
          if (bokehBasePos[idx3 + 1] > 2.9) {
            bokehBasePos[idx3 + 1] = -2.9;
            bokehBasePos[idx3] = (Math.random() - 0.5) * 9.5;
          }
        } else {
          bokehStreamT[i] = (bokehStreamT[i] + bokehSpeed[i] * dt * 0.95) % 1.0;
          const curve = mode === 1 ? streamCurve1 : streamCurve2;
          curve.getPointAt(bokehStreamT[i], _tmpVec);
          bokehBasePos[idx3] = _tmpVec.x + bokehStreamOff[i * 2];
          bokehBasePos[idx3 + 1] = _tmpVec.y + bokehStreamOff[i * 2 + 1];
          bokehBasePos[idx3 + 2] = _tmpVec.z + 0.15;
        }

        const px = bokehBasePos[idx3] + bokehOffset[idx3];
        const py = bokehBasePos[idx3 + 1] + bokehOffset[idx3 + 1];
        const dx = px - _mouseWorld.x;
        const dy = py - _mouseWorld.y;
        const dist = Math.hypot(dx, dy);

        let boost = 0;
        if (dist < 1.25 && dist > 0.001) {
          const factor = (1.0 - dist / 1.25) * (0.22 + mouseEnergy * 0.78);
          bokehOffset[idx3] += (dx / dist) * factor * dt * 1.9;
          bokehOffset[idx3 + 1] += (dy / dist) * factor * dt * 1.9;
          boost = (1.0 - dist / 1.25) * 0.25;
        }

        if (exitOutflow > 0.01) {
          bokehOffset[idx3] += px * exitOutflow * dt * 2.2;
          bokehOffset[idx3 + 1] += py * exitOutflow * dt * 2.2;
        } else {
          bokehOffset[idx3] = THREE.MathUtils.damp(bokehOffset[idx3], 0, 1.6, dt);
          bokehOffset[idx3 + 1] = THREE.MathUtils.damp(bokehOffset[idx3 + 1], 0, 1.6, dt);
        }

        const fx = bokehBasePos[idx3] + bokehOffset[idx3];
        const fy = bokehBasePos[idx3 + 1] + bokehOffset[idx3 + 1];
        const fz = bokehBasePos[idx3 + 2];

        const faceDist = Math.hypot(fx - joints.rootX, fy - (joints.rootY + 0.72));
        const faceMask = fz > -0.15 && faceDist < 0.62 ? faceDist / 0.62 : 1.0;

        bokehPos[idx3] = fx;
        bokehPos[idx3 + 1] = fy;
        bokehPos[idx3 + 2] = fz;
        bokehAlphas[i] = Math.min(0.85, (bokehBaseAlphas[i] + boost) * faceMask);
      }
      (bokehGeom.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (bokehGeom.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;

      // Update Interactive Sparks Around Robot (Orbiting, Hand Wave/Pointing, Jump Bursts)
      // 0..23: Orbit cleanly around torso & halo behind/beside robot (never blocking face/eyes!)
      const gatherTightness = unlocking && unlockElapsed < 1.25 ? 0.72 : 1.0;
      const gatherGlow = unlocking && unlockElapsed < 1.25 ? 1.25 : 1.0;
      for (let i = 0; i < 24; i++) {
        const orbitAngle =
          animElapsed * (0.45 + (i % 3) * 0.14) +
          (i * Math.PI * 2) / 24 +
          joints.headY * 0.65;
        const radius = (0.68 + (i % 4) * 0.12) * gatherTightness;
        const oy = -0.22 + ((i % 7) - 3) * 0.13 + Math.sin(animElapsed * 1.4 + i) * 0.06;
        const oz = Math.sin(orbitAngle) * radius;
        const ox = Math.cos(orbitAngle) * radius;
        iPos[i * 3] = joints.rootX + ox;
        iPos[i * 3 + 1] = joints.rootY + 0.38 + oy;
        iPos[i * 3 + 2] = joints.rootZ + (oz > 0 ? -Math.abs(oz) * 0.6 : oz); // Keep orbit softly behind face plane!
        iAlphas[i] = Math.min(0.95, (0.38 + 0.28 * Math.sin(animElapsed * 2.2 + i)) * gatherGlow * globalFade);
      }

      // 24..37: Hand-wave & pointing trailing sparks flowing gently toward center target
      if (isWavingNow || isPointingTrail) {
        handSpawnTimer += rawDt;
        if (handSpawnTimer > (isPointingTrail ? 0.055 : 0.07)) {
          handSpawnTimer = 0;
          robotRightArm.wrist.getWorldPosition(_handPos);
          const idx = 24 + (handSpawnIdx % 14);
          handSpawnIdx++;
          iPos[idx * 3] = _handPos.x + (Math.random() - 0.5) * 0.06;
          iPos[idx * 3 + 1] = _handPos.y + (Math.random() - 0.5) * 0.06;
          iPos[idx * 3 + 2] = _handPos.z + 0.02;
          if (isPointingTrail) {
            iVel[idx * 3] = (portalCenter.x - _handPos.x) * 0.75 + (Math.random() - 0.5) * 0.14;
            iVel[idx * 3 + 1] = (portalCenter.y - _handPos.y) * 0.75 + (Math.random() - 0.5) * 0.14;
            iVel[idx * 3 + 2] = (portalCenter.z - _handPos.z) * 0.45;
          } else {
            iVel[idx * 3] = (Math.random() - 0.5) * 0.35;
            iVel[idx * 3 + 1] = 0.25 + Math.random() * 0.35;
            iVel[idx * 3 + 2] = (Math.random() - 0.5) * 0.2;
          }
          iLife[idx] = 1.0;
        }
      }

      for (let i = 24; i < interactiveCount; i++) {
        if (iLife[i] > 0) {
          iLife[i] = Math.max(0, iLife[i] - rawDt * 1.25);
          iPos[i * 3] += iVel[i * 3] * rawDt;
          iPos[i * 3 + 1] += iVel[i * 3 + 1] * rawDt;
          iPos[i * 3 + 2] += iVel[i * 3 + 2] * rawDt;
          if (i >= 38) iVel[i * 3 + 1] -= rawDt * 0.9; // gentle golden drop arc on jump burst
          iAlphas[i] = iLife[i] * 0.82;
        } else {
          iAlphas[i] = 0;
        }
      }

      (interactiveGeom.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (interactiveGeom.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
    }

    goldDustMat.uniforms.uTime.value = animElapsed;
    goldDustMat.uniforms.uGlobalFade.value = globalFade;
    goldBokehMat.uniforms.uTime.value = animElapsed;
    goldBokehMat.uniforms.uGlobalFade.value = globalFade;
    trailMat.uniforms.uTime.value = animElapsed;
    trailMat.uniforms.uFade.value = globalFade;

    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    setPointerNormalized: (nx, ny) => {
      pointerTarget = { x: nx, y: ny };
    },
    setHoverExplore: (hovering) => {
      hoveringExplore = hovering;
    },
    triggerArchiveUnlock: () => {
      if (unlocking || exiting) return;
      unlocking = true;
      unlockElapsed = 0;
      setUnlockStage('button_activation');
      options.onSpeechVisibleChange?.(false);
    },
    triggerExit: () => {
      if (exiting || unlocking) return;
      exiting = true;
      exitElapsed = 0;
      options.onSpeechVisibleChange?.(false);
    },
    replay: () => {
      resetCycle();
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
