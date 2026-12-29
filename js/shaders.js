import * as THREE from '../vendor/three/three.module.js';

/**
 * Generates a procedural metallic micro-flake normal map for automotive clearcoat paint.
 */
function makeFlakeNormalMap() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Neutral normal base (128, 128, 255)
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const nx = 100 + Math.floor(Math.random() * 56);
    const ny = 100 + Math.floor(Math.random() * 56);
    ctx.fillStyle = `rgb(${nx},${ny},245)`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

let sharedFlakeNormal = null;

/**
 * 1. Clearcoat Flake Shader (MeshPhysicalMaterial + metallic micro-flake normal map)
 */
export function createClearcoatFlakeMaterial(colorHex) {
  if (!sharedFlakeNormal) sharedFlakeNormal = makeFlakeNormalMap();

  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.65,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 1.0,
    normalMap: sharedFlakeNormal,
    normalScale: new THREE.Vector2(0.16, 0.16),
    envMapIntensity: 1.25
  });
}

/**
 * 2. Dynamic Reflections CubeCamera + Interactive Ripple Street Puddle
 */
export function createDynamicReflections(scene) {
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter
  });
  const cubeCamera = new THREE.CubeCamera(0.25, 190, cubeRT);
  cubeCamera.position.set(0, 1.1, 0);
  scene.add(cubeCamera);

  const puddleGeo = new THREE.CircleGeometry(5.6, 48);
  const puddleMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uEnvMap: { value: cubeRT.texture },
      uTime: { value: 0 },
      uRippleCenter: { value: new THREE.Vector2(0, 0) },
      uRippleStrength: { value: 0 }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform samplerCube uEnvMap;
      uniform float uTime;
      uniform vec2 uRippleCenter;
      uniform float uRippleStrength;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float r = length(centered);
        // Organic irregular puddle edge
        float edgeNoise = sin(centered.x * 5.0) * 0.06 + cos(centered.y * 6.0) * 0.06;
        float alpha = smoothstep(0.96, 0.72, r + edgeNoise);
        if (alpha < 0.02) discard;

        // Ambient wind micro-ripples + interactive footstep ripple
        float wave = sin(vWorldPos.x * 4.5 + uTime * 2.6) * cos(vWorldPos.z * 4.5 - uTime * 2.1) * 0.025;
        float dPlayer = length(vWorldPos.xz - uRippleCenter);
        float playerWave = sin(dPlayer * 10.0 - uTime * 14.0) * exp(-dPlayer * 0.75) * uRippleStrength * 0.14;

        vec3 normal = normalize(vec3(wave + playerWave, 1.0, wave - playerWave));
        vec3 viewDir = normalize(vWorldPos - cameraPosition);
        vec3 reflDir = reflect(viewDir, normal);
        vec3 envCol = textureCube(uEnvMap, reflDir).rgb;

        float fresnel = pow(1.0 - max(dot(-viewDir, normal), 0.0), 3.0);
        vec3 waterTint = mix(vec3(0.08, 0.13, 0.18), envCol * 1.15, clamp(0.38 + fresnel * 0.62, 0.0, 1.0));
        gl_FragColor = vec4(waterTint, alpha * 0.88);
      }
    `
  });

  const puddle = new THREE.Mesh(puddleGeo, puddleMat);
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(0, 0.035, 0);
  scene.add(puddle);

  return {
    cubeCamera,
    envTexture: cubeRT.texture,
    puddle,
    puddleMat
  };
}

/**
 * 3. Leaf Translucency Shader (Subsurface backlit glow toward sunlight)
 */
export function createTranslucentLeafMaterial(colorHex, sunDirection) {
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.72,
    metalness: 0.02
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = { value: sunDirection.clone().normalize() };
    shader.uniforms.uTransColor = { value: new THREE.Color(0x9eff52) };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vLeafWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vLeafWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform vec3 uSunDir;
         uniform vec3 uTransColor;
         varying vec3 vLeafWorldPos;`
      )
      .replace(
        '#include <dithering_fragment>',
        `
         vec3 lView = normalize(cameraPosition - vLeafWorldPos);
         float backLit = pow(clamp(dot(-lView, uSunDir), 0.0, 1.0), 2.5);
         float rimLight = pow(1.0 - abs(dot(normalize(vNormal), lView)), 2.0);
         gl_FragColor.rgb += uTransColor * (backLit * 0.48 + rimLight * 0.14);
         #include <dithering_fragment>
        `
      );
  };

  return mat;
}

/**
 * 4. Volumetric Golden-Hour God Rays streaming from the sun
 */
export function createGodRays(scene, sunPos) {
  const group = new THREE.Group();

  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xffe194) }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;

      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vViewPos);
        float edgeFade = pow(abs(dot(n, v)), 1.6);
        float verticalFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float shimmer = 0.85 + 0.15 * sin(vUv.x * 18.0 + uTime * 1.1);
        float alpha = edgeFade * verticalFade * shimmer * 0.11;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });

  const targetPoints = [
    new THREE.Vector3(-22, 0, -18),
    new THREE.Vector3(6, 0, -8),
    new THREE.Vector3(24, 0, 12),
    new THREE.Vector3(-12, 0, 22)
  ];

  const up = new THREE.Vector3(0, 1, 0);
  for (const tp of targetPoints) {
    const dir = new THREE.Vector3().subVectors(sunPos, tp);
    const len = dir.length();
    const beamGeo = new THREE.ConeGeometry(8.5, len, 18, 1, true);
    const beam = new THREE.Mesh(beamGeo, rayMat);
    const mid = new THREE.Vector3().addVectors(sunPos, tp).multiplyScalar(0.5);
    beam.position.copy(mid);
    beam.quaternion.setFromUnitVectors(up, dir.clone().normalize());
    group.add(beam);
  }

  scene.add(group);
  return { group, rayMat };
}
