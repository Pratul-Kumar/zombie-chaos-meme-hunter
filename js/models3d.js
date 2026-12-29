import * as THREE from '../vendor/three/three.module.js';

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

  // Smooth base gradient for subtle asphalt tonal variation
  const grad = ctx.createRadialGradient(512, 512, 80, 512, 512, 700);
  grad.addColorStop(0, '#30343b');
  grad.addColorStop(1, '#272a30');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  // Soft aggregate speckles
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    const v = 34 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.55)`;
    ctx.fillRect(x, y, 2.5, 2.5);
  }
  for (let i = 0; i < 7000; i++) {
    const bx = Math.random() * 512;
    const by = Math.random() * 512;
    const bv = 95 + Math.floor(Math.random() * 65);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(bx, by, 2, 2);
  }

  // Subtle worn tire track bands
  ctx.fillStyle = 'rgba(18, 20, 24, 0.22)';
  ctx.fillRect(190, 0, 75, 1024);
  ctx.fillRect(755, 0, 75, 1024);

  return {
    map: configureTex(new THREE.CanvasTexture(c), 12, 12, anisotropy, true),
    bumpMap: configureTex(new THREE.CanvasTexture(bumpC), 12, 12, anisotropy, false)
  };
}

function makeSidewalkTextures(anisotropy) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#aeb3ba';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 5000; i++) {
    const v = 158 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgba(${v},${v},${v + 4},0.45)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  ctx.strokeStyle = 'rgba(92, 97, 105, 0.7)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 508);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  return configureTex(tex, 10, 10, anisotropy, true);
}

function makeGrassTexture(anisotropy) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#478e3f';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 7000; i++) {
    const g = 115 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgba(58, ${g}, 52, 0.55)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 5);
  }
  return configureTex(new THREE.CanvasTexture(c), 4, 4, anisotropy, true);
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
      // Subtle highlight edge
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(col * cw + offset + 2, r * rh + 2, cw - 4, 3);
    }
  }

  // Crisp apartment windows with reflective sky tint & frames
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

      // Window cross-bar
      ctx.fillStyle = '#242933';
      ctx.fillRect(wx + 28, wy, 4, 76);
      ctx.fillRect(wx, wy + 36, 60, 4);
    }
  }

  return configureTex(new THREE.CanvasTexture(c), 2, 2, anisotropy, true);
}

function makeSkyDome() {
  const skyGeo = new THREE.SphereGeometry(165, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x2d74c4) },
      midColor: { value: new THREE.Color(0x88c7ee) },
      horizonColor: { value: new THREE.Color(0xf7d6a8) }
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
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.28, 0.85, h));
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

function buildParkedCar(colorHex, isTaxi = false) {
  const g = new THREE.Group();

  const paintMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.24,
    metalness: 0.45
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.82, 4.75), paintMat);
  body.position.y = 0.72;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Hood slope & bumper
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x20232a, roughness: 0.65 });
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.28, 0.24), bumperMat);
  frontBumper.position.set(0, 0.44, 2.38);
  const rearBumper = frontBumper.clone();
  rearBumper.position.z = -2.38;
  g.add(frontBumper, rearBumper);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.74, 2.45), paintMat);
  cabin.position.set(0, 1.48, -0.15);
  cabin.castShadow = true;
  g.add(cabin);

  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(2.11, 0.56, 2.15),
    new THREE.MeshStandardMaterial({ color: 0x2e4157, roughness: 0.08, metalness: 0.78 })
  );
  glass.position.set(0, 1.5, -0.15);
  g.add(glass);

  // Side mirrors
  const mirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.18), paintMat);
  mirrorL.position.set(-1.26, 1.24, 0.78);
  const mirrorR = mirrorL.clone();
  mirrorR.position.x = 1.26;
  g.add(mirrorL, mirrorR);

  // Tires + silver rims
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc9d0d8, metalness: 0.8, roughness: 0.25 });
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

  // Headlights & Taillights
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

function buildTree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.46, 3.4, 12),
    new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.92 })
  );
  trunk.position.y = 1.7;
  trunk.castShadow = true;
  g.add(trunk);

  const leafA = new THREE.MeshStandardMaterial({ color: 0x3b8a3e, roughness: 0.78 });
  const leafB = new THREE.MeshStandardMaterial({ color: 0x4ca64f, roughness: 0.75 });
  const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.85, 14, 12), leafA);
  c1.position.y = 4.1;
  c1.scale.y = 0.85;
  c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.SphereGeometry(1.35, 12, 10), leafB);
  c2.position.set(0.75, 3.55, 0.45);
  c2.castShadow = true;
  const c3 = new THREE.Mesh(new THREE.SphereGeometry(1.25, 12, 10), leafA);
  c3.position.set(-0.7, 3.7, -0.4);
  c3.castShadow = true;
  g.add(c1, c2, c3);
  return g;
}

function buildHydrant() {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd9342b, roughness: 0.35, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.9, 12), redMat);
  body.position.y = 0.45;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 8), redMat);
  cap.position.y = 0.9;
  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.56, 8),
    new THREE.MeshStandardMaterial({ color: 0xc2c8d1, metalness: 0.7 })
  );
  nozzle.rotation.z = Math.PI / 2;
  nozzle.position.y = 0.6;
  g.add(body, cap, nozzle);
  return g;
}

function buildTrafficCone() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.08, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.85 })
  );
  base.position.y = 0.04;
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.72, 12),
    new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.45 })
  );
  cone.position.y = 0.42;
  const stripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.145, 0.18, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  stripe.position.y = 0.45;
  g.add(base, cone, stripe);
  return g;
}

function buildStreetLamp() {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2b313a, metalness: 0.68, roughness: 0.35 });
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

export function createArena3D(scene, anisotropy = 8) {
  const arenaHalf = 46;

  // Sky Dome
  scene.add(makeSkyDome());

  // Rich natural daylight + warm bounce hemisphere light
  const hemi = new THREE.HemisphereLight(0xaad8ff, 0x695e50, 1.1);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, 1.55);
  sun.position.set(36, 52, 28);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 145;
  const d = 54;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  scene.add(sun);

  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(8, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff0b8 })
  );
  sunDisc.position.set(78, 60, -78);
  sunDisc.lookAt(0, 0, 0);
  scene.add(sunDisc);

  // Soft volumetric-style clouds
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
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
    bumpScale: 0.035,
    roughness: 0.86,
    metalness: 0.06
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(arenaHalf * 2.3, arenaHalf * 2.3), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Road lane dashes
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

  // White crosswalks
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

  // Sidewalks, Grass, Trees, Streetlamps & Hydrants
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: makeSidewalkTextures(anisotropy),
    roughness: 0.85
  });
  const grassMat = new THREE.MeshStandardMaterial({
    map: makeGrassTexture(anisotropy),
    roughness: 0.92
  });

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

    const tree = buildTree();
    tree.position.set(c.x + (c.x < 0 ? -4 : 4), 0.25, c.z + (c.z < 0 ? -4 : 4));
    scene.add(tree);

    const lamp = buildStreetLamp();
    lamp.position.set(c.x + (c.x < 0 ? 13.5 : -13.5), 0.24, c.z + (c.z < 0 ? 13.5 : -13.5));
    scene.add(lamp);

    const hydrant = buildHydrant();
    hydrant.position.set(c.x + (c.x < 0 ? 11 : -11), 0.24, c.z + (c.z < 0 ? 13 : -13));
    scene.add(hydrant);
  }

  // City Buildings
  const buildingPalette = [
    ['#a64d3c', '#7a6f68'],
    ['#8d7c6b', '#5d554c'],
    ['#54697d', '#3e4854'],
    ['#b38659', '#6e6056']
  ];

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
    const bMat = new THREE.MeshStandardMaterial({
      map: makeBrickTextures(brick, mortar, anisotropy),
      roughness: 0.72
    });
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), bMat);
    bMesh.position.set(b.x, b.h / 2, b.z);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    scene.add(bMesh);

    // Concrete roof trim
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(b.w + 0.5, 0.5, b.d + 0.5),
      new THREE.MeshStandardMaterial({ color: 0x626770, roughness: 0.85 })
    );
    roof.position.set(b.x, b.h + 0.25, b.z);
    scene.add(roof);
  });

  // Jersey Barriers around perimeter
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0x8b9098, roughness: 0.9 });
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

  // Obstacles: Cars, Taxi, Roadblocks, Dumpsters + Traffic Cones
  const obstacles = [];
  const cars = [
    { x: -16, z: -15, ry: 0.2, color: 0xd94136, taxi: false },
    { x: 16, z: 15, ry: -0.25, color: 0xf2be22, taxi: true },
    { x: 16, z: -16, ry: 1.55, color: 0x3569c9, taxi: false },
    { x: -16, z: 16, ry: 1.45, color: 0x3d995b, taxi: false }
  ];
  for (const car of cars) {
    const mesh = buildParkedCar(car.color, car.taxi);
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

  const props = [
    { x: 0, z: -24, w: 5.2, h: 1.35, d: 1.4, color: 0x9aa0a8 },
    { x: 0, z: 24, w: 5.2, h: 1.35, d: 1.4, color: 0x9aa0a8 },
    { x: -24, z: 0, w: 1.8, h: 1.6, d: 3.6, color: 0x2a6641 },
    { x: 24, z: 0, w: 1.8, h: 1.6, d: 3.6, color: 0x2a6641 }
  ];
  for (const pr of props) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(pr.w, pr.h, pr.d),
      new THREE.MeshStandardMaterial({ color: pr.color, roughness: 0.75 })
    );
    mesh.position.set(pr.x, pr.h / 2, pr.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    obstacles.push({ x: pr.x, z: pr.z, halfW: pr.w / 2, halfD: pr.d / 2, height: pr.h });

    // Add traffic cones next to roadblocks
    const cone = buildTrafficCone();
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
  for (const pc of padCoords) {
    const padGroup = new THREE.Group();
    const manhole = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 2.1, 0.25, 22),
      new THREE.MeshStandardMaterial({ color: 0x454b54, metalness: 0.6, roughness: 0.4 })
    );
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
    { x: 0, y: 8.5, z: -arenaHalf + 0.2, ry: 0, title: 'OHIO SUPERMART', sub: 'BONK ZOMBIES IN AISLE 5', color: '#ffd447' },
    { x: 0, y: 8.5, z: arenaHalf - 0.2, ry: Math.PI, title: 'FLORIDA PAWN & GATORS', sub: 'PRESS [E] FOR BRAINROT NUKE', color: '#ff9933' },
    { x: -arenaHalf + 0.2, y: 8.5, z: 0, ry: Math.PI / 2, title: 'KAREN HAIR SALON', sub: 'ASK FOR THE MANAGER AT YOUR OWN RISK', color: '#ff4fd8' },
    { x: arenaHalf - 0.2, y: 8.5, z: 0, ry: -Math.PI / 2, title: 'STONKS BANK & TACO', sub: 'BOSS FIGHTS EVERY 3 WAVES', color: '#4dff88' }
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
    hemi
  };
}

export function createPlayerMesh() {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.15, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x2b7de9, roughness: 0.5 })
  );
  body.position.y = 1.05;
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.66, 0.66),
    new THREE.MeshStandardMaterial({ color: 0xf5cba7, roughness: 0.55 })
  );
  head.position.y = 1.98;
  head.castShadow = true;
  group.add(head);

  const shades = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.16, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x090b12 })
  );
  shades.position.set(0, 2.02, -0.34);
  group.add(shades);

  const legMat = new THREE.MeshStandardMaterial({ color: 0x222c42, roughness: 0.8 });
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.6, 0.36), legMat);
  leftLeg.position.set(-0.22, 0.3, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.6, 0.36), legMat);
  rightLeg.position.set(0.22, 0.3, 0);
  group.add(leftLeg, rightLeg);

  const shieldRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.05, 0.06, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd447 })
  );
  shieldRing.rotation.x = Math.PI / 2;
  shieldRing.position.y = 1.1;
  shieldRing.visible = false;
  group.add(shieldRing);

  return { group, leftLeg, rightLeg, shieldRing };
}

export function createViewModel(weaponId) {
  const g = new THREE.Group();

  if (weaponId === 'bonk') {
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.03, 0.25, 14),
      new THREE.MeshStandardMaterial({ color: 0x1b1d24, roughness: 0.9 })
    );
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.034, 0.3, 14),
      new THREE.MeshStandardMaterial({ color: 0x70421b, roughness: 0.65 })
    );
    handle.position.y = 0.24;
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.042, 0.68, 16),
      new THREE.MeshStandardMaterial({ color: 0xd19a52, roughness: 0.45 })
    );
    barrel.position.y = 0.68;
    g.add(grip, handle, barrel);
    g.rotation.set(-0.35, 0.15, 0.2);
  } else if (weaponId === 'taco') {
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.125, 0.88, 18),
      new THREE.MeshStandardMaterial({ color: 0xd9822b, roughness: 0.4, metalness: 0.25 })
    );
    tube.rotation.x = Math.PI / 2;
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.122, 0.024, 10, 22),
      new THREE.MeshBasicMaterial({ color: 0xffd447 })
    );
    band.position.z = -0.32;
    g.add(tube, band);
  } else if (weaponId === 'nyan') {
    const colors = [0xff4d5a, 0xff9933, 0xffd447, 0x4dff88, 0x3bf0ff, 0xb56bff];
    colors.forEach((c, idx) => {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.028, 0.85),
        new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.45, roughness: 0.25 })
      );
      bar.position.y = -0.07 + idx * 0.028;
      g.add(bar);
    });
  } else if (weaponId === 'dubstep') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.24, 0.68),
      new THREE.MeshStandardMaterial({ color: 0x222633, metalness: 0.5, roughness: 0.35 })
    );
    const woofer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.115, 0.06, 20),
      new THREE.MeshBasicMaterial({ color: 0x3bf0ff })
    );
    woofer.rotation.x = Math.PI / 2;
    woofer.position.z = -0.35;
    g.add(box, woofer);
  } else if (weaponId === 'nokia') {
    const phone = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.34, 0.07),
      new THREE.MeshStandardMaterial({ color: 0x2c3b63, metalness: 0.5, roughness: 0.3 })
    );
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.11, 0.075),
      new THREE.MeshBasicMaterial({ color: 0x8be89f })
    );
    screen.position.y = 0.06;
    g.add(phone, screen);
    g.rotation.set(-0.35, -0.25, 0.15);
  } else {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.14, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x2c313d, metalness: 0.65, roughness: 0.28 })
    );
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.04, 0.26, 12),
      new THREE.MeshStandardMaterial({ color: 0x161920, metalness: 0.8, roughness: 0.2 })
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.42);
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.032, 0.56),
      new THREE.MeshBasicMaterial({ color: 0x4dff88 })
    );
    strip.position.y = 0.04;
    g.add(body, barrel, strip);
  }

  return g;
}

export function createZombieMesh(type, colorHex, isBoss = false) {
  const group = new THREE.Group();
  const baseScale = isBoss ? 2.25 : type === 'chungus' ? 1.48 : type === 'runner' ? 0.86 : 1.0;

  const skinMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.68 });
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
    roughness: 0.72
  });

  const torsoW = type === 'chungus' ? 1.35 : 0.88;
  const torso = new THREE.Mesh(
    type === 'boomer' ? new THREE.CylinderGeometry(0.54, 0.54, 1.15, 16) : new THREE.BoxGeometry(torsoW, 1.1, 0.55),
    type === 'boomer'
      ? new THREE.MeshStandardMaterial({ color: 0xe65319, emissive: 0x661200, emissiveIntensity: 0.45, roughness: 0.4 })
      : shirtMat
  );
  torso.position.y = 1.08;
  torso.castShadow = true;
  group.add(torso);

  const headPivot = new THREE.Group();
  headPivot.position.y = 1.92;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), skinMat);
  head.castShadow = true;
  headPivot.add(head);

  const eyeMat = new THREE.MeshBasicMaterial({ color: isBoss || type === 'runner' ? 0xff1f40 : 0xffffff });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.06), eyeMat);
  eyeL.position.set(-0.16, 0.07, 0.34);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.19, 0.06), eyeMat);
  eyeR.position.set(0.16, 0.09, 0.34);
  headPivot.add(eyeL, eyeR);

  if (type === 'shambler') {
    const glasses = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.14, 0.09),
      new THREE.MeshBasicMaterial({ color: 0x05060b })
    );
    glasses.position.set(0, 0.07, 0.36);
    glasses.rotation.z = 0.12;
    headPivot.add(glasses);
  } else if (type === 'karen') {
    const wig = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.42, 0.8),
      new THREE.MeshStandardMaterial({ color: 0xf7d560, roughness: 0.65 })
    );
    wig.position.set(0, 0.25, -0.02);
    headPivot.add(wig);
  } else if (type === 'dj') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.06, 10, 20, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x3bf0ff })
    );
    band.position.y = 0.22;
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
    earL.position.set(-0.48, 0.2, 0);
    const earR = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 10), earMat);
    earR.rotation.z = -0.9;
    earR.position.set(0.48, 0.2, 0);
    headPivot.add(earL, earR);
  } else if (type === 'gigachad') {
    head.material = new THREE.MeshStandardMaterial({ color: 0xc8cce0, roughness: 0.4 });
    torso.material = new THREE.MeshStandardMaterial({ color: 0x262938, roughness: 0.4 });
  }

  if (isBoss) {
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.42, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd447 })
    );
    crown.position.y = 0.56;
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

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.24), skinMat);
  armL.position.set(-torsoW / 2 - 0.16, 1.25, 0.28);
  armL.rotation.x = type === 'runner' ? 0.95 : -1.25;
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.24), skinMat);
  armR.position.set(torsoW / 2 + 0.16, 1.25, 0.28);
  armR.rotation.x = type === 'runner' ? 0.95 : -1.25;
  group.add(armL, armR);

  const legMat = new THREE.MeshStandardMaterial({ color: 0x263145, roughness: 0.85 });
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.62, 0.28), legMat);
  legL.position.set(-0.22, 0.31, 0);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.62, 0.28), legMat);
  legR.position.set(0.22, 0.31, 0);
  group.add(legL, legR);

  group.scale.setScalar(baseScale);

  return { group, headPivot, armL, armR, legL, legR, torso, head, baseScale };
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
      new THREE.CylinderGeometry(0.28, 0.28, 0.14, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xffb838, emissive: 0x663300 })
    );
  }
  if (kind === 'nyan') {
    return new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 0.95),
      new THREE.MeshBasicMaterial({ color: 0xff4fd8 })
    );
  }
  if (kind === 'dubstep') {
    return new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0x3bf0ff })
    );
  }
  if (kind === 'enemy') {
    return new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xff4d5a })
    );
  }
  return new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 10),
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
