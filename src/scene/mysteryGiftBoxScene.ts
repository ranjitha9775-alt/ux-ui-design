import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface MountedMysteryGiftBox {
  triggerOpen: () => void;
  setPointer: (nx: number, ny: number) => void;
  dispose: () => void;
}

interface GiftBoxOptions {
  onOpened?: () => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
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

export function mountMysteryGiftBoxScene(
  container: HTMLElement,
  options: GiftBoxOptions = {}
): MountedMysteryGiftBox {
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
  renderer.toneMappingExposure = 1.16;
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

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
  const updateCameraFraming = (w: number, h: number) => {
    const aspect = w / Math.max(h, 1);
    camera.aspect = aspect;
    camera.position.set(0, aspect < 0.85 ? 2.15 : 1.9, aspect < 0.85 ? 6.2 : 5.0);
    camera.lookAt(0, 0.15, 0);
    camera.updateProjectionMatrix();
  };
  updateCameraFraming(width, height);

  // Luxury Chiaroscuro Lighting (Midnight Navy, Electric Blue, Royal Purple, Champagne Gold)
  const hemi = new THREE.HemisphereLight('#93c5fd', '#09071a', 0.95);
  const keyGold = new THREE.DirectionalLight('#fff2d4', 2.4);
  keyGold.position.set(3.6, 5.4, 4.2);
  const rimBlue = new THREE.DirectionalLight('#38bdf8', 2.1);
  rimBlue.position.set(-4.2, 2.6, -3.0);
  const rimPurple = new THREE.DirectionalLight('#a855f7', 1.8);
  rimPurple.position.set(3.2, -0.5, -3.6);
  scene.add(hemi, keyGold, rimBlue, rimPurple);

  // Materials
  const obsidianBoxMat = new THREE.MeshPhysicalMaterial({
    color: '#081326',
    roughness: 0.24,
    metalness: 0.35,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const innerVelvetMat = new THREE.MeshStandardMaterial({
    color: '#050814',
    roughness: 0.88,
    metalness: 0.05,
  });

  const goldRibbonMat = new THREE.MeshPhysicalMaterial({
    color: '#f4cf82',
    roughness: 0.2,
    metalness: 0.92,
    clearcoat: 0.5,
    envMapIntensity: 1.4,
  });

  const purpleGlowMat = new THREE.MeshStandardMaterial({
    color: '#c084fc',
    emissive: '#9333ea',
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  disposables.push(obsidianBoxMat, innerVelvetMat, goldRibbonMat, purpleGlowMat);

  // =========================================================================
  // 3D MYSTERY GIFT BOX ASSEMBLY
  // =========================================================================
  const boxRoot = new THREE.Group();
  boxRoot.position.y = -0.15;
  scene.add(boxRoot);

  // Base Chest (Hollow open top formed from 5 walls so glowing treasure radiates from inside!)
  const wallMat = obsidianBoxMat;
  const floorGeom = new THREE.BoxGeometry(1.5, 0.08, 1.5);
  const fbWallGeom = new THREE.BoxGeometry(1.5, 1.0, 0.08);
  const lrWallGeom = new THREE.BoxGeometry(0.08, 1.0, 1.34);

  const floorMesh = new THREE.Mesh(floorGeom, wallMat);
  floorMesh.position.y = -0.46;
  const frontWall = new THREE.Mesh(fbWallGeom, wallMat);
  frontWall.position.set(0, 0, 0.71);
  const backWall = new THREE.Mesh(fbWallGeom, wallMat);
  backWall.position.set(0, 0, -0.71);
  const leftWall = new THREE.Mesh(lrWallGeom, wallMat);
  leftWall.position.set(-0.71, 0, 0);
  const rightWall = new THREE.Mesh(lrWallGeom, wallMat);
  rightWall.position.set(0.71, 0, 0);

  boxRoot.add(floorMesh, frontWall, backWall, leftWall, rightWall);

  // Inner Glowing Velvet Core
  const innerCoreGeom = new THREE.OctahedronGeometry(0.32, 1);
  const innerCore = new THREE.Mesh(innerCoreGeom, purpleGlowMat);
  innerCore.position.y = 0.05;
  boxRoot.add(innerCore);

  const treasureLight = new THREE.PointLight('#fbbf24', 0.4, 5.5, 1.6);
  treasureLight.position.set(0, 0.35, 0);
  boxRoot.add(treasureLight);

  // Gold Side Ribbons
  const vRibbonZGeom = new THREE.BoxGeometry(0.22, 1.02, 1.54);
  const vRibbonXGeom = new THREE.BoxGeometry(1.54, 1.02, 0.22);
  const ribbonCrossZ = new THREE.Mesh(vRibbonZGeom, goldRibbonMat);
  const ribbonCrossX = new THREE.Mesh(vRibbonXGeom, goldRibbonMat);
  boxRoot.add(ribbonCrossZ, ribbonCrossX);

  // Gold Base Trim Frame
  const baseTrimGeom = new THREE.BoxGeometry(1.58, 0.07, 1.58);
  const baseTrim = new THREE.Mesh(baseTrimGeom, goldRibbonMat);
  baseTrim.position.y = -0.48;
  boxRoot.add(baseTrim);

  // Articulated Hinged Lid Group
  const lidHinge = new THREE.Group();
  lidHinge.position.set(0, 0.5, -0.76);
  boxRoot.add(lidHinge);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0, 0.76);
  lidHinge.add(lidPivot);

  const lidTopGeom = new THREE.BoxGeometry(1.62, 0.22, 1.62);
  const lidTop = new THREE.Mesh(lidTopGeom, obsidianBoxMat);
  lidTop.position.y = 0.11;
  lidPivot.add(lidTop);

  const lidRimGeom = new THREE.BoxGeometry(1.65, 0.04, 1.65);
  const lidRim = new THREE.Mesh(lidRimGeom, goldRibbonMat);
  lidRim.position.y = 0.02;
  lidPivot.add(lidRim);

  const lidRibbonZGeom = new THREE.BoxGeometry(0.22, 0.24, 1.64);
  const lidRibbonXGeom = new THREE.BoxGeometry(1.64, 0.24, 0.22);
  const lidRibbonZ = new THREE.Mesh(lidRibbonZGeom, goldRibbonMat);
  lidRibbonZ.position.y = 0.115;
  const lidRibbonX = new THREE.Mesh(lidRibbonXGeom, goldRibbonMat);
  lidRibbonX.position.y = 0.115;
  lidPivot.add(lidRibbonZ, lidRibbonX);

  // Sculptural Champagne Gold Ribbon Bow on Top of Lid
  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, 0.24, 0);
  lidPivot.add(bowGroup);

  const bowKnotGeom = new THREE.SphereGeometry(0.11, 16, 14);
  const bowKnot = new THREE.Mesh(bowKnotGeom, goldRibbonMat);
  bowKnot.scale.set(1.1, 0.75, 1.1);
  bowGroup.add(bowKnot);

  const bowLoopGeom = new THREE.TorusGeometry(0.24, 0.055, 12, 24);
  const bowLoops: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const loop = new THREE.Mesh(bowLoopGeom, goldRibbonMat);
    loop.position.set(Math.cos(angle) * 0.22, 0.1, Math.sin(angle) * 0.22);
    loop.rotation.y = -angle;
    loop.rotation.z = 0.45;
    loop.scale.set(1.0, 0.65, 0.55);
    bowGroup.add(loop);
    bowLoops.push(loop);
  }

  // Magical Orbital Sparkles + Opening Golden Confetti Burst
  const particleCount = isSoftwareGl ? 60 : 150;
  const pPos = new Float32Array(particleCount * 3);
  const pColor = new Float32Array(particleCount * 3);
  const pVel = new Float32Array(particleCount * 3);
  const goldCol = new THREE.Color('#fde68a');
  const cyanCol = new THREE.Color('#38bdf8');
  const purpleCol = new THREE.Color('#c084fc');

  for (let i = 0; i < particleCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const r = 1.15 + Math.random() * 1.4;
    pPos[i * 3] = Math.cos(theta) * r;
    pPos[i * 3 + 1] = (Math.random() - 0.35) * 2.2;
    pPos[i * 3 + 2] = Math.sin(theta) * r;

    pVel[i * 3] = (Math.random() - 0.5) * 1.8;
    pVel[i * 3 + 1] = 1.6 + Math.random() * 2.8;
    pVel[i * 3 + 2] = (Math.random() - 0.5) * 1.8;

    const palettePick = i % 3 === 0 ? goldCol : i % 3 === 1 ? cyanCol : purpleCol;
    pColor[i * 3] = palettePick.r;
    pColor[i * 3 + 1] = palettePick.g;
    pColor[i * 3 + 2] = palettePick.b;
  }

  const particleGeom = new THREE.BufferGeometry();
  particleGeom.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  particleGeom.setAttribute('color', new THREE.BufferAttribute(pColor, 3));
  const particleMat = new THREE.PointsMaterial({
    size: 0.055,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const magicParticles = new THREE.Points(particleGeom, particleMat);
  scene.add(magicParticles);

  disposables.push(
    floorGeom,
    fbWallGeom,
    lrWallGeom,
    innerCoreGeom,
    vRibbonZGeom,
    vRibbonXGeom,
    baseTrimGeom,
    lidTopGeom,
    lidRimGeom,
    lidRibbonZGeom,
    lidRibbonXGeom,
    bowKnotGeom,
    bowLoopGeom,
    particleGeom,
    particleMat
  );

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // =========================================================================
  // INTERACTIVE STATE & OPENING ANIMATION
  // =========================================================================
  let pointerX = 0;
  let pointerY = 0;
  let opening = false;
  let openElapsed = 0;
  let notifiedOpen = false;
  let burstInitialized = false;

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

    const dt = Math.min(clock.getDelta(), 0.08);
    const t = clock.elapsedTime;

    innerCore.rotation.y = t * 1.1;
    innerCore.rotation.x = t * 0.6;

    if (!opening) {
      // Smooth idle floating + gentle rotation tracking pointer
      boxRoot.position.y = -0.15 + Math.sin(t * 1.6) * 0.08;
      boxRoot.rotation.y = THREE.MathUtils.damp(
        boxRoot.rotation.y,
        t * 0.35 + pointerX * 0.3,
        4.5,
        dt
      );
      boxRoot.rotation.x = THREE.MathUtils.damp(
        boxRoot.rotation.x,
        0.12 + pointerY * 0.14,
        4.5,
        dt
      );
      magicParticles.rotation.y = -t * 0.25;
      treasureLight.intensity = 0.5 + Math.sin(t * 2.5) * 0.15;
    } else {
      openElapsed += dt;

      if (openElapsed < 0.72) {
        // Phase 1: Dramatic anticipation shake!
        const shake = Math.sin(openElapsed * 52) * 0.065;
        boxRoot.position.x = shake;
        boxRoot.position.y = -0.15 + Math.abs(Math.sin(openElapsed * 32)) * 0.05;
        boxRoot.rotation.z = shake * 0.7;
        boxRoot.rotation.y = THREE.MathUtils.damp(boxRoot.rotation.y, 0.32, 8, dt);
        treasureLight.intensity = THREE.MathUtils.lerp(0.6, 2.2, openElapsed / 0.72);
      } else if (openElapsed < 1.38) {
        // Phase 2: Golden ribbon bow unties & side ribbons retract!
        const u = (openElapsed - 0.72) / 0.66;
        boxRoot.position.x = THREE.MathUtils.damp(boxRoot.position.x, 0, 12, dt);
        boxRoot.rotation.z = THREE.MathUtils.damp(boxRoot.rotation.z, 0, 12, dt);

        bowGroup.position.y = 0.24 + u * 0.65;
        bowGroup.rotation.y = u * Math.PI * 1.4;
        const bowFadeScale = Math.max(0.01, 1 - u * 0.92);
        bowGroup.scale.setScalar(bowFadeScale);
        bowLoops.forEach((loop, idx) => {
          loop.rotation.x = u * (idx % 2 === 0 ? 0.9 : -0.9);
        });

        ribbonCrossX.scale.set(1 + u * 0.12, Math.max(0.01, 1 - u), 1 + u * 0.12);
        ribbonCrossZ.scale.set(1 + u * 0.12, Math.max(0.01, 1 - u), 1 + u * 0.12);
        lidRibbonX.scale.setScalar(Math.max(0.01, 1 - u));
        lidRibbonZ.scale.setScalar(Math.max(0.01, 1 - u));
        treasureLight.intensity = 2.6;
      } else {
        // Phase 3: Lid lifts dramatically & golden confetti particles erupt!
        const u = Math.min(1, (openElapsed - 1.38) / 0.9);
        const eased = 1 - Math.pow(1 - u, 3);
        bowGroup.visible = false;
        ribbonCrossX.visible = false;
        ribbonCrossZ.visible = false;
        lidRibbonX.visible = false;
        lidRibbonZ.visible = false;

        lidHinge.rotation.x = -eased * 1.85;
        innerCore.position.y = 0.05 + eased * 0.95;
        innerCore.scale.setScalar(1 + eased * 0.45);
        treasureLight.intensity = 3.2 + eased * 3.8;

        const attr = particleGeom.getAttribute('position') as THREE.BufferAttribute;
        if (!burstInitialized) {
          burstInitialized = true;
          for (let i = 0; i < particleCount; i++) {
            attr.setXYZ(
              i,
              (Math.random() - 0.5) * 0.6,
              0.2 + Math.random() * 0.3,
              (Math.random() - 0.5) * 0.6
            );
          }
        } else {
          for (let i = 0; i < particleCount; i++) {
            const nx = attr.getX(i) + pVel[i * 3] * dt;
            const ny = attr.getY(i) + pVel[i * 3 + 1] * dt;
            const nz = attr.getZ(i) + pVel[i * 3 + 2] * dt;
            pVel[i * 3 + 1] -= dt * 1.4; // subtle gravity arc
            attr.setXYZ(i, nx, ny, nz);
          }
        }
        attr.needsUpdate = true;

        if (u >= 0.98 && !notifiedOpen) {
          notifiedOpen = true;
          options.onOpened?.();
        }
      }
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
    triggerOpen: () => {
      if (opening) return;
      opening = true;
      openElapsed = 0;
    },
    setPointer: (nx, ny) => {
      pointerX = nx;
      pointerY = ny;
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
