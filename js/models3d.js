import * as THREE from '../vendor/three/three.module.js';
import {
  createClearcoatFlakeMaterial,
  createDynamicReflections,
  createTranslucentLeafMaterial,
  createGodRays
} from './shaders.js';

function configureTex(tex, repeatX = 1, repeatY = 1, anisotropy = 8, isColor = true) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function makeTextSprite(text, color = '#ffffff', size = 44, scale = 1.6) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.font = `900 ${size}px "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(8, 10, 20, 0.92)';
  ctx.strokeText(text, 256, 64);
  ctx.fillStyle = color;
  ctx.fillText(text, 256, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale * 3.4, scale * 0.85, 1);
  return sprite;
}

function makeAsphaltTextures(anisotropy) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = 512;
  bumpC.height = 512;
  const bctx = bumpC.getContext('2d');

  const grad = ctx.createRadialGradient(512, 512, 80, 512, 512, 720);
  grad.addColorStop(0, '#32363e');
  grad.addColorStop(1, '#262930');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 20000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const v = 32 + Math.floor(Math.random() * 38);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.55)`;
    ctx.fillRect(x, y, 2.2, 2.2);
  }
  for (let i = 0; i < 9000; i++) {
    const bx = Math.random() * 512;
    const by = Math.random() * 512;
    const bv = 90 + Math.floor(Math.random() * 75);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(bx, by, 2, 2);
  }

  // Worn tire tracks & weathered crack seams
  ctx.fillStyle = 'rgba(16, 18, 22, 0.24)';
  ctx.fillRect(190, 0, 82, 1024);
  ctx.fillRect(752, 0, 82, 1024);

  ctx.strokeStyle = 'rgba(15, 17, 20, 0.65)';
  ctx.lineWidth = 2.5;
  for (let k = 0; k < 5; k++) {
    let sx = Math.random() * 1024;
    let sy = Math.random() * 1024;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    for (let s = 0; s < 4; s++) {
      sx += (Math.random() - 0.5) * 90;
      sy += 35 + Math.random() * 60;
      ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }

  return {
    map: configureTex(new THREE.CanvasTexture(c), 12, 12, anisotropy, true),
    bumpMap: configureTex(new THREE.CanvasTexture(bumpC), 12, 12, anisotropy, false)
  };
}

function makeConcreteTextures(anisotropy, repeatX = 10, repeatY = 10, baseRgb = [174, 179, 186]) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const d = Math.floor((Math.random() - 0.5) * 28);
    ctx.fillStyle = `rgba(${baseRgb[0] + d},${baseRgb[1] + d},${baseRgb[2] + d},0.48)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2.5, 2.5);
  }

  ctx.strokeStyle = 'rgba(84, 88, 96, 0.72)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 508);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  const map = configureTex(new THREE.CanvasTexture(c), repeatX, repeatY, anisotropy, true);
  return { map, bumpMap: map };
}

function makeGrassTexture(anisotropy) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#43893b';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 9500; i++) {
    const g = 105 + Math.floor(Math.random() * 68);
    ctx.fillStyle = `rgba(52, ${g}, 46, 0.55)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2.5, 6);
  }
  return configureTex(new THREE.CanvasTexture(c), 4, 4, anisotropy, true);
}

function makeBarkTexture(anisotropy) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5e3c20';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 7) {
    ctx.fillStyle = Math.random() < 0.5 ? '#462b16' : '#734b2a';
    ctx.fillRect(x, 0, 3 + Math.random() * 3, 256);
  }
  return configureTex(new THREE.CanvasTexture(c), 2, 2, anisotropy, true);
}

function makeCorrugatedMetalTexture(colorHex, anisotropy) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(x + 6, 0, 4, 256);
  }
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = 'rgba(90, 45, 20, 0.22)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  return configureTex(new THREE.CanvasTexture(c), 2, 1, anisotropy, true);
}

function makeBrickTextures(baseColor, mortarColor, anisotropy) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = mortarColor;
  ctx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 8;
  const rh = 512 / rows;
  const cw = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      ctx.fillStyle = baseColor;
      ctx.fillRect(col * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(col * cw + offset + 2, r * rh + 2, cw - 4, 3);
    }
  }

  for (let wy = 40; wy < 470; wy += 128) {
    for (let wx = 44; wx < 470; wx += 128) {
      const lit = Math.random() < 0.52;
      ctx.fillStyle = '#242933';
      ctx.fillRect(wx - 4, wy - 4, 68, 84);
      const wg = ctx.createLinearGradient(wx, wy, wx + 60, wy + 76);
      if (lit) {
        wg.addColorStop(0, '#fff0b8');
        wg.addColorStop(1, '#e6b85c');
      } else {
        wg.addColorStop(0, '#6c91b5');
        wg.addColorStop(1, '#314459');
      }
      ctx.fillStyle = wg;
      ctx.fillRect(wx, wy, 60, 76);

      ctx.fillStyle = '#242933';
      ctx.fillRect(wx + 28, wy, 4, 76);
      ctx.fillRect(wx, wy + 36, 60, 4);
    }
  }

  const tex = configureTex(new THREE.CanvasTexture(c), 2, 2, anisotropy, true);
  return { map: tex, bumpMap: tex };
}

