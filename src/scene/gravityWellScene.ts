import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const _camTarget = new THREE.Vector3(0, 0, 0);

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

const NOISE_GLSL = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.03;
      a *= 0.5;
    }
    return v;
  }
`;

export interface GravityWellCallbacks {
  onRevealStart?: () => void;
  onComplete?: () => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export interface MountedGravityWell {
  triggerStart: () => void;
  dispose: () => void;
}

export function mountGravityWellScene(
  container: HTMLElement,
  callbacks: GravityWellCallbacks = {}
): MountedGravityWell {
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
  renderer.toneMappingExposure = 1.1;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#02040b');
  scene.fog = new THREE.FogExp2('#030410', 0.032);

  // Studio environment reflections for metallic gold rings
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  roomEnv.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(46, width / height, 0.08, 120);
  camera.position.set(0, 2.35, 9.4);
  camera.lookAt(_camTarget);

  // Studio Lights
  const hemiLight = new THREE.HemisphereLight('#a855f7', '#05040c', 0.9);
  scene.add(hemiLight);

  const keyGold = new THREE.PointLight('#fbbf24', 5.5, 22, 1.3);
  keyGold.position.set(0, 1.2, 2.2);
  scene.add(keyGold);

  const rimViolet = new THREE.PointLight('#8b5cf6', 6.0, 24, 1.2);
  rimViolet.position.set(-3.5, 3.0, -3.5);
  scene.add(rimViolet);

  const cyanSpark = new THREE.PointLight('#38bdf8', 2.4, 20, 1.4);
  cyanSpark.position.set(4.0, -1.5, 4.0);
  scene.add(cyanSpark);

  const disposables: Array<{ dispose: () => void }> = [];

  // =========================================================================
  // 1. WARPED SPACETIME GRAVITATIONAL FUNNEL (Polar Grid + Relativistic Dip)
  // =========================================================================
  const funnelGroup = new THREE.Group();
  funnelGroup.rotation.x = -0.34;
  scene.add(funnelGroup);

  const radialSegments = 96;
  const ringSegments = 56;
  const innerR = 0.42;
  const outerR = 14.5;
  const funnelGeom = new THREE.RingGeometry(
    innerR,
    outerR,
    radialSegments,
    ringSegments
  );
  disposables.push(funnelGeom);

  const funnelMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWellDepth: { value: 0.75 },
      uTwist: { value: 0.25 },
      uSurge: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWellDepth;
      uniform float uTwist;
      uniform float uSurge;
      varying float vRadius;
      varying float vAngle;
      varying float vRipple;

      void main() {
        vec3 pos = position;
        float r = length(pos.xy);
        float theta = atan(pos.y, pos.x);

        // Relativistic gravitational curvature plunging along -Z
        float gravityCurve = uWellDepth / (pow(r, 0.95) + 0.52);
        // Frame-dragging rotational shear near center
        float draggedTheta = theta + uTwist / (r + 0.45);

        float ripple = sin(r * 3.8 - uTime * (2.2 + uSurge * 4.5)) * (0.04 + 0.08 * uSurge) * exp(-r * 0.14);

        vec3 warped;
        warped.x = r * cos(draggedTheta);
        warped.y = r * sin(draggedTheta);
        warped.z = -gravityCurve + ripple;

        vRadius = r;
        vAngle = theta;
        vRipple = ripple;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(warped, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSurge;
      varying float vRadius;
      varying float vAngle;
      varying float vRipple;

      void main() {
        // Concentric gravitational contour rings & radial spacetime geodesics
        float ringCoord = log(max(vRadius, 0.35)) * 5.6 - uTime * (0.28 + uSurge * 1.4);
        float ringDist = abs(fract(ringCoord) - 0.5);
        float ringLine = 1.0 - smoothstep(0.012, 0.055, ringDist);

        float spokeCoord = (vAngle / 3.14159265) * 18.0;
        float spokeDist = abs(fract(spokeCoord) - 0.5);
        float spokeLine = 1.0 - smoothstep(0.01, 0.055, spokeDist);

        float gridIntensity = max(ringLine, spokeLine * 0.75);

        float throatGlow = exp(-max(vRadius - 0.5, 0.0) * 0.65);
        float outerFade = smoothstep(14.5, 3.2, vRadius);
        float innerCutoff = smoothstep(0.42, 0.72, vRadius);

        vec3 deepViolet = vec3(0.18, 0.05, 0.38);
        vec3 brightAmethyst = vec3(0.68, 0.36, 1.0);
        vec3 moltenGold = vec3(1.0, 0.78, 0.35);

        vec3 gridColor = mix(deepViolet, brightAmethyst, 0.35 + 0.65 * throatGlow);
        gridColor = mix(gridColor, moltenGold, pow(throatGlow, 1.8) * (0.45 + 0.55 * uSurge));

        float membraneAlpha = (0.04 + throatGlow * 0.22) * outerFade * innerCutoff;
        float lineAlpha = gridIntensity * (0.22 + 0.52 * uSurge + throatGlow * 0.45) * outerFade * innerCutoff;

        vec3 finalCol = gridColor * (0.65 + gridIntensity * 1.45 + throatGlow * (0.6 + uSurge * 1.2));
        gl_FragColor = vec4(finalCol, clamp(membraneAlpha + lineAlpha, 0.0, 0.92));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  disposables.push(funnelMat);

  const funnelMesh = new THREE.Mesh(funnelGeom, funnelMat);
  funnelGroup.add(funnelMesh);

  // =========================================================================
  // 2. PURPLE-BLACK VORTEX CORE, ACCRETION SPIRAL & PORTAL RINGS
  // =========================================================================
  const vortexGroup = new THREE.Group();
  funnelGroup.add(vortexGroup);

  // Pitch-black event horizon singularity
  const coreGeom = new THREE.SphereGeometry(0.62, 48, 32);
  const coreMat = new THREE.MeshBasicMaterial({ color: '#010105' });
  const eventHorizon = new THREE.Mesh(coreGeom, coreMat);
  eventHorizon.position.z = -0.35;
  vortexGroup.add(eventHorizon);
  disposables.push(coreGeom, coreMat);

  // Gravitational Lensing Einstein Ring Shell
  const lensGeom = new THREE.SphereGeometry(0.84, 48, 32);
  const lensMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSurge: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSurge;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float rim = pow(1.0 - max(0.0, dot(N, V)), 3.0);
        vec3 violet = vec3(0.68, 0.34, 1.0);
        vec3 gold = vec3(1.0, 0.82, 0.42);
        vec3 cyan = vec3(0.45, 0.9, 1.0);
        vec3 col = mix(violet, gold, rim * 0.65 + 0.15 * sin(uTime * 1.4));
        col = mix(col, cyan, uSurge * 0.35 * rim);
        float alpha = rim * (0.65 + uSurge * 0.55);
        gl_FragColor = vec4(col * (1.2 + uSurge * 1.3), clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lensMesh = new THREE.Mesh(lensGeom, lensMat);
  lensMesh.position.z = -0.35;
  vortexGroup.add(lensMesh);
  disposables.push(lensGeom, lensMat);

  // Swirling Purple-Black Accretion Vortex Disc
  const accretionGeom = new THREE.RingGeometry(0.55, 5.4, 96, 24);
  const accretionMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSurge: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vPos;
      void main() {
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSurge;
      varying vec2 vPos;

      ${NOISE_GLSL}

      void main() {
        float r = length(vPos);
        float theta = atan(vPos.y, vPos.x);

        // Differential spiral rotation
        float spin = uTime * (1.2 + uSurge * 3.6);
        float spiralAngle = theta + 4.2 / (r + 0.45) - spin;
        float arms = sin(spiralAngle * 3.0) * 0.5 + 0.5;
        float filaments = fbm(vec2(spiralAngle * 1.8, r * 1.4 - uTime * (0.8 + uSurge * 2.2)));

        float innerRim = exp(-pow((r - 0.85) * 2.6, 2.0));
        float outerFade = smoothstep(5.4, 1.3, r) * smoothstep(0.55, 0.78, r);

        vec3 abyssPurple = vec3(0.05, 0.01, 0.12);
        vec3 royalViolet = vec3(0.54, 0.22, 0.96);
        vec3 goldGlow = vec3(1.0, 0.8, 0.38);

        float energy = smoothstep(0.22, 0.95, arms * 0.48 + filaments * 0.72);
        vec3 col = mix(abyssPurple, royalViolet, energy);
        col = mix(col, goldGlow, innerRim * (0.65 + 0.35 * uSurge) + pow(energy, 3.0) * 0.45);

        float alpha = outerFade * (0.28 + 0.68 * energy + innerRim * 0.65) * (0.55 + 0.55 * uSurge);
        gl_FragColor = vec4(col * (1.05 + uSurge * 0.95), clamp(alpha, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const accretionDisc = new THREE.Mesh(accretionGeom, accretionMat);
  accretionDisc.position.z = -0.25;
  vortexGroup.add(accretionDisc);
  disposables.push(accretionGeom, accretionMat);

  // Sculpted Brushed-Gold Inner Portal Ring
  const goldRingGeom = new THREE.TorusGeometry(1.18, 0.028, 24, 128);
  const goldRingMat = new THREE.MeshPhysicalMaterial({
    color: '#f5c46b',
    metalness: 0.96,
    roughness: 0.14,
    emissive: '#92400e',
    emissiveIntensity: 0.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });
  const goldPortalRing = new THREE.Mesh(goldRingGeom, goldRingMat);
  goldPortalRing.rotation.x = 0.22;
  goldPortalRing.rotation.y = -0.18;
  vortexGroup.add(goldPortalRing);
  disposables.push(goldRingGeom, goldRingMat);

  // Outer Counter-Rotating Violet Portal Ring
  const violetRingGeom = new THREE.TorusGeometry(2.15, 0.045, 20, 128);
  const violetRingMat = new THREE.MeshBasicMaterial({
    color: '#a855f7',
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const violetPortalRing = new THREE.Mesh(violetRingGeom, violetRingMat);
  violetPortalRing.rotation.x = -0.28;
  violetPortalRing.rotation.y = 0.24;
  vortexGroup.add(violetPortalRing);
  disposables.push(violetRingGeom, violetRingMat);

  // Glowing Portal Aperture Core (Blooms bright cyan-gold-violet as camera plunges in)
  const portalFlashGeom = new THREE.PlaneGeometry(4.2, 4.2);
  const portalFlashMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float d = length(centered);
        float core = exp(-d * d * 4.2);
        float ring = exp(-pow((d - 0.42) * 5.2, 2.0));
        vec3 col = mix(vec3(0.55, 0.25, 0.98), vec3(0.98, 0.84, 0.5), ring * 0.7);
        col = mix(col, vec3(0.75, 0.96, 1.0), core * 0.85);
        float alpha = clamp((core * 0.95 + ring * 0.55) * uIntensity, 0.0, 1.0);
        gl_FragColor = vec4(col * (1.2 + uIntensity * 1.4), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const portalFlash = new THREE.Mesh(portalFlashGeom, portalFlashMat);
  portalFlash.position.z = -0.3;
  vortexGroup.add(portalFlash);
  disposables.push(portalFlashGeom, portalFlashMat);

  // =========================================================================
  // 3. ORBITING GOLDEN PARTICLES (Keplerian Gravity Well Swirl on GPU)
  // =========================================================================
  const particleCount = isSoftwareGl ? 650 : 1100;
  const positions = new Float32Array(particleCount * 3);
  const aRadius = new Float32Array(particleCount);
  const aAngle = new Float32Array(particleCount);
  const aSpeed = new Float32Array(particleCount);
  const aSize = new Float32Array(particleCount);
  const aPhase = new Float32Array(particleCount);
  const aWarmth = new Float32Array(particleCount);

  for (let i = 0; i < particleCount; i++) {
    const r = 0.75 + Math.pow(Math.random(), 0.72) * 10.5;
    const angle = Math.random() * Math.PI * 2;
    const zOffset = (Math.random() - 0.5) * 1.4;

    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = Math.sin(angle) * r;
    positions[i * 3 + 2] = zOffset;

    aRadius[i] = r;
    aAngle[i] = angle;
    aSpeed[i] = 0.35 + Math.random() * 0.85;
    aSize[i] = 1.6 + Math.random() * 3.8;
    aPhase[i] = Math.random();
    aWarmth[i] = Math.random();
  }

  const particleGeom = new THREE.BufferGeometry();
  particleGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  particleGeom.setAttribute('aRadius', new THREE.BufferAttribute(aRadius, 1));
  particleGeom.setAttribute('aAngle', new THREE.BufferAttribute(aAngle, 1));
  particleGeom.setAttribute('aSpeed', new THREE.BufferAttribute(aSpeed, 1));
  particleGeom.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
  particleGeom.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
  particleGeom.setAttribute('aWarmth', new THREE.BufferAttribute(aWarmth, 1));
  disposables.push(particleGeom);

  const particleMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uWellDepth: { value: 0.75 },
      uSurge: { value: 0 },
      uPull: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aRadius;
      attribute float aAngle;
      attribute float aSpeed;
      attribute float aSize;
      attribute float aPhase;
      attribute float aWarmth;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uWellDepth;
      uniform float uSurge;
      uniform float uPull;
      varying float vAlpha;
      varying float vWarmth;

      void main() {
        vWarmth = aWarmth;

        // Spiral inward along gravity well trajectories
        float r = mix(aRadius, max(0.35, aRadius * 0.24), uPull);
        float keplerRate = (uTime * aSpeed * 0.55 + uSurge * 8.5 * aSpeed) / pow(max(r, 0.45), 0.75);
        float theta = aAngle + keplerRate;

        vec3 warpedPos;
        warpedPos.x = cos(theta) * r;
        warpedPos.y = sin(theta) * r;
        warpedPos.z = position.z * (1.0 - 0.55 * uPull) - uWellDepth / (r + 0.52);

        vec4 mvPosition = modelViewMatrix * vec4(warpedPos, 1.0);
        float twinkle = 0.6 + 0.4 * sin(uTime * 2.2 + aPhase * 6.2831);
        vAlpha = twinkle * (0.72 + 0.28 * uSurge);

        gl_PointSize = aSize * (1.0 + uSurge * 0.65) * uPixelRatio * (220.0 / max(1.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vWarmth;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;

        float core = exp(-d * d * 26.0);
        float halo = smoothstep(0.5, 0.15, d) * 0.4;

        vec3 gold = vec3(1.0, 0.85, 0.45);
        vec3 amber = vec3(0.96, 0.64, 0.22);
        vec3 violet = vec3(0.72, 0.46, 1.0);

        vec3 col = mix(amber, gold, vWarmth);
        if (vWarmth < 0.22) {
          col = mix(violet, gold, vWarmth / 0.22);
        }

        gl_FragColor = vec4(col * 1.25, (core + halo) * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(particleMat);

  const particles = new THREE.Points(particleGeom, particleMat);
  funnelGroup.add(particles);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Post-Processing Bloom on GPU
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.55,
      0.65,
      0.65
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  }

  const canvas = renderer.domElement;
  const handleLost = (e: Event) => {
    e.preventDefault();
    callbacks.onContextLost?.();
  };
  const handleRestored = () => callbacks.onContextRestored?.();
  canvas.addEventListener('webglcontextlost', handleLost);
  canvas.addEventListener('webglcontextrestored', handleRestored);

  const handleResize = () => {
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    const pr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h);
    particleMat.uniforms.uPixelRatio.value = pr;
    if (composer && bloomPass) {
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);
    }
  };
  window.addEventListener('resize', handleResize);
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);

  // =========================================================================
  // CHOREOGRAPHED TRANSITION LOOP
  // =========================================================================
  const clock = new THREE.Clock();
  let frameId = 0;
  let disposed = false;
  let started = false;
  let sequenceElapsed = 0;
  let revealTriggered = false;
  let completeTriggered = false;

  const SEQUENCE_DURATION = 3.85; // seconds from START click to full homepage reveal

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

    const delta = Math.min(clock.getDelta(), 0.1);
    const elapsed = clock.elapsedTime;

    if (started) {
      sequenceElapsed += delta;
    }

    const p = started ? Math.min(sequenceElapsed / SEQUENCE_DURATION, 1) : 0;

    // Smooth cubic / exponential progression curves for gravity well warp
    const surgeCurve = THREE.MathUtils.smoothstep(p, 0.0, 0.7);
    const pullCurve = THREE.MathUtils.smoothstep(p, 0.12, 0.92);
    const plungeCurve = Math.pow(THREE.MathUtils.smoothstep(p, 0.42, 0.96), 2.1);
    const portalFlashCurve = THREE.MathUtils.smoothstep(p, 0.48, 0.88);

    // Update shaders
    const wellDepth = THREE.MathUtils.lerp(0.75, 4.4, surgeCurve);
    const twist = THREE.MathUtils.lerp(0.25, 4.6, surgeCurve);

    funnelMat.uniforms.uTime.value = elapsed;
    funnelMat.uniforms.uWellDepth.value = wellDepth;
    funnelMat.uniforms.uTwist.value = twist;
    funnelMat.uniforms.uSurge.value = surgeCurve;

    lensMat.uniforms.uTime.value = elapsed;
    lensMat.uniforms.uSurge.value = surgeCurve;

    accretionMat.uniforms.uTime.value = elapsed;
    accretionMat.uniforms.uSurge.value = surgeCurve;

    portalFlashMat.uniforms.uTime.value = elapsed;
    portalFlashMat.uniforms.uIntensity.value = portalFlashCurve;

    particleMat.uniforms.uTime.value = elapsed;
    particleMat.uniforms.uWellDepth.value = wellDepth;
    particleMat.uniforms.uSurge.value = surgeCurve;
    particleMat.uniforms.uPull.value = pullCurve;

    // Align funnel face-on toward the viewer as the portal pulls them in
    funnelGroup.rotation.x = THREE.MathUtils.lerp(
      -0.34 + Math.sin(elapsed * 0.4) * 0.03,
      -0.02,
      surgeCurve
    );
    funnelGroup.rotation.z = elapsed * (0.04 + surgeCurve * 0.25);

    // Spin portal rings dramatically in opposing directions
    const ringSpin = delta * (0.45 + surgeCurve * 3.8);
    goldPortalRing.rotation.z += ringSpin;
    goldPortalRing.rotation.x = THREE.MathUtils.lerp(0.22, 0.02, surgeCurve);
    goldPortalRing.rotation.y = THREE.MathUtils.lerp(-0.18, 0.0, surgeCurve);
    goldPortalRing.scale.setScalar(1 + portalFlashCurve * 0.65);

    violetPortalRing.rotation.z -= ringSpin * 0.72;
    violetPortalRing.rotation.x = THREE.MathUtils.lerp(-0.28, 0.04, surgeCurve);
    violetPortalRing.scale.setScalar(1 + portalFlashCurve * 0.9);
    violetRingMat.opacity = 0.55 + surgeCurve * 0.4;

    if (bloomPass) {
      bloomPass.strength = THREE.MathUtils.lerp(0.55, 1.45, portalFlashCurve);
    }

    // Cinematic Camera Plunge & Gravitational FOV Widen
    if (!started) {
      camera.position.set(
        Math.sin(elapsed * 0.32) * 0.42,
        2.25 + Math.cos(elapsed * 0.26) * 0.18,
        9.4 + Math.sin(elapsed * 0.22) * 0.25
      );
      camera.fov = 46;
      camera.updateProjectionMatrix();
      camera.lookAt(_camTarget);
    } else {
      const camX = Math.sin(p * Math.PI * 2.5) * 0.35 * (1 - plungeCurve);
      const camY = THREE.MathUtils.lerp(2.25, 0.0, surgeCurve);
      const camZ = THREE.MathUtils.lerp(9.4, -0.45, plungeCurve);
      camera.position.set(camX, camY, camZ);

      // Relativistic FOV stretch during portal plunge
      camera.fov = THREE.MathUtils.lerp(46, 74, plungeCurve);
      camera.updateProjectionMatrix();

      _camTarget.set(0, 0, THREE.MathUtils.lerp(0, -3.5, plungeCurve));
      camera.lookAt(_camTarget);
      camera.rotation.z += plungeCurve * 0.14;
    }

    // Trigger reveal fade slightly before camera plunge ends for seamless portal emergence
    if (started && p >= 0.76 && !revealTriggered) {
      revealTriggered = true;
      callbacks.onRevealStart?.();
    }

    if (started && p >= 1.0 && !completeTriggered) {
      completeTriggered = true;
      callbacks.onComplete?.();
    }

    if (composer && !isSoftwareGl) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    triggerStart: () => {
      if (!started) {
        started = true;
        sequenceElapsed = 0;
      }
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', handleLost);
      canvas.removeEventListener('webglcontextrestored', handleRestored);

      disposables.forEach((d) => d.dispose());
      envTarget.dispose();
      composer?.dispose();
      renderer.dispose();

      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    },
  };
}
