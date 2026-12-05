import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface MountedMysteryObject {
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

export function mountMysteryObjectScene(
  container: HTMLElement,
  onContextLost?: () => void,
  onContextRestored?: () => void
): MountedMysteryObject {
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
  renderer.toneMappingExposure = 1.15;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  renderer.setClearColor(0x000000, 0);
  container.appendChild(renderer.domElement);

  const disposables: Array<{ dispose: () => void }> = [];
  const scene = new THREE.Scene();

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  roomEnv.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
  camera.position.set(0, 0.15, 4.3);
  camera.lookAt(0, 0, 0);

  // Subtle Luxury Chiaroscuro Rim Lighting
  const hemi = new THREE.HemisphereLight('#7dd3fc', '#050b16', 1.1);
  const key = new THREE.DirectionalLight('#fff1d6', 2.4);
  key.position.set(3.2, 4.0, 3.6);
  const rimCyan = new THREE.DirectionalLight('#22d3ee', 2.0);
  rimCyan.position.set(-3.5, 1.5, -2.5);
  const coreGlow = new THREE.PointLight('#22d3ee', 2.4, 5.0, 2.0);
  scene.add(hemi, key, rimCyan, coreGlow);

  // Materials
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#d8f6ff',
    roughness: 0.06,
    metalness: 0.02,
    transmission: isSoftwareGl ? 0 : 0.9,
    transparent: true,
    opacity: isSoftwareGl ? 0.35 : 1.0,
    ior: 1.52,
    thickness: 0.9,
    clearcoat: 1.0,
    envMapIntensity: 1.4,
  });

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: '#f2cb77',
    roughness: 0.18,
    metalness: 0.95,
    clearcoat: 0.55,
    envMapIntensity: 1.35,
  });

  const obsidianCoreMat = new THREE.MeshPhysicalMaterial({
    color: '#0b182c',
    roughness: 0.14,
    metalness: 0.72,
    clearcoat: 1.0,
    iridescence: 0.75,
  });

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#67e8f9',
    emissive: '#06b6d4',
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: '#fde68a',
    emissive: '#f59e0b',
    emissiveIntensity: 1.15,
    roughness: 0.25,
  });

  disposables.push(glassMat, goldMat, obsidianCoreMat, cyanGlowMat, goldGlowMat);

  // =========================================================================
  // FLOATING MYSTERY OBJECT + GLOWING ORBITAL RINGS
  // =========================================================================
  const floatGroup = new THREE.Group();
  scene.add(floatGroup);

  // Inner Mystical Faceted Core
  const innerCoreGeom = new THREE.IcosahedronGeometry(0.46, 0);
  const innerCore = new THREE.Mesh(innerCoreGeom, obsidianCoreMat);
  floatGroup.add(innerCore);

  // Golden Wireframe Lattice around Core
  const latticeGeom = new THREE.OctahedronGeometry(0.58, 0);
  const latticeMat = new THREE.MeshBasicMaterial({
    color: '#edd5a5',
    wireframe: true,
    transparent: true,
    opacity: 0.72,
  });
  const lattice = new THREE.Mesh(latticeGeom, latticeMat);
  floatGroup.add(lattice);

  // Outer Refractive Crystal Shell
  const shellGeom = new THREE.IcosahedronGeometry(0.74, 1);
  const shell = new THREE.Mesh(shellGeom, glassMat);
  floatGroup.add(shell);

  // Intersecting Glowing Orbital Rings
  const ring1Geom = new THREE.TorusGeometry(1.06, 0.014, 12, 72);
  const ring1 = new THREE.Mesh(ring1Geom, goldMat);
  ring1.rotation.set(1.12, 0.35, 0);
  floatGroup.add(ring1);

  const ring2Geom = new THREE.TorusGeometry(1.22, 0.011, 12, 72);
  const ring2 = new THREE.Mesh(ring2Geom, cyanGlowMat);
  ring2.rotation.set(-0.85, 0.72, 0.4);
  floatGroup.add(ring2);

  const ring3Geom = new THREE.TorusGeometry(1.36, 0.008, 10, 72);
  const ring3 = new THREE.Mesh(ring3Geom, goldGlowMat);
  ring3.rotation.set(0.32, -1.05, 0.9);
  floatGroup.add(ring3);

  // Orbiting Glowing Satellites
  const satGeom = new THREE.SphereGeometry(0.045, 14, 12);
  const sat1 = new THREE.Mesh(satGeom, cyanGlowMat);
  const sat2 = new THREE.Mesh(satGeom, goldGlowMat);
  const sat1Orbit = new THREE.Group();
  sat1Orbit.rotation.set(1.12, 0.35, 0);
  sat1.position.set(1.06, 0, 0);
  sat1Orbit.add(sat1);
  floatGroup.add(sat1Orbit);

  const sat2Orbit = new THREE.Group();
  sat2Orbit.rotation.set(-0.85, 0.72, 0.4);
  sat2.position.set(-1.22, 0, 0);
  sat2Orbit.add(sat2);
  floatGroup.add(sat2Orbit);

  // Ambient Drifting Halo Dust Motes
  const particleCount = isSoftwareGl ? 24 : 56;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const radius = 1.15 + Math.random() * 0.75;
    positions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
    positions[i * 3 + 1] = Math.cos(phi) * radius * 0.85;
    positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
  }
  const particleGeom = new THREE.BufferGeometry();
  particleGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: '#99f6ff',
    size: 0.036,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(particleGeom, particleMat);
  floatGroup.add(motes);

  disposables.push(
    innerCoreGeom,
    latticeGeom,
    latticeMat,
    shellGeom,
    ring1Geom,
    ring2Geom,
    ring3Geom,
    satGeom,
    particleGeom,
    particleMat
  );

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let pointerX = 0;
  let pointerY = 0;
  const handlePointerMove = (e: PointerEvent) => {
    const rect = container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  };
  container.addEventListener('pointermove', handlePointerMove);

  const handleResize = () => {
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    const pr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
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
    const t = clock.elapsedTime;

    floatGroup.position.y = Math.sin(t * 1.45) * 0.09;
    floatGroup.rotation.y = THREE.MathUtils.damp(
      floatGroup.rotation.y,
      pointerX * 0.35 + t * 0.16,
      4.5,
      delta
    );
    floatGroup.rotation.x = THREE.MathUtils.damp(
      floatGroup.rotation.x,
      pointerY * 0.2,
      4.5,
      delta
    );

    innerCore.rotation.y = -t * 0.55;
    innerCore.rotation.x = t * 0.32;
    lattice.rotation.y = t * 0.4;
    lattice.rotation.z = -t * 0.28;
    shell.rotation.y = t * 0.24;

    ring1.rotation.z = t * 0.65;
    ring2.rotation.z = -t * 0.52;
    ring3.rotation.z = t * 0.38;

    sat1Orbit.rotation.z = t * 1.1;
    sat2Orbit.rotation.z = -t * 0.9;
    motes.rotation.y = -t * 0.12;
    coreGlow.intensity = 2.0 + Math.sin(t * 2.4) * 0.5;

    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      container.removeEventListener('pointermove', handlePointerMove);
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