function makeSkyDome() {
  const skyGeo = new THREE.SphereGeometry(170, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x286ec2) },
      midColor: { value: new THREE.Color(0x88c7ee) },
      horizonColor: { value: new THREE.Color(0xf8d7aa) }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.26, h));
        col = mix(col, topColor, smoothstep(0.26, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

function makeBillboard(title, subtitle, accent, anisotropy) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#1e2330');
  g.addColorStop(1, '#12151f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 18;
  ctx.strokeRect(14, 14, 996, 484);

  ctx.fillStyle = accent;
  ctx.font = '900 84px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 512, 220);

  ctx.fillStyle = '#f5f6fa';
  ctx.font = '700 46px "Segoe UI", sans-serif';
  ctx.fillText(subtitle, 512, 336);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(13, 6),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
  );
}

function buildParkedCar(colorHex, isTaxi = false, setupMat = () => {}, envTexture = null) {
  const g = new THREE.Group();

  // Clearcoat Flake Shader material!
  const paintMat = createClearcoatFlakeMaterial(colorHex);
  if (envTexture) paintMat.envMap = envTexture;
  setupMat(paintMat);

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.82, 4.75), paintMat);
  body.position.y = 0.72;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x20232a, roughness: 0.65 });
  setupMat(bumperMat);
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.28, 0.24), bumperMat);
  frontBumper.position.set(0, 0.44, 2.38);
  const rearBumper = frontBumper.clone();
  rearBumper.position.z = -2.38;
  g.add(frontBumper, rearBumper);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.74, 2.45), paintMat);
  cabin.position.set(0, 1.48, -0.15);
  cabin.castShadow = true;
  g.add(cabin);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x2b3e54,
    roughness: 0.06,
    metalness: 0.82,
    clearcoat: 1.0,
    envMap: envTexture
  });
  setupMat(glassMat);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.11, 0.56, 2.15), glassMat);
  glass.position.set(0, 1.5, -0.15);
  g.add(glass);

  const mirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.18), paintMat);
  mirrorL.position.set(-1.26, 1.24, 0.78);
  const mirrorR = mirrorL.clone();
  mirrorR.position.x = 1.26;
  g.add(mirrorL, mirrorR);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d6de, metalness: 0.85, roughness: 0.22 });
  setupMat(tireMat);
  setupMat(rimMat);
  const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 18);
  const rimGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.32, 12);
  [
    [-1.18, 0.42, 1.42],
    [1.18, 0.42, 1.42],
    [-1.18, 0.42, -1.42],
    [1.18, 0.42, -1.42]
  ].forEach(([wx, wy, wz]) => {
    const t = new THREE.Mesh(tireGeo, tireMat);
    t.rotation.z = Math.PI / 2;
    t.position.set(wx, wy, wz);
    const r = new THREE.Mesh(rimGeo, rimMat);
    r.rotation.z = Math.PI / 2;
    r.position.set(wx, wy, wz);
    g.add(t, r);
  });

  const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff3b8 });
  const tlMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
  [-0.78, 0.78].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.08), hlMat);
    hl.position.set(lx, 0.76, 2.38);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.08), tlMat);
    tl.position.set(lx, 0.78, -2.38);
    g.add(hl, tl);
  });

  if (isTaxi) {
    const topper = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.24, 0.35),
      new THREE.MeshBasicMaterial({ color: 0xffe46b })
    );
    topper.position.set(0, 1.97, -0.1);
    g.add(topper);
  }

  return g;
}

function buildTree(barkMat, leafMatA, leafMatB) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 3.5, 12), barkMat);
  trunk.position.y = 1.75;
  trunk.castShadow = true;
  g.add(trunk);

  const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.9, 14, 12), leafMatA);
  c1.position.y = 4.2;
  c1.scale.y = 0.85;
  c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.38, 12, 10), leafMatB);
  c2.position.set(0.75, 3.6, 0.45);
  c2.castShadow = true;
  const c3 = new THREE.Mesh(new THREE.SphereGeometry(1.28, 12, 10), leafMatA);
  c3.position.set(-0.7, 3.75, -0.4);
  c3.castShadow = true;
  g.add(c1, c2, c3);
  return g;
}

function buildHydrant(setupMat) {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd9342b, roughness: 0.32, metalness: 0.35 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xc2c8d1, metalness: 0.75, roughness: 0.25 });
  setupMat(redMat);
  setupMat(silverMat);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.9, 12), redMat);
  body.position.y = 0.45;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 8), redMat);
  cap.position.y = 0.9;
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.56, 8), silverMat);
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.y = 0.6;
  g.add(body, cap, nozzle);
  return g;
}

function buildTrafficCone(setupMat) {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.85 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.4 });
  setupMat(baseMat);
  setupMat(coneMat);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), baseMat);
  base.position.y = 0.04;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 12), coneMat);
  cone.position.y = 0.42;
  const stripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.145, 0.18, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  stripe.position.y = 0.45;
  g.add(base, cone, stripe);
  return g;
}

function buildBurningBarrel(metalMat) {
  const g = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.5, 1.15, 14), metalMat);
  drum.position.y = 0.58;
  drum.castShadow = true;
  const embers = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 14),
    new THREE.MeshBasicMaterial({ color: 0xff6a1a })
  );
  embers.rotation.x = -Math.PI / 2;
  embers.position.y = 1.16;
  const fireCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.68, 8),
    new THREE.MeshBasicMaterial({ color: 0xffc13b, transparent: true, opacity: 0.85 })
  );
  fireCore.position.y = 1.45;
  g.add(drum, embers, fireCore);
  return { group: g, fireCore };
}

function buildStreetLamp(setupMat) {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2b313a, metalness: 0.7, roughness: 0.32 });
  setupMat(poleMat);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 6.4, 12), poleMat);
  pole.position.y = 3.2;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.13, 0.14), poleMat);
  arm.position.set(0.75, 6.3, 0);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe8a3 })
  );
  bulb.position.set(1.4, 6.14, 0);
  g.add(pole, arm, bulb);
  return g;
}

