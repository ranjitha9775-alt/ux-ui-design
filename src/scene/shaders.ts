import * as THREE from 'three';

const NOISE_GLSL = /* glsl */ `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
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
      v += a * valueNoise(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }
`;

export function createBackdropSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldDir;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldDir;

      ${NOISE_GLSL}

      void main() {
        vec3 dir = normalize(vWorldDir);
        // Deep cosmic obsidian base
        vec3 colDeep = vec3(0.006, 0.014, 0.032);
        vec3 colNavy = vec3(0.012, 0.045, 0.082);
        vec3 colTeal = vec3(0.025, 0.175, 0.235);
        vec3 colViolet = vec3(0.065, 0.025, 0.145);

        // Top-center teal volumetric glow matching reference image
        float topCenter = smoothstep(-0.15, 0.85, dir.y) * exp(-pow((dir.x - 0.06) * 1.9, 2.0));
        // Subtle horizon-right cyan/violet aura behind hero orb
        float rightAura = exp(-pow((dir.x - 0.38) * 2.2, 2.0) - pow((dir.y + 0.12) * 2.4, 2.0));
        // Soft left deep-blue nebula drift
        float n = fbm(vec2(dir.x * 2.6 + uTime * 0.015, dir.y * 2.6 - uTime * 0.01));

        vec3 col = mix(colDeep, colNavy, smoothstep(-0.6, 0.7, dir.y));
        col += colTeal * topCenter * 0.85;
        col += colViolet * (rightAura * 0.48 + n * 0.18 * smoothstep(-0.4, 0.5, -dir.x));
        col += vec3(0.02, 0.11, 0.16) * n * topCenter * 0.55;

        // Subtle dark vignette at extreme bottom
        col *= smoothstep(-0.95, -0.15, dir.y) * 0.45 + 0.55;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

export function createVolumetricRayMaterial(tintHex: number, opacity: number, phaseOffset: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(tintHex) },
      uOpacity: { value: opacity },
      uPhase: { value: phaseOffset },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uPhase;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      ${NOISE_GLSL}

      void main() {
        vec3 viewDir = normalize(vViewPos);
        float edgeSoft = pow(abs(dot(normalize(vNormalView), viewDir)), 1.6);

        // Vertical fade from bright top down to soft diffuse bottom
        float vertFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.18, 1.0 - vUv.y);
        float topPeak = pow(vUv.y, 1.35);

        // Animated light-shaft streaks
        float streak1 = sin(vUv.x * 28.0 + uTime * 0.35 + uPhase) * 0.5 + 0.5;
        float streak2 = fbm(vec2(vUv.x * 9.0 - uTime * 0.08 + uPhase, vUv.y * 2.2 + uTime * 0.04));
        float rays = mix(0.45, 1.0, streak1 * 0.45 + streak2 * 0.75);

        float alpha = uOpacity * edgeSoft * vertFade * (0.4 + 0.6 * topPeak) * rays;
        gl_FragColor = vec4(uColor * (0.9 + 0.45 * topPeak), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function createGlassCausticShellMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCyanColor: { value: new THREE.Color('#67e8f9') },
      uGoldColor: { value: new THREE.Color('#fbbf24') },
      uVioletColor: { value: new THREE.Color('#818cf8') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vUv = uv;
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCyanColor;
      uniform vec3 uGoldColor;
      uniform vec3 uVioletColor;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      ${NOISE_GLSL}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.6);

        // Flowing internal curved light reflections across glass surface
        float angle = atan(vLocalPos.z, vLocalPos.x);
        float swirlA = sin(angle * 2.0 + vLocalPos.y * 3.8 - uTime * 0.75);
        float swirlB = cos(angle * 3.0 - vLocalPos.y * 4.4 + uTime * 0.55);
        float causticNoise = fbm(vec2(angle * 1.4 + uTime * 0.14, vLocalPos.y * 2.2 - uTime * 0.12));

        float arcHighlight = smoothstep(0.45, 0.96, swirlA * 0.5 + 0.5) * pow(1.0 - ndotv, 1.4);
        float secondaryArc = smoothstep(0.55, 0.98, swirlB * 0.5 + 0.5) * causticNoise;

        // Upper-left cool cyan reflection, lower-right warm gold & violet bounce
        float topLeftBias = smoothstep(-0.3, 0.75, N.y - N.x * 0.45);
        float bottomRightBias = smoothstep(-0.2, 0.8, -N.y + N.x * 0.4);

        vec3 rimCol = mix(uVioletColor, uCyanColor, topLeftBias);
        rimCol = mix(rimCol, uGoldColor, bottomRightBias * 0.72);

        vec3 sweepCol = mix(uCyanColor, uGoldColor, bottomRightBias * 0.8 + 0.15 * sin(uTime * 0.5));
        vec3 color = rimCol * fresnel * 1.25 + sweepCol * (arcHighlight * 0.65 + secondaryArc * 0.35);

        float alpha = clamp(fresnel * 0.65 + arcHighlight * 0.32 + secondaryArc * 0.18, 0.0, 0.85);
        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

export function createPurpleEnergyRingMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uInnerColor: { value: new THREE.Color('#c084fc') },
      uOuterColor: { value: new THREE.Color('#4f46e5') },
      uAccentCyan: { value: new THREE.Color('#38bdf8') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vLocalPos;
      void main() {
        vUv = uv;
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uInnerColor;
      uniform vec3 uOuterColor;
      uniform vec3 uAccentCyan;
      varying vec2 vUv;
      varying vec3 vLocalPos;

      ${NOISE_GLSL}

      void main() {
        float r = length(vLocalPos.xy);
        // Ring radial normalized 0..1 across tube/band
        float radialBand = sin(vUv.y * 3.14159265);
        float coreLine = pow(radialBand, 2.2);
        float outerHalo = pow(radialBand, 0.75) * 0.45;

        float angle = atan(vLocalPos.y, vLocalPos.x);
        // Plasma waves flowing around the ring
        float flow1 = fbm(vec2(angle * 3.0 + uTime * 0.9, vUv.y * 4.0));
        float flow2 = sin(angle * 5.0 + uTime * 1.6) * 0.5 + 0.5;
        float energyFilaments = smoothstep(0.28, 0.92, flow1 * 0.75 + flow2 * 0.35);

        vec3 col = mix(uOuterColor, uInnerColor, coreLine);
        col = mix(col, uAccentCyan, pow(flow2, 3.0) * 0.28 * coreLine);

        float alpha = (coreLine * (0.42 + 0.58 * energyFilaments) + outerHalo * 0.35) * 0.78;
        gl_FragColor = vec4(col * (1.1 + 0.65 * energyFilaments), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function createEnergyWaveRibbonMaterial(
  colorAHex: number,
  colorBHex: number,
  speed: number,
  phaseOffset: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorAHex) },
      uColorB: { value: new THREE.Color(colorBHex) },
      uSpeed: { value: speed },
      uPhase: { value: phaseOffset },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpeed;
      uniform float uPhase;
      varying vec2 vUv;
      varying float vWave;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float t = uTime * uSpeed + uPhase;
        float w1 = sin(uv.x * 8.0 - t) * 0.14;
        float w2 = cos(uv.x * 13.0 + t * 0.7) * 0.06;
        pos.y += (w1 + w2) * sin(uv.x * 3.14159265);
        pos.z += cos(uv.x * 6.0 - t * 0.85) * 0.1 * sin(uv.x * 3.14159265);
        vWave = w1 + w2;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uSpeed;
      uniform float uPhase;
      varying vec2 vUv;
      varying float vWave;

      ${NOISE_GLSL}

      void main() {
        float t = uTime * uSpeed + uPhase;
        // Soft taper at ends and edges
        float endFade = pow(sin(vUv.x * 3.14159265), 1.35);
        float widthFade = pow(sin(vUv.y * 3.14159265), 1.8);

        // Flowing internal plasma strands
        float strand = sin(vUv.y * 14.0 + sin(vUv.x * 10.0 - t * 1.4) * 1.8 - t) * 0.5 + 0.5;
        float n = fbm(vec2(vUv.x * 6.0 - t * 0.55, vUv.y * 3.0 + t * 0.2));
        float pulse = smoothstep(0.2, 0.95, strand * 0.55 + n * 0.65);

        vec3 col = mix(uColorA, uColorB, 0.5 + 0.5 * sin(vUv.x * 5.0 - t * 0.8 + n * 2.0));
        col *= 0.85 + 0.95 * pulse;

        float alpha = endFade * widthFade * (0.2 + 0.55 * pulse) * 0.65;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function createGoldenParticleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute float aWarmth;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vWarmth;
      varying float vPhase;

      void main() {
        vWarmth = aWarmth;
        vPhase = aPhase;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float twinkle = 0.65 + 0.35 * sin(uTime * 1.7 + aPhase * 6.2831);
        vAlpha = twinkle;
        gl_PointSize = aSize * uPixelRatio * (260.0 / max(1.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vWarmth;
      varying float vPhase;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;

        // Soft glowing bokeh core + delicate outer halo
        float core = exp(-d * d * 28.0);
        float bokehRing = smoothstep(0.48, 0.2, d) * 0.38;
        float glow = core + bokehRing;

        vec3 goldBright = vec3(1.0, 0.86, 0.52);
        vec3 amberDeep = vec3(0.98, 0.65, 0.18);
        vec3 paleCyan = vec3(0.58, 0.92, 1.0);

        vec3 col = mix(amberDeep, goldBright, vWarmth);
        // Small fraction of cool cyan atmospheric motes matching top rays
        if (vWarmth < 0.14) {
          col = mix(paleCyan, goldBright, vWarmth / 0.14);
        }

        gl_FragColor = vec4(col, glow * vAlpha * 0.85);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}
