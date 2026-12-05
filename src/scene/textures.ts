import * as THREE from 'three';

export interface BrushedGoldTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

export interface PedestalMetalTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createBrushedGoldTextures(maxAnisotropy: number): BrushedGoldTextures {
  const width = 512;
  const height = 512;

  // Color / Albedo map: rich warm gold with subtle anisotropic brushed streaks & darker equatorial depth
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const cCtx = colorCanvas.getContext('2d')!;

  const grad = cCtx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.0, '#ffe394');
  grad.addColorStop(0.28, '#f5be4f');
  grad.addColorStop(0.48, '#c6831e');
  grad.addColorStop(0.52, '#a36510');
  grad.addColorStop(0.72, '#eab142');
  grad.addColorStop(1.0, '#ffdf88');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, width, height);

  // Fine horizontal anisotropic brush striations + subtle meridian shimmer
  for (let y = 0; y < height; y++) {
    const streakAlpha = 0.03 + 0.05 * Math.sin(y * 0.45) * Math.cos(y * 0.13);
    cCtx.fillStyle = streakAlpha > 0 ? `rgba(255, 240, 195, ${streakAlpha})` : `rgba(80, 42, 4, ${-streakAlpha})`;
    cCtx.fillRect(0, y, width, 1);
  }

  for (let i = 0; i < 640; i++) {
    const x = (i * 73) % width;
    const y = (i * 197) % height;
    const w = 40 + (i % 110);
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(255, 244, 210, 0.07)' : 'rgba(110, 65, 8, 0.07)';
    cCtx.fillRect(x, y, w, 1);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  // Roughness map (linear NoColorSpace)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#2d2d2d';
  rCtx.fillRect(0, 0, width, height);

  for (let y = 0; y < height; y++) {
    const v = Math.floor(34 + 28 * (0.5 + 0.5 * Math.sin(y * 0.65 + Math.cos(y * 0.17))));
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(0, y, width, 1);
  }
  // Slightly satin groove band near equator
  const eqGrad = rCtx.createLinearGradient(0, height * 0.45, 0, height * 0.55);
  eqGrad.addColorStop(0, 'rgba(60,60,60,0)');
  eqGrad.addColorStop(0.5, 'rgba(130,130,130,0.65)');
  eqGrad.addColorStop(1, 'rgba(60,60,60,0)');
  rCtx.fillStyle = eqGrad;
  rCtx.fillRect(0, height * 0.44, width, height * 0.12);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAnisotropy;

  // Bump map for subtle machined gold striations and meridian fluting
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, width, height);

  for (let x = 0; x < width; x++) {
    const wave = 128 + 18 * Math.sin((x / width) * Math.PI * 16);
    bCtx.fillStyle = `rgb(${wave},${wave},${wave})`;
    bCtx.fillRect(x, 0, 1, height);
  }
  for (let y = 0; y < height; y += 2) {
    const groove = 128 + 10 * Math.sin(y * 0.8);
    bCtx.fillStyle = `rgba(${groove},${groove},${groove},0.35)`;
    bCtx.fillRect(0, y, width, 1);
  }

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAnisotropy;

  return {
    map,
    roughnessMap,
    bumpMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

export function createPedestalMetalTextures(maxAnisotropy: number): PedestalMetalTextures {
  const size = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const baseGrad = cCtx.createLinearGradient(0, 0, size, size);
  baseGrad.addColorStop(0, '#0a1422');
  baseGrad.addColorStop(0.5, '#112136');
  baseGrad.addColorStop(1, '#08101c');
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const lum = Math.sin(y * 0.7) * 0.5 + 0.5;
    cCtx.fillStyle = `rgba(120, 175, 220, ${0.02 + lum * 0.03})`;
    cCtx.fillRect(0, y, size, 1);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#383838';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const v = Math.floor(42 + 26 * (0.5 + 0.5 * Math.sin(y * 0.55)));
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(0, y, size, 1);
  }

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAnisotropy;

  return {
    map,
    roughnessMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
    },
  };
}