export function createArena3D(scene, anisotropy = 8, setupMat = () => {}) {
  const arenaHalf = 46;
  const sunPos = new THREE.Vector3(56, 48, -58);
  const sunDir = sunPos.clone().normalize();

  scene.add(makeSkyDome());

  const hemi = new THREE.HemisphereLight(0xaad8ff, 0x695e50, 1.05);
  scene.add(hemi);

  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(8.5, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff0b8 })
  );
  sunDisc.position.copy(sunPos).multiplyScalar(1.35);
  sunDisc.lookAt(0, 0, 0);
  scene.add(sunDisc);

  // Volumetric God Rays!
  const godRays = createGodRays(scene, sunPos);

  // Dynamic CubeCamera Reflections + Interactive Street Ripple Puddle!
  const reflections = createDynamicReflections(scene);

  // Clouds
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  setupMat(cloudMat);
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    for (let b = 0; b < 4; b++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(2.6 + Math.random() * 2.0, 14, 12), cloudMat);
      puff.position.set(b * 2.3 - 3.2, Math.random() * 0.7, (Math.random() - 0.5) * 1.6);
      puff.scale.y = 0.55;
      cg.add(puff);
    }
    cg.position.set((Math.random() * 2 - 1) * 80, 26 + Math.random() * 14, (Math.random() * 2 - 1) * 80);
    scene.add(cg);
  }

  const discoLight = new THREE.PointLight(0xffdf9e, 0.55, 75);
  discoLight.position.set(0, 14, 0);
  scene.add(discoLight);

  // High-Res Asphalt Road with bump map
  const asphalt = makeAsphaltTextures(anisotropy);
  const floorMat = new THREE.MeshStandardMaterial({
    map: asphalt.map,
    bumpMap: asphalt.bumpMap,
    bumpScale: 0.04,
    roughness: 0.84,
    metalness: 0.06
  });
  setupMat(floorMat);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(arenaHalf * 2.3, arenaHalf * 2.3), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Road dashes & crosswalks
  const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xf5c531 });
  for (let t = -40; t <= 40; t += 6) {
    if (Math.abs(t) < 10) continue;
    const dashNS = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 3.2), yellowLineMat);
    dashNS.rotation.x = -Math.PI / 2;
    dashNS.position.set(0, 0.025, t);
    scene.add(dashNS);

    const dashEW = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.32), yellowLineMat);
    dashEW.rotation.x = -Math.PI / 2;
    dashEW.position.set(t, 0.025, 0);
    scene.add(dashEW);
  }

  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xedf0f5 });
  for (let s = -8; s <= 8; s += 2.2) {
    const cw1 = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 3.4), whiteMat);
    cw1.rotation.x = -Math.PI / 2;
    cw1.position.set(s, 0.025, -11.5);
    const cw2 = cw1.clone();
    cw2.position.z = 11.5;
    const cw3 = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.1), whiteMat);
    cw3.rotation.x = -Math.PI / 2;
    cw3.position.set(-11.5, 0.025, s);
    const cw4 = cw3.clone();
    cw4.position.x = 11.5;
    scene.add(cw1, cw2, cw3, cw4);
  }

  // Sidewalks, Grass, Translucent Trees, Lamps, Hydrants & Burning Barrels
  const sidewalkTex = makeConcreteTextures(anisotropy, 10, 10, [174, 179, 186]);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex.map,
    bumpMap: sidewalkTex.bumpMap,
    bumpScale: 0.02,
    roughness: 0.85
  });
  setupMat(sidewalkMat);

  const grassMat = new THREE.MeshStandardMaterial({
    map: makeGrassTexture(anisotropy),
    roughness: 0.92
  });
  setupMat(grassMat);

  const barkMat = new THREE.MeshStandardMaterial({
    map: makeBarkTexture(anisotropy),
    roughness: 0.95
  });
  setupMat(barkMat);

  // Leaf Translucency Shader Materials!
  const leafMatA = createTranslucentLeafMaterial(0x3b8a3e, sunDir);
  const leafMatB = createTranslucentLeafMaterial(0x4ca64f, sunDir);
  setupMat(leafMatA);
  setupMat(leafMatB);

  const barrelMat = new THREE.MeshStandardMaterial({
    map: makeCorrugatedMetalTexture('#4d3b32', anisotropy),
    roughness: 0.65,
    metalness: 0.5
  });
  setupMat(barrelMat);
  const fireBarrels = [];

  const corners = [
    { x: -30, z: -30 },
    { x: 30, z: -30 },
    { x: -30, z: 30 },
    { x: 30, z: 30 }
  ];
  for (const c of corners) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(32, 0.24, 32), sidewalkMat);
    walk.position.set(c.x, 0.12, c.z);
    walk.receiveShadow = true;
    scene.add(walk);

    const lawn = new THREE.Mesh(new THREE.BoxGeometry(16, 0.28, 16), grassMat);
    lawn.position.set(c.x + (c.x < 0 ? -3 : 3), 0.14, c.z + (c.z < 0 ? -3 : 3));
    lawn.receiveShadow = true;
    scene.add(lawn);

    const tree = buildTree(barkMat, leafMatA, leafMatB);
    tree.position.set(c.x + (c.x < 0 ? -4 : 4), 0.25, c.z + (c.z < 0 ? -4 : 4));
    scene.add(tree);

    const lamp = buildStreetLamp(setupMat);
    lamp.position.set(c.x + (c.x < 0 ? 13.5 : -13.5), 0.24, c.z + (c.z < 0 ? 13.5 : -13.5));
    scene.add(lamp);

    const hydrant = buildHydrant(setupMat);
    hydrant.position.set(c.x + (c.x < 0 ? 11 : -11), 0.24, c.z + (c.z < 0 ? 13 : -13));
    scene.add(hydrant);

    const barrel = buildBurningBarrel(barrelMat);
    barrel.group.position.set(c.x + (c.x < 0 ? 13 : -13), 0.24, c.z + (c.z < 0 ? 9.5 : -9.5));
    scene.add(barrel.group);
    fireBarrels.push(barrel);
  }

  // City Buildings
  const buildingPalette = [
    ['#a64d3c', '#7a6f68'],
    ['#8d7c6b', '#5d554c'],
    ['#54697d', '#3e4854'],
    ['#b38659', '#6e6056']
  ];
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x626770, roughness: 0.85 });
  setupMat(roofMat);

  const buildingSpecs = [
    { x: -32, z: -53, w: 20, h: 18, d: 12 },
    { x: -10, z: -54, w: 18, h: 24, d: 12 },
    { x: 14, z: -53, w: 22, h: 16, d: 12 },
    { x: 36, z: -54, w: 18, h: 22, d: 12 },
    { x: -34, z: 53, w: 22, h: 20, d: 12 },
    { x: -10, z: 54, w: 18, h: 15, d: 12 },
    { x: 14, z: 53, w: 20, h: 26, d: 12 },
    { x: 36, z: 54, w: 18, h: 17, d: 12 },
    { x: -53, z: -28, w: 12, h: 21, d: 22 },
    { x: -54, z: 0, w: 12, h: 17, d: 20 },
    { x: -53, z: 28, w: 12, h: 24, d: 22 },
    { x: 53, z: -28, w: 12, h: 19, d: 22 },
    { x: 54, z: 0, w: 12, h: 25, d: 20 },
    { x: 53, z: 28, w: 12, h: 16, d: 22 }
  ];

  buildingSpecs.forEach((b, idx) => {
    const [brick, mortar] = buildingPalette[idx % buildingPalette.length];
    const bt = makeBrickTextures(brick, mortar, anisotropy);
    const bMat = new THREE.MeshStandardMaterial({
      map: bt.map,
      bumpMap: bt.bumpMap,
      bumpScale: 0.03,
      roughness: 0.72
    });
    setupMat(bMat);
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), bMat);
    bMesh.position.set(b.x, b.h / 2, b.z);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    scene.add(bMesh);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.5, 0.5, b.d + 0.5), roofMat);
    roof.position.set(b.x, b.h + 0.25, b.z);
    scene.add(roof);
  });

  // Concrete Jersey Barriers
  const barrierTex = makeConcreteTextures(anisotropy, 6, 1, [142, 147, 155]);
  const barrierMat = new THREE.MeshStandardMaterial({
    map: barrierTex.map,
    bumpMap: barrierTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.9
  });
  setupMat(barrierMat);
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf4a020 });
  const sideBarriers = [
    { x: 0, z: -arenaHalf, w: arenaHalf * 2, d: 1.3 },
    { x: 0, z: arenaHalf, w: arenaHalf * 2, d: 1.3 },
    { x: -arenaHalf, z: 0, w: 1.3, d: arenaHalf * 2 },
    { x: arenaHalf, z: 0, w: 1.3, d: arenaHalf * 2 }
  ];
  for (const sb of sideBarriers) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(sb.w, 1.4, sb.d), barrierMat);
    bar.position.set(sb.x, 0.7, sb.z);
    bar.receiveShadow = true;
    scene.add(bar);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(sb.w, 0.18, sb.d + 0.06), stripeMat);
    stripe.position.set(sb.x, 1.3, sb.z);
    scene.add(stripe);
  }

  // Obstacles: Clearcoat-flake Cars, Taxi, Concrete Roadblocks & Corrugated Dumpsters
  const obstacles = [];
  const cars = [
    { x: -16, z: -15, ry: 0.2, color: 0xd94136, taxi: false },
    { x: 16, z: 15, ry: -0.25, color: 0xf2be22, taxi: true },
    { x: 16, z: -16, ry: 1.55, color: 0x3569c9, taxi: false },
    { x: -16, z: 16, ry: 1.45, color: 0x3d995b, taxi: false }
  ];
  for (const car of cars) {
    const mesh = buildParkedCar(car.color, car.taxi, setupMat, reflections.envTexture);
    mesh.position.set(car.x, 0, car.z);
    mesh.rotation.y = car.ry;
    scene.add(mesh);

    const isRotated = Math.abs(Math.sin(car.ry)) > 0.6;
    obstacles.push({
      x: car.x,
      z: car.z,
      halfW: isRotated ? 2.4 : 1.3,
      halfD: isRotated ? 1.3 : 2.4,
      height: 1.9
    });
  }

  const roadblockMat = new THREE.MeshStandardMaterial({
    map: makeConcreteTextures(anisotropy, 2, 1, [154, 160, 168]).map,
    roughness: 0.85
  });
  const dumpsterMat = new THREE.MeshStandardMaterial({
    map: makeCorrugatedMetalTexture('#2a6641', anisotropy),
    roughness: 0.62,
    metalness: 0.35
  });
  setupMat(roadblockMat);
  setupMat(dumpsterMat);

  const props = [
    { x: 0, z: -24, w: 5.2, h: 1.35, d: 1.4, mat: roadblockMat },
    { x: 0, z: 24, w: 5.2, h: 1.35, d: 1.4, mat: roadblockMat },
    { x: -24, z: 0, w: 1.8, h: 1.6, d: 3.6, mat: dumpsterMat },
    { x: 24, z: 0, w: 1.8, h: 1.6, d: 3.6, mat: dumpsterMat }
  ];
  for (const pr of props) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(pr.w, pr.h, pr.d), pr.mat);
    mesh.position.set(pr.x, pr.h / 2, pr.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    obstacles.push({ x: pr.x, z: pr.z, halfW: pr.w / 2, halfD: pr.d / 2, height: pr.h });

    const cone = buildTrafficCone(setupMat);
    cone.position.set(pr.x + pr.w * 0.5 + 0.6, 0, pr.z + 0.6);
    scene.add(cone);
  }

  // 4 Manhole Geyser Jump Pads
  const jumpPads = [];
  const padCoords = [
    { x: -27, z: -27 },
    { x: 27, z: -27 },
    { x: -27, z: 27 },
    { x: 27, z: 27 }
  ];
  const manholeMat = new THREE.MeshStandardMaterial({ color: 0x454b54, metalness: 0.65, roughness: 0.35 });
  setupMat(manholeMat);
  for (const pc of padCoords) {
    const padGroup = new THREE.Group();
    const manhole = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.25, 22), manholeMat);
    const geyserGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 0.3, 22),
      new THREE.MeshBasicMaterial({ color: 0x59d8ff, transparent: true, opacity: 0.85 })
    );
    geyserGlow.position.y = 0.05;
    padGroup.add(manhole, geyserGlow);
    padGroup.position.set(pc.x, 0.26, pc.z);
    scene.add(padGroup);
    jumpPads.push({ x: pc.x, z: pc.z, radius: 2.2, mesh: padGroup });
  }

  // Storefront Billboards
  const signs = [
    { x: 0, y: 8.5, z: -arenaHalf + 0.2, ry: 0, title: 'OHIO SUPERMART', sub: 'BONK ZOMBIES IN AISLE 5', color: '#f5a623' },
    { x: 0, y: 8.5, z: arenaHalf - 0.2, ry: Math.PI, title: 'FLORIDA PAWN & GATORS', sub: 'PRESS [E] FOR BRAINROT NUKE', color: '#ff4655' },
    { x: -arenaHalf + 0.2, y: 8.5, z: 0, ry: Math.PI / 2, title: 'KAREN HAIR SALON', sub: 'ASK FOR THE MANAGER AT YOUR OWN RISK', color: '#f4f0e8' },
    { x: arenaHalf - 0.2, y: 8.5, z: 0, ry: -Math.PI / 2, title: 'STONKS BANK & TACO', sub: 'BOSS FIGHTS EVERY 3 LEVELS', color: '#1ad991' }
  ];
  for (const s of signs) {
    const board = makeBillboard(s.title, s.sub, s.color, anisotropy);
    board.position.set(s.x, s.y, s.z);
    board.rotation.y = s.ry;
    scene.add(board);
  }

  return {
    arenaHalf: arenaHalf - 1.4,
    obstacles,
    jumpPads,
    discoLight,
    hemi,
    godRays,
    reflections,
    fireBarrels
  };
}

