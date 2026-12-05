import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createHeroAssembly } from './heroAssembly';
import { createEnvironmentEffects } from './environmentEffects';

// Pre-allocated math helpers outside render loop (zero GC)
const _targetVec = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();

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

export interface MountedScene {
  setExploreMode: (active: boolean) => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

export function mountLuxuryOrbScene(
  container: HTMLElement,
  onContextLost?: () => void,
  onContextRestored?: () => void,
  initialPaused = false
): MountedScene {
  const isSoftwareGl = detectSoftwareWebGL();

  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);
  const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

  // Renderer
  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

  // Scene & Fog
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#020810');
  scene.fog = new THREE.FogExp2('#030b16', 0.028);

  // Studio Environment Map (RoomEnvironment + PMREMGenerator on every device)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  // Camera
  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 120);
  const baseTarget = new THREE.Vector3(0.05, -0.1, 0.0);
  camera.position.set(0.05, 0.35, 8.95);
  camera.lookAt(baseTarget);

  // Smooth interactive OrbitControls (yields to slow cinematic orbit when idle)
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.045;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minDistance = 4.5;
  controls.maxDistance = 13.5;
  controls.minPolarAngle = Math.PI * 0.25;
  controls.maxPolarAngle = Math.PI * 0.62;
  controls.target.copy(baseTarget);

  let userInteracting = false;
  let lastInteractionTime = -10;

  const handleControlStart = () => {
    userInteracting = true;
  };
  const handleControlEnd = () => {
    userInteracting = false;
    lastInteractionTime = clock.getElapsedTime();
  };
  controls.addEventListener('start', handleControlStart);
  controls.addEventListener('end', handleControlEnd);

  // =========================================================================
  // STUDIO LIGHTING & MOVING GLASS REFLECTIONS
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight('#38bdf8', '#080b1a', 0.85);
  scene.add(hemiLight);

  // Warm gold Key light
  const keyLight = new THREE.DirectionalLight('#ffd88a', 1.85);
  keyLight.position.set(-4.5, 5.5, 6.0);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  // Cool cyan Fill light
  const fillLight = new THREE.DirectionalLight('#38bdf8', 1.5);
  fillLight.position.set(6.0, 2.5, 4.5);
  scene.add(fillLight);

  // Violet-blue Rim / Back light
  const rimLight = new THREE.DirectionalLight('#8b5cf6', 1.75);
  rimLight.position.set(2.5, 3.0, -6.5);
  scene.add(rimLight);

  // Overhead cyan volumetric spotlight onto hero orb and pedestal
  const topSpot = new THREE.SpotLight('#22d3ee', 14.0, 22, Math.PI / 3.6, 0.85, 1.4);
  topSpot.position.set(1.8, 7.2, 1.0);
  topSpot.target.position.set(2.95, -1.2, 0.25);
  scene.add(topSpot);
  scene.add(topSpot.target);

  // Pedestal upward cyan bounce + warm gold rim bounce
  const pedestalUpLight = new THREE.PointLight('#67e8f9', 3.6, 5.5, 1.5);
  pedestalUpLight.position.set(2.95, -1.9, 0.5);
  scene.add(pedestalUpLight);

  const pedestalGoldLight = new THREE.PointLight('#f59e0b', 3.0, 5.0, 1.5);
  pedestalGoldLight.position.set(3.4, -2.05, 1.15);
  scene.add(pedestalGoldLight);

  // Moving Specular Lights (glide reflections smoothly across the glass orb & bubbles)
  const sweepCyanLight = new THREE.PointLight('#7dd3fc', 3.8, 7.5, 1.4);
  scene.add(sweepCyanLight);

  const sweepGoldLight = new THREE.PointLight('#fcd34d', 3.2, 7.0, 1.4);
  scene.add(sweepGoldLight);

  // Softbox RectAreaLights on GPU for luxury studio specular bands on glass & gold
  const rectLights: THREE.RectAreaLight[] = [];
  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();

    const softboxCyan = new THREE.RectAreaLight('#7dd3fc', 4.8, 3.2, 1.4);
    softboxCyan.position.set(0.2, 2.0, 4.0);
    softboxCyan.lookAt(2.95, -0.89, 0.25);
    scene.add(softboxCyan);
    rectLights.push(softboxCyan);

    const softboxGold = new THREE.RectAreaLight('#fbbf24', 3.6, 2.8, 1.1);
    softboxGold.position.set(5.4, -1.6, 3.5);
    softboxGold.lookAt(2.95, -0.89, 0.25);
    scene.add(softboxGold);
    rectLights.push(softboxGold);
  }

  // =========================================================================
  // SCENE MODULES
  // =========================================================================
  const environmentEffects = createEnvironmentEffects(isSoftwareGl);
  scene.add(environmentEffects.group);

  const heroAssembly = createHeroAssembly(isSoftwareGl, maxAnisotropy);
  scene.add(heroAssembly.group);

  // Pre-compile shaders on GPU to prevent first-frame hitch
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // =========================================================================
  // POST-PROCESSING (Bloom on GPU; direct render + afterDraw on software WebGL)
  // =========================================================================
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;

  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.46, // subtle luxury bloom strength
      0.65, // smooth glow radius
      0.74 // threshold so only bright rings, highlights, and waves bloom
    );
    composer.addPass(bloomPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);
  }

  // =========================================================================
  // CONTEXT LOSS & RESIZE LISTENERS
  // =========================================================================
  const canvas = renderer.domElement;

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    onContextLost?.();
  };
  const handleContextRestored = () => {
    onContextRestored?.();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost);
  canvas.addEventListener('webglcontextrestored', handleContextRestored);

  const handleResize = () => {
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    const pr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    renderer.setPixelRatio(pr);
    renderer.setSize(w, h);

    if (composer && bloomPass) {
      composer.setSize(w, h);
      bloomPass.resolution.set(w, h);
    }
  };

  window.addEventListener('resize', handleResize);
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);

  // =========================================================================
  // CONTINUOUS ANIMATION LOOP (Software WebGL paced via afterDraw)
  // =========================================================================
  const clock = new THREE.Clock();
  let frameId = 0;
  let disposed = false;
  let paused = initialPaused;
  let exploreMode = false;
  let exploreBlend = 0;

  function renderCurrentFrame() {
    if (composer && !isSoftwareGl) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
  }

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
    if (disposed || paused) return;

    const rawDelta = clock.getDelta();
    const delta = Math.min(rawDelta, 0.1);
    const elapsed = clock.elapsedTime;
    const currentPixelRatio = renderer.getPixelRatio();

    // Update hero objects (glass orb 360°, golden core spin, golden ring orbit, purple ring counter-rotation)
    heroAssembly.update(delta, elapsed);

    // Update environment (bubbles upward+sideways, blue/violet energy waves, golden particles, volumetric rays)
    environmentEffects.update(delta, elapsed, currentPixelRatio);

    // Move studio reflections smoothly across glass orb surfaces
    const orbCenter = heroAssembly.orbWorldCenter;
    sweepCyanLight.position.set(
      orbCenter.x + Math.cos(elapsed * 0.55) * 2.6,
      orbCenter.y + 1.15 + Math.sin(elapsed * 0.42) * 0.7,
      orbCenter.z + Math.sin(elapsed * 0.55) * 2.6
    );
    sweepGoldLight.position.set(
      orbCenter.x + Math.cos(-elapsed * 0.48 + 2.1) * 2.5,
      orbCenter.y - 0.65 + Math.cos(elapsed * 0.36) * 0.6,
      orbCenter.z + Math.sin(-elapsed * 0.48 + 2.1) * 2.5
    );

    if (rectLights.length >= 2) {
      rectLights[0].position.set(
        -0.6 + Math.sin(elapsed * 0.34) * 1.8,
        2.3 + Math.cos(elapsed * 0.28) * 0.55,
        3.6
      );
      rectLights[0].lookAt(orbCenter);

      rectLights[1].position.set(
        4.2 + Math.cos(elapsed * 0.3) * 1.4,
        -1.1 + Math.sin(elapsed * 0.25) * 0.5,
        3.2
      );
      rectLights[1].lookAt(orbCenter);
    }

    // Smooth blend between iconic homepage overview and close-up orb inspection orbit
    exploreBlend = THREE.MathUtils.damp(
      exploreBlend,
      exploreMode ? 1 : 0,
      2.4,
      delta
    );

    // Slow cinematic camera orbit with subtle zoom movement (resumes smoothly after manual drag)
    const timeSinceUser = elapsed - lastInteractionTime;
    if (!userInteracting && timeSinceUser > 2.5) {
      const orbitAzimuth = exploreMode
        ? elapsed * 0.24
        : Math.sin(elapsed * 0.16) * 0.26;
      const orbitElev = 0.05 + Math.sin(elapsed * 0.12 + 0.7) * 0.08;
      const overviewDist = 8.95 - Math.sin(elapsed * 0.18) * 0.6;
      const exploreDist = 4.65 - Math.sin(elapsed * 0.22) * 0.35;
      const zoomDist = THREE.MathUtils.lerp(
        overviewDist,
        exploreDist,
        exploreBlend
      );

      _targetVec.set(
        THREE.MathUtils.lerp(0.05, orbCenter.x, exploreBlend),
        THREE.MathUtils.lerp(
          -0.1 + Math.sin(elapsed * 0.13) * 0.05,
          orbCenter.y - 0.15,
          exploreBlend
        ),
        THREE.MathUtils.lerp(0.0, orbCenter.z, exploreBlend)
      );

      _desiredCamPos.set(
        _targetVec.x + Math.sin(orbitAzimuth) * zoomDist,
        _targetVec.y + Math.sin(orbitElev) * zoomDist * 0.42 + 0.38,
        _targetVec.z + Math.cos(orbitAzimuth) * zoomDist
      );

      const dampFactor = isSoftwareGl ? 0.12 : 1.0 - Math.exp(-1.8 * delta);
      camera.position.lerp(_desiredCamPos, dampFactor);
      controls.target.lerp(_targetVec, dampFactor);
    }

    controls.update();

    renderCurrentFrame();

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  if (!paused) {
    tick();
  } else {
    renderCurrentFrame();
  }

  return {
    setExploreMode: (active: boolean) => {
      exploreMode = active;
      userInteracting = false;
      lastInteractionTime = -10;
    },
    setPaused: (nextPaused: boolean) => {
      if (disposed || paused === nextPaused) return;
      paused = nextPaused;
      if (paused) {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
      } else {
        clock.getDelta();
        tick();
      }
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('end', handleControlEnd);
      controls.dispose();

      heroAssembly.dispose();
      environmentEffects.dispose();
      envTarget.dispose();
      composer?.dispose();
      renderer.dispose();

      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    },
  };
}