export function createPlayerMesh(setupMat = () => {}) {
  const group = new THREE.Group();

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x2b7de9, roughness: 0.45 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf5cba7, roughness: 0.55 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x222c42, roughness: 0.8 });
  setupMat(jacketMat);
  setupMat(skinMat);
  setupMat(legMat);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.15, 0.55), jacketMat);
  body.position.y = 1.05;
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.66, 0.66), skinMat);
  head.position.y = 1.98;
  head.castShadow = true;
  group.add(head);

  const shades = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.16, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x090b12 })
  );
  shades.position.set(0, 2.02, -0.34);
  group.add(shades);

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.6, 0.36), legMat);
  leftLeg.position.set(-0.22, 0.3, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.6, 0.36), legMat);
  rightLeg.position.set(0.22, 0.3, 0);
  group.add(leftLeg, rightLeg);

  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.24), jacketMat);
  armR.position.set(0.57, 1.28, -0.18);
  armR.rotation.x = Math.PI / 2.2;
  group.add(armR);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.58, 1.24, -0.58);
  weaponMount.scale.setScalar(0.85);
  group.add(weaponMount);

  const shieldRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.05, 0.06, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xf5a623 })
  );
  shieldRing.rotation.x = Math.PI / 2;
  shieldRing.position.y = 1.1;
  shieldRing.visible = false;
  group.add(shieldRing);

  return { group, leftLeg, rightLeg, shieldRing, weaponMount };
}

function attachMuzzleFlash(group, zPos, colorHex) {
  const flashGroup = new THREE.Group();
  flashGroup.position.set(0, 0.02, zPos);

  const matCore = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95
  });
  const matHalo = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.75,
    side: THREE.DoubleSide
  });

  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 8), matHalo);
  cone.rotation.x = -Math.PI / 2;
  cone.position.z = -0.12;

  const starA = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.07), matCore);
  const starB = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.26), matCore);
  flashGroup.add(cone, starA, starB);
  flashGroup.visible = false;
  group.add(flashGroup);
  group.userData.muzzleFlash = flashGroup;
}

/**
 * Upgraded Detailed Multi-Part 3D Weapon Viewmodels (8 Weapons + Muzzle Flash + Animated Parts)
 */
export function createViewModel(weaponId) {
  const g = new THREE.Group();

  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x262c38, metalness: 0.82, roughness: 0.24 });
  const darkPolymer = new THREE.MeshStandardMaterial({ color: 0x13161d, roughness: 0.65 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd8e0ec, metalness: 0.92, roughness: 0.16 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xff4655, emissive: 0x550810, roughness: 0.35, metalness: 0.4 });

  if (weaponId === 'bonk') {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.28, 16), darkPolymer);
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), chrome);
    pommel.position.y = -0.15;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.26, 16), gunMetal);
    collar.position.y = 0.24;
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.044, 0.74, 18),
      new THREE.MeshStandardMaterial({ color: 0xc88d44, roughness: 0.38, metalness: 0.18 })
    );
    barrel.position.y = 0.7;
    const bandA = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.088, 0.05, 18),
      new THREE.MeshStandardMaterial({ color: 0xf5a623, metalness: 0.88, roughness: 0.2 })
    );
    bandA.position.y = 0.92;
    const strikeTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.098, 0.096, 0.06, 18),
      crimsonMat
    );
    strikeTip.position.y = 1.04;
    g.add(grip, pommel, collar, barrel, bandA, strikeTip);
    g.rotation.set(-0.32, 0.16, 0.22);
  } else if (weaponId === 'smg') {
    // Viper-X Twin SMG: Compact tactical PDW with extended angled mag + dual crimson side rails
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.44), gunMetal);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.09, 0.24), darkPolymer);
    shroud.position.set(0, 0.01, -0.28);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.16, 12), chrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.01, -0.46);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.24, 0.065), crimsonMat);
    mag.position.set(0, -0.15, -0.05);
    mag.rotation.x = -0.22;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.075), darkPolymer);
    grip.position.set(0, -0.12, 0.13);
    grip.rotation.x = 0.26;
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.34), new THREE.MeshBasicMaterial({ color: 0xff4655 }));
    railL.position.set(-0.06, 0.025, -0.12);
    const railR = railL.clone();
    railR.position.x = 0.06;
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.08), gunMetal);
    sight.position.set(0, 0.088, 0.04);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff4655 }));
    dot.position.set(0, 0.092, 0.04);
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.035, 0.22), chrome);
    slide.position.set(0, 0.068, -0.06);
    g.userData.slide = slide;
    g.add(body, shroud, barrel, mag, grip, railL, railR, sight, dot, slide);
    attachMuzzleFlash(g, -0.56, 0xff4655);
  } else if (weaponId === 'taco') {
    // Crunch-12 Pump Shotgun: Dual underbarrel tube, heatshield, tactical stock & shell side-saddle
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.48), gunMetal);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.56, 14), chrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, -0.44);
    const underTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.48, 12), darkPolymer);
    underTube.rotation.x = Math.PI / 2;
    underTube.position.set(0, -0.025, -0.4);
    const pump = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.09, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xd97724, roughness: 0.45 })
    );
    pump.position.set(0, -0.03, -0.34);
    g.userData.slide = pump;
    const muzzleRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.042, 0.012, 8, 16),
      new THREE.MeshBasicMaterial({ color: 0xf5a623 })
    );
    muzzleRing.position.set(0, 0.04, -0.71);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.18, 0.085), darkPolymer);
    grip.position.set(0, -0.14, 0.16);
    grip.rotation.x = 0.25;
    const sideShells = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.18), crimsonMat);
    sideShells.position.set(-0.075, 0.01, -0.02);
    g.add(receiver, barrel, underTube, pump, muzzleRing, grip, sideShells);
    attachMuzzleFlash(g, -0.74, 0xff8f2b);
  } else if (weaponId === 'nyan') {
    // Prism Railgun: Twin magnetic accelerator prongs + glowing capacitor coils + optic
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.56), gunMetal);
    const prongTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.52), chrome);
    prongTop.position.set(0, 0.065, -0.42);
    const prongBot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.045, 0.52), chrome);
    prongBot.position.set(0, -0.04, -0.42);
    const railBeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.03, 0.56),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    railBeam.position.set(0, 0.012, -0.4);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.18, 0.08), darkPolymer);
    grip.position.set(0, -0.14, 0.18);
    grip.rotation.x = 0.22;
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.22, 14), darkPolymer);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.115, 0.04);
    g.add(core, prongTop, prongBot, railBeam, grip, scope);

    const coils = [0x38bdf8, 0x1ad991, 0xf5a623, 0xff4655];
    coils.forEach((c, idx) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.068, 0.01, 8, 16),
        new THREE.MeshBasicMaterial({ color: c })
      );
      ring.position.set(0, 0.012, -0.24 - idx * 0.11);
      g.add(ring);
    });
    attachMuzzleFlash(g, -0.7, 0x38bdf8);
  } else if (weaponId === 'dubstep') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.68), gunMetal);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.34), chrome);
    handle.position.set(0, 0.16, 0);
    const woofer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.06, 22),
      new THREE.MeshBasicMaterial({ color: 0xf5a623 })
    );
    woofer.rotation.x = Math.PI / 2;
    woofer.position.z = -0.35;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.125, 0.018, 10, 22),
      new THREE.MeshBasicMaterial({ color: 0xff4655 })
    );
    ring.position.z = -0.36;
    const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.44), crimsonMat);
    sideTrim.position.set(0, 0, -0.04);
    g.add(box, handle, woofer, ring, sideTrim);
    attachMuzzleFlash(g, -0.44, 0xf5a623);
  } else if (weaponId === 'nokia') {
    const phone = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.35, 0.065),
      new THREE.MeshStandardMaterial({ color: 0x223054, metalness: 0.65, roughness: 0.26 })
    );
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.072), chrome);
    bezel.position.y = 0.065;
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.105, 0.105, 0.076),
      new THREE.MeshBasicMaterial({ color: 0x7df0a4 })
    );
    screen.position.y = 0.065;
    const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.072), darkPolymer);
    keypad.position.y = -0.085;
    g.add(phone, bezel, screen, keypad);
    g.rotation.set(-0.35, -0.25, 0.15);
  } else if (weaponId === 'minigun') {
    // Vulcan Overlord: Heavy rotary housing + 6 spinning barrels + ammo drum
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.36, 16), gunMetal);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(0, -0.02, 0.02);

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 16), crimsonMat);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(-0.14, -0.1, 0.04);

    const topHandle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.24), chrome);
    topHandle.position.set(0, 0.14, 0.04);

    const spinner = new THREE.Group();
    spinner.position.set(0, -0.02, -0.45);
    const barrelGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.62, 10);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const b = new THREE.Mesh(barrelGeo, i % 2 === 0 ? chrome : gunMetal);
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(ang) * 0.062, Math.sin(ang) * 0.062, 0);
      spinner.add(b);
    }
    const clampRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.014, 8, 18), crimsonMat);
    clampRing.position.z = -0.22;
    spinner.add(clampRing);
    g.userData.spinner = spinner;

    g.add(housing, drum, topHandle, spinner);
    attachMuzzleFlash(g, -0.78, 0xff4655);
  } else {
    // VX-9 Pulse Rifle (Default Starter): Sharp tactical rifle with glowing sight + slide
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.135, 0.6), gunMetal);
    const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.03, 0.48), darkPolymer);
    upperRail.position.set(0, 0.082, -0.04);
    const holoHousing = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, 0.11), gunMetal);
    holoHousing.position.set(0, 0.124, 0.06);
    const holoLens = new THREE.Mesh(
      new THREE.PlaneGeometry(0.045, 0.035),
      new THREE.MeshBasicMaterial({ color: 0x1ad991, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    holoLens.position.set(0, 0.128, 0.06);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.36, 14), chrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.44);
    const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.072, 0.1), gunMetal);
    muzzleBrake.position.set(0, 0.02, -0.62);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.18, 0.08), darkPolymer);
    grip.position.set(0, -0.13, 0.18);
    grip.rotation.x = 0.24;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.17, 0.08), crimsonMat);
    mag.position.set(0, -0.14, -0.06);
    mag.rotation.x = -0.16;
    const energyCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.124, 0.03, 0.36),
      new THREE.MeshBasicMaterial({ color: 0x1ad991 })
    );
    energyCore.position.set(0, 0.02, -0.08);
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.18), chrome);
    slide.position.set(0, 0.065, -0.14);
    g.userData.slide = slide;
    g.add(receiver, upperRail, holoHousing, holoLens, barrel, muzzleBrake, grip, mag, energyCore, slide);
    attachMuzzleFlash(g, -0.7, 0x1ad991);
  }

  return g;
}

/**
 * Upgraded Articulated 3D Zombies (brow ridge, animated jaw & teeth, shoulder pads, tattered gear)
 */
export function createZombieMesh(type, colorHex, isBoss = false, setupMat = () => {}) {
  const group = new THREE.Group();
  const baseScale = isBoss ? 2.25 : type === 'chungus' ? 1.48 : type === 'runner' ? 0.86 : 1.0;

  const skinMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.62 });
  const darkSkin = new THREE.MeshStandardMaterial({ color: 0x1c281c, roughness: 0.8 });
  const shirtColors = {
    shambler: 0x3b4d3b,
    runner: 0x8c2333,
    chungus: 0x52377a,
    karen: 0xc94276,
    boomer: 0xd9511c,
    dj: 0x235e7a
  };
  const shirtMat = new THREE.MeshStandardMaterial({
    color: shirtColors[type] || 0x353b4a,
    roughness: 0.7
  });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x222b3d, roughness: 0.85 });
  setupMat(skinMat);
  setupMat(darkSkin);
  setupMat(shirtMat);
  setupMat(legMat);

  const torsoW = type === 'chungus' ? 1.36 : 0.9;
  const torso = new THREE.Mesh(
    type === 'boomer' ? new THREE.CylinderGeometry(0.55, 0.55, 1.15, 16) : new THREE.BoxGeometry(torsoW, 1.12, 0.58),
    type === 'boomer'
      ? new THREE.MeshStandardMaterial({ color: 0xe65319, emissive: 0x661200, emissiveIntensity: 0.45, roughness: 0.4 })
      : shirtMat
  );
  torso.position.y = 1.08;
  torso.castShadow = true;
  group.add(torso);

  // Belt & Shoulder Pads
  const belt = new THREE.Mesh(new THREE.BoxGeometry(torsoW + 0.05, 0.14, 0.62), darkSkin);
  belt.position.y = 0.62;
  group.add(belt);

  const padL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.46), darkSkin);
  padL.position.set(-torsoW / 2 - 0.14, 1.56, 0);
  const padR = padL.clone();
  padR.position.x = torsoW / 2 + 0.14;
  group.add(padL, padR);

  // Head + Articulated Jaw + Teeth + Brow Ridge
  const headPivot = new THREE.Group();
  headPivot.position.y = 1.94;

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.54, 0.68), skinMat);
  cranium.position.y = 0.08;
  cranium.castShadow = true;
  headPivot.add(cranium);

  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.11, 0.14), skinMat);
  brow.position.set(0, 0.21, 0.34);
  headPivot.add(brow);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.2, 0.58), skinMat);
  jaw.position.set(0, -0.24, 0.04);
  headPivot.add(jaw);

  // Jagged white teeth on upper/lower jaw
  const toothMat = new THREE.MeshBasicMaterial({ color: 0xf4f4ea });
  [-0.16, 0, 0.16].forEach((tx) => {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.06), toothMat);
    tooth.position.set(tx, 0.09, 0.28);
    jaw.add(tooth);
  });

  const eyeMat = new THREE.MeshBasicMaterial({ color: isBoss || type === 'runner' ? 0xff1f40 : 0xffffff });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x090b12 });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.06), eyeMat);
  eyeL.position.set(-0.16, 0.09, 0.35);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.18, 0.06), eyeMat);
  eyeR.position.set(0.16, 0.1, 0.35);
  const pupL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.07), pupilMat);
  pupL.position.set(-0.16, 0.09, 0.36);
  const pupR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), pupilMat);
  pupR.position.set(0.16, 0.1, 0.36);
  headPivot.add(eyeL, eyeR, pupL, pupR);

  if (type === 'shambler') {
    const glasses = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.14, 0.09),
      new THREE.MeshBasicMaterial({ color: 0x05060b })
    );
    glasses.position.set(0, 0.1, 0.37);
    glasses.rotation.z = 0.12;
    headPivot.add(glasses);
  } else if (type === 'karen') {
    const wig = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.42, 0.8),
      new THREE.MeshStandardMaterial({ color: 0xf7d560, roughness: 0.65 })
    );
    wig.position.set(0, 0.28, -0.02);
    headPivot.add(wig);
  } else if (type === 'dj') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.06, 10, 20, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x3bf0ff })
    );
    band.position.y = 0.26;
    headPivot.add(band);
  } else if (type === 'boomer') {
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xff2222 })
    );
    beacon.position.y = 0.52;
    headPivot.add(beacon);
  } else if (type === 'shrek') {
    const earMat = new THREE.MeshStandardMaterial({ color: 0x7cd938 });
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 10), earMat);
    earL.rotation.z = 0.9;
    earL.position.set(-0.48, 0.24, 0);
    const earR = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 10), earMat);
    earR.rotation.z = -0.9;
    earR.position.set(0.48, 0.24, 0);
    headPivot.add(earL, earR);
  } else if (type === 'gigachad') {
    cranium.material = new THREE.MeshStandardMaterial({ color: 0xc8cce0, roughness: 0.4 });
    jaw.material = cranium.material;
    torso.material = new THREE.MeshStandardMaterial({ color: 0x262938, roughness: 0.4 });
  }

  if (isBoss) {
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.42, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd447 })
    );
    crown.position.y = 0.6;
    headPivot.add(crown);
  }

  group.add(headPivot);

  if (type === 'florida') {
    const gator = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.45, 2.3),
      new THREE.MeshStandardMaterial({ color: 0x29a33d, roughness: 0.6 })
    );
    gator.position.set(0, 0.35, 0.2);
    group.add(gator);
  }

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.24), skinMat);
  armL.position.set(-torsoW / 2 - 0.16, 1.28, 0.28);
  armL.rotation.x = type === 'runner' ? 0.95 : -1.25;
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.24), skinMat);
  armR.position.set(torsoW / 2 + 0.16, 1.28, 0.28);
  armR.rotation.x = type === 'runner' ? 0.95 : -1.25;
  group.add(armL, armR);

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.62, 0.28), legMat);
  legL.position.set(-0.22, 0.31, 0);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.62, 0.28), legMat);
  legR.position.set(0.22, 0.31, 0);
  group.add(legL, legR);

  group.scale.setScalar(baseScale);

  return { group, headPivot, jaw, armL, armR, legL, legR, torso, baseScale };
}

export function createProjectileMesh(kind, color) {
  if (kind === 'nokia') {
    const g = new THREE.Group();
    const phone = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.64, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x2a3b68, emissive: 0x162248, metalness: 0.45 })
    );
    const scr = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x9effb2 })
    );
    scr.position.y = 0.12;
    g.add(phone, scr);
    return g;
  }
  if (kind === 'taco') {
    return new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.14, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xffb838, emissive: 0x663300 })
    );
  }
  if (kind === 'nyan') {
    return new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 1.35),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
  }
  if (kind === 'dubstep') {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xf5a623 })
    );
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.05, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xff4655 })
    );
    g.add(core, halo);
    return g;
  }
  if (kind === 'enemy') {
    return new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xff4655 })
    );
  }
  return new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.1, 0.65),
    new THREE.MeshBasicMaterial({ color })
  );
}

export function createPickupMesh(kind) {
  if (kind === 'coin') {
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.1, 18),
      new THREE.MeshStandardMaterial({ color: 0xffd447, emissive: 0x805b00, metalness: 0.7, roughness: 0.25 })
    );
    coin.rotation.x = Math.PI / 2;
    return coin;
  }
  const colorMap = {
    medkit: 0x4dff88,
    dew: 0x3bf0ff,
    uno: 0xffd447,
    stonks: 0xff4fd8,
    magnet: 0x7099ff
  };
  return new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({
      color: colorMap[kind] || 0xffffff,
      emissive: colorMap[kind] || 0xffffff,
      emissiveIntensity: 0.55,
      roughness: 0.25
    })
  );
}
