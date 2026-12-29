import * as THREE from '../vendor/three/three.module.js';
import { CSM } from '../vendor/three/jsm/csm/CSM.js';
import { sound } from './audio.js';
import { memes } from './memes.js';
import {
  WEAPONS,
  ZOMBIE_TYPES,
  BOSS_TYPES,
  CHAOS_EVENTS,
  MEME_HIT_WORDS,
  KILLFEED_VERBS
} from './data.js';
import {
  makeTextSprite,
  createArena3D,
  createPlayerMesh,
  createViewModel,
  createZombieMesh,
  createProjectileMesh,
  createPickupMesh
} from './models3d.js';

const STORAGE_KEY = 'zombie_chaos_best_score_v1';
const MAX_CAMPAIGN_LEVEL = 10;
const isMobileDevice = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || window.innerWidth <= 820;

const canvas = document.getElementById('game-canvas');

// Three.js Core Setup (optimized pixel ratio on mobile for smooth 60fps)
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobileDevice });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileDevice ? 1.4 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x89c4eb);
scene.fog = new THREE.FogExp2(0xbfd8eb, 0.0062);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 240);
camera.rotation.order = 'YXZ';
scene.add(camera);

const maxAnisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 4);

// 5. Cascaded Shadow Maps (CSM) for crisp shadows near & far
const sunDirection = new THREE.Vector3(-56, -48, 58).normalize();
const csm = new CSM({
  maxFar: 95,
  cascades: isMobileDevice ? 2 : 3,
  mode: 'practical',
  parent: scene,
  shadowMapSize: isMobileDevice ? 1024 : 2048,
  lightDirection: sunDirection,
  camera
});
csm.fade = true;
csm.lights.forEach((l) => {
  l.color.setHex(0xfff1d6);
  l.intensity = isMobileDevice ? 0.95 : 0.72;
});
const setupCsmMat = (mat) => csm.setupMaterial(mat);

const arena = createArena3D(scene, maxAnisotropy, setupCsmMat);

// Muzzle flash point light for crisp weapon illumination
const muzzleLight = new THREE.PointLight(0xffe08a, 0, 14);
muzzleLight.position.set(0.35, -0.2, -1.2);
camera.add(muzzleLight);
let muzzleFlashTimer = 0;

// Dynamic entity container so resets are instant & leak-free
const worldGroup = new THREE.Group();
scene.add(worldGroup);

// First-person weapon viewmodel mount
const viewModelMount = new THREE.Group();
camera.add(viewModelMount);
let currentViewModel = null;
let viewRecoil = 0;

// 3rd-person player avatar
const playerAvatar = createPlayerMesh(setupCsmMat);
playerAvatar.group.visible = false;
scene.add(playerAvatar.group);

// UI Elements
const el = {
  chaosFrame: document.getElementById('chaos-frame'),
  crosshair: document.getElementById('crosshair'),
  pointerHint: document.getElementById('pointer-hint'),
  hudTop: document.getElementById('hud-top'),
  hudBottom: document.getElementById('hud-bottom'),
  hpCard: document.getElementById('hp-card'),
  hpBar: document.getElementById('hp-bar'),
  hpText: document.getElementById('hp-text'),
  chaosBar: document.getElementById('chaos-bar'),
  chaosText: document.getElementById('chaos-text'),
  chaosPill: document.querySelector('.chaos-pill'),
  dashBadge: document.getElementById('dash-badge'),
  shieldBadge: document.getElementById('shield-badge'),
  dewBadge: document.getElementById('dew-badge'),
  waveLabel: document.getElementById('wave-label'),
  zombiesLeft: document.getElementById('zombies-left'),
  killsText: document.getElementById('kills-text'),
  scoreLabel: document.getElementById('score-label'),
  comboCard: document.getElementById('combo-card'),
  comboBadge: document.getElementById('combo-badge'),
  chaosEventBanner: document.getElementById('chaos-event-banner'),
  chaosEventText: document.getElementById('chaos-event-text'),
  bossHud: document.getElementById('boss-hud'),
  bossName: document.getElementById('boss-name'),
  bossBar: document.getElementById('boss-bar'),
  coinsText: document.getElementById('coins-text'),
  killfeed: document.getElementById('killfeed'),
  weaponBar: document.getElementById('weapon-bar'),
  screenStart: document.getElementById('screen-start'),
  screenPause: document.getElementById('screen-pause'),
  screenWin: document.getElementById('screen-win'),
  screenGameover: document.getElementById('screen-gameover'),
  bestScoreStart: document.getElementById('best-score-start'),
  waveToast: document.getElementById('wave-toast'),
  waveToastTitle: document.getElementById('wave-toast-title'),
  waveToastSub: document.getElementById('wave-toast-sub'),
  memeToast: document.getElementById('meme-toast'),
  memeToastTitle: document.getElementById('meme-toast-title'),
  memeToastText: document.getElementById('meme-toast-text'),
  touchControls: document.getElementById('touch-controls'),
  joyBase: document.getElementById('joy-base'),
  joyKnob: document.getElementById('joy-knob'),
  touchLookZone: document.getElementById('touch-look-zone'),
  touchFire: document.getElementById('touch-fire'),
  touchJump: document.getElementById('touch-jump'),
  touchDash: document.getElementById('touch-dash'),
  touchUlt: document.getElementById('touch-ult'),
  btnTouch: document.getElementById('btn-touch'),
  btnCam: document.getElementById('btn-cam'),
  btnMusic: document.getElementById('btn-music'),
  btnSfx: document.getElementById('btn-sfx')
};

memes.bindUI(el.memeToast, el.memeToastTitle, el.memeToastText);

const keys = new Set();
const mouse = { down: false, lastX: null, lastY: null };
const touchInput = {
  enabled: isMobileDevice,
  moveX: 0,
  moveY: 0,
  firing: false
};

function handleResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', handleResize);

// Game State
const state = {
  phase: 'start', // start | playing | shop | paused | win | gameover
  mode: 'normal', // normal | turbo | onehp
  camMode: 'fps', // fps | tps
  endlessMode: false,
  time: 0,
  score: 0,
  bestScore: Number(localStorage.getItem(STORAGE_KEY) || 0),
  coins: 0,
  kills: 0,
  wave: 1,
  waveKillsTarget: 12,
  waveSpawned: 0,
  waveCleared: false,
  waveCooldown: 0,
  spawnTimer: 0,
  combo: 1,
  maxCombo: 1,
  comboTimer: 0,
  streakKills: 0,
  chaosCharge: 0,
  chaosEventsTriggered: 0,
  nextChaosTimer: 16,
  activeChaos: null,
  airstrikeTimer: 0,
  tacoRainTimer: 0,
  lavaSpawnTimer: 0,
  shake: 0,
  hitStop: 0,
  toastTimer: 0,
  unlockedWeapons: new Set(['blaster']),
  weaponLevels: { blaster: 1 },
  activeWeaponIndex: 0,
  perkLevels: {
    heal: 0,
    damage: 0,
    firerate: 0,
    speed: 0,
    maxhp: 0,
    magnet: 0
  },
  player: null,
  zombies: [],
  projectiles: [],
  pickups: [],
  particles: [],
  hazards: [],
  shockwaves: [],
  floatingTexts: [],
  airstrikes: []
};

el.bestScoreStart.textContent = state.bestScore.toLocaleString();

function setViewModel(weaponId) {
  if (currentViewModel) {
    viewModelMount.remove(currentViewModel);
  }
  currentViewModel = createViewModel(weaponId);
  viewModelMount.add(currentViewModel);
  viewModelMount.position.set(0.36, -0.32, -0.58);
}

function createPlayer() {
  const startHp = state.mode === 'onehp' ? 1 : 100;
  return {
    x: 0,
    y: 0,
    z: 0,
    vy: 0,
    onGround: true,
    yaw: 0,
    pitch: -0.04,
    radius: 0.78,
    hp: startHp,
    maxHp: startHp,
    baseSpeed: 11.2,
    fireCooldown: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashVx: 0,
    dashVz: 0,
    invulnTimer: 0,
    unoShield: false,
    dewTimer: 0,
    stonksTimer: 0,
    stepTimer: 0
  };
}

function getModeConfig() {
  if (state.mode === 'turbo') {
    return { chaosInterval: 13, spawnMult: 1.35, scoreMult: 1.6, coinMult: 1.8 };
  }
  if (state.mode === 'onehp') {
    return { chaosInterval: 18, spawnMult: 1.15, scoreMult: 3.0, coinMult: 2.5 };
  }
  return { chaosInterval: 22, spawnMult: 1.0, scoreMult: 1.0, coinMult: 1.0 };
}

function clearWorldEntities() {
  while (worldGroup.children.length > 0) {
    worldGroup.remove(worldGroup.children[0]);
  }
  state.zombies = [];
  state.projectiles = [];
  state.pickups = [];
  state.particles = [];
  state.hazards = [];
  state.shockwaves = [];
  state.floatingTexts = [];
  state.airstrikes = [];
}

function syncTouchVisibility() {
  const show = state.phase === 'playing' && touchInput.enabled;
  el.touchControls.classList.toggle('hidden', !show);
  el.btnTouch.textContent = touchInput.enabled ? '📱 TOUCH: ON' : '📱 TOUCH';
}

function startNewRun() {
  sound.ensureContext();
  if (sound.musicEnabled) sound.startMusic();

  clearWorldEntities();
  memes.resetCooldowns();

  state.phase = 'playing';
  state.endlessMode = false;
  state.time = 0;
  state.score = 0;
  state.coins = state.mode === 'turbo' ? 40 : 0;
  state.kills = 0;
  state.wave = 1;
  state.combo = 1;
  state.maxCombo = 1;
  state.comboTimer = 0;
  state.streakKills = 0;
  state.chaosCharge = 25;
  state.chaosEventsTriggered = 0;
  state.nextChaosTimer = getModeConfig().chaosInterval;
  state.activeChaos = null;
  state.shake = 0;
  state.hitStop = 0;

  state.unlockedWeapons = new Set(['blaster', 'bonk']);
  state.weaponLevels = { blaster: 1, bonk: 1 };
  state.activeWeaponIndex = 0;
  state.perkLevels = { heal: 0, damage: 0, firerate: 0, speed: 0, maxhp: 0, magnet: 0 };

  state.player = createPlayer();
  setViewModel('blaster');

  el.killfeed.innerHTML = '';
  el.screenStart.classList.add('hidden');
  el.screenPause.classList.add('hidden');
  el.screenWin.classList.add('hidden');
  el.screenGameover.classList.add('hidden');
  el.hudTop.classList.remove('hidden');
  el.hudBottom.classList.remove('hidden');
  el.crosshair.classList.remove('hidden');
  updatePointerHint();
  syncTouchVisibility();

  beginWave(1);
  renderWeaponBar();
  syncHud();
}

function updatePointerHint() {
  const locked = document.pointerLockElement === canvas;
  const show = state.phase === 'playing' && !locked && !touchInput.enabled && !isMobileDevice;
  el.pointerHint.classList.toggle('hidden', !show);
}
document.addEventListener('pointerlockchange', updatePointerHint);

const WEAPON_UNLOCK_LEVEL = {
  blaster: 1,
  bonk: 1,
  taco: 2,
  nyan: 3,
  dubstep: 4,
  nokia: 5
};

function beginWave(waveNum) {
  state.wave = waveNum;
  state.waveCleared = false;
  state.waveSpawned = 0;
  state.waveCooldown = 0;
  state.spawnTimer = 0.5;
  state.waveKillsTarget = Math.round(9 + waveNum * 4.5);

  // Auto-unlock new meme weapons & scale hunter power on level up
  let newUnlockName = null;
  for (const w of WEAPONS) {
    const reqLvl = WEAPON_UNLOCK_LEVEL[w.id] || 1;
    if (waveNum >= reqLvl && !state.unlockedWeapons.has(w.id)) {
      state.unlockedWeapons.add(w.id);
      state.weaponLevels[w.id] = 1;
      newUnlockName = `${w.icon} ${w.name}`;
    } else if (state.unlockedWeapons.has(w.id) && waveNum > 1 && waveNum % 2 === 1) {
      state.weaponLevels[w.id] = Math.min(5, (state.weaponLevels[w.id] || 1) + 1);
    }
  }
  if (newUnlockName) {
    pushKillfeed(`🔓 UNLOCKED: ${newUnlockName}!`, true);
    renderWeaponBar();
  }
  if (waveNum > 1 && state.player && state.mode !== 'onehp') {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 25);
  }

  const isBossWave = waveNum % 3 === 0 || waveNum === MAX_CAMPAIGN_LEVEL;
  if (isBossWave) {
    const bossIndex = waveNum === MAX_CAMPAIGN_LEVEL ? 2 : (Math.floor(waveNum / 3) - 1) % BOSS_TYPES.length;
    const bossDef = BOSS_TYPES[bossIndex];
    spawnBoss(bossDef, waveNum);
    showWaveToast(`LEVEL ${waveNum} — BOSS!`, bossDef.quip);
    pushKillfeed(`⚠️ ${bossDef.name} has entered the arena!`, true);
    sound.airhorn();
  } else {
    const subs = [
      'PREPARE TO BONK IN 3D',
      'THEY WANT YOUR BRAINCELLS',
      'ZERO THOUGHTS, ONLY CHAOS',
      'SKILL ISSUE PREVENTION ACTIVE',
      'WHO LET THE ZOMBIES OUT?!'
    ];
    showWaveToast(`LEVEL ${waveNum}`, subs[waveNum % subs.length]);
  }
}

function showWaveToast(title, sub) {
  el.waveToastTitle.textContent = title;
  el.waveToastSub.textContent = sub;
  el.waveToast.classList.remove('hidden');
  state.toastTimer = 2.4;
}

function pushKillfeed(text, isChaos = false) {
  const item = document.createElement('div');
  item.className = `killfeed-item${isChaos ? ' chaos' : ''}`;
  item.textContent = text;
  el.killfeed.prepend(item);
  while (el.killfeed.children.length > 5) {
    el.killfeed.lastChild.remove();
  }
  setTimeout(() => {
    if (item.parentNode) item.remove();
  }, 5500);
}

function addFloatingText(x, y, z, text, color = '#ffffff', size = 42) {
  const sprite = makeTextSprite(text, color, size, 1.35);
  sprite.position.set(x, y, z);
  worldGroup.add(sprite);
  state.floatingTexts.push({
    sprite,
    vy: 2.2,
    life: 0.85,
    maxLife: 0.85
  });
}

function spawnParticles(x, y, z, colorHex, count = 10, speed = 8) {
  const mat = new THREE.MeshBasicMaterial({ color: colorHex });
  const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    worldGroup.add(mesh);
    const ang = Math.random() * Math.PI * 2;
    const spd = speed * (0.35 + Math.random() * 0.8);
    state.particles.push({
      mesh,
      vx: Math.cos(ang) * spd,
      vy: 2 + Math.random() * 6,
      vz: Math.sin(ang) * spd,
      life: 0.4 + Math.random() * 0.35,
      maxLife: 0.75
    });
  }
}

function spawnEdgePoint() {
  const edge = arena.arenaHalf - 2.5;
  const side = Math.floor(Math.random() * 4);
  if (side === 0) return { x: (Math.random() * 2 - 1) * edge, z: -edge };
  if (side === 1) return { x: edge, z: (Math.random() * 2 - 1) * edge };
  if (side === 2) return { x: (Math.random() * 2 - 1) * edge, z: edge };
  return { x: -edge, z: (Math.random() * 2 - 1) * edge };
}

function pickZombieTypeForWave(wave) {
  const pool = ['shambler', 'shambler', 'shambler'];
  if (wave >= 1) pool.push('runner', 'runner');
  if (wave >= 2) pool.push('boomer', 'karen');
  if (wave >= 3) pool.push('chungus');
  if (wave >= 4) pool.push('dj');
  if (wave >= 5) pool.push('runner', 'karen', 'boomer', 'chungus');
  return pool[Math.floor(Math.random() * pool.length)];
}

function spawnZombie(forcedType = null, pos = null) {
  const type = forcedType || pickZombieTypeForWave(state.wave);
  const def = ZOMBIE_TYPES[type];
  const pt = pos || spawnEdgePoint();
  const scale = 1 + (state.wave - 1) * 0.14;
  const rig = createZombieMesh(type, def.color, false, setupCsmMat);
  rig.group.position.set(pt.x, 0, pt.z);
  worldGroup.add(rig.group);
  if (type === 'chungus') {
    memes.trigger('tooManyZombies', state.time);
  } else if (Math.random() < 0.32) {
    sound.zombieGroan(0.3);
  }

  state.zombies.push({
    type,
    name: def.name,
    rig,
    x: pt.x,
    y: 0,
    z: pt.z,
    vy: 0,
    knockVx: 0,
    knockVz: 0,
    hp: Math.round(def.hp * scale),
    maxHp: Math.round(def.hp * scale),
    speed: def.speed * (1 + Math.min(0.45, (state.wave - 1) * 0.035)),
    radius: def.radius,
    damage: def.damage,
    score: def.score,
    coins: def.coins,
    color: def.color,
    ranged: !!def.ranged,
    explodes: !!def.explodes,
    summoner: !!def.summoner,
    shootTimer: 1.2 + Math.random() * 1.4,
    summonTimer: 3.5 + Math.random() * 2,
    hitFlash: 0,
    seed: Math.random() * 10,
    isBoss: false
  });
}

function spawnBoss(bossDef, wave) {
  const pt = spawnEdgePoint();
  const scale = 1 + Math.max(0, Math.floor(wave / 3) - 1) * 0.45;
  const rig = createZombieMesh(bossDef.id, bossDef.color, true, setupCsmMat);
  rig.group.position.set(pt.x, 0, pt.z);
  worldGroup.add(rig.group);
  memes.trigger('tooManyZombies', state.time);
  sound.zombieGroan(0.3);

  state.zombies.push({
    type: bossDef.id,
    name: bossDef.name,
    rig,
    x: pt.x,
    y: 0,
    z: pt.z,
    vy: 0,
    knockVx: 0,
    knockVz: 0,
    hp: Math.round(bossDef.hp * scale),
    maxHp: Math.round(bossDef.hp * scale),
    speed: bossDef.speed,
    radius: bossDef.radius,
    damage: bossDef.damage,
    score: bossDef.score,
    coins: bossDef.coins,
    color: bossDef.color,
    ranged: true,
    summoner: true,
    shootTimer: 1.8,
    summonTimer: 5.0,
    chargeTimer: 4.5,
    hitFlash: 0,
    seed: 0,
    isBoss: true
  });
}

function getActiveWeapon() {
  return WEAPONS[state.activeWeaponIndex] || WEAPONS[0];
}

function getWeaponStats(weapon) {
  const wLvl = state.weaponLevels[weapon.id] || 1;
  const dmgPerk = 1 + state.perkLevels.damage * 0.18;
  const firePerk = 1 + state.perkLevels.firerate * 0.14;
  const dewFire = state.player && state.player.dewTimer > 0 ? 1.55 : 1;

  return {
    damage: Math.round(weapon.damage * (1 + (wLvl - 1) * 0.25) * dmgPerk),
    cooldown: weapon.cooldown / (firePerk * dewFire * (1 + (wLvl - 1) * 0.08)),
    count: (weapon.count || 1) + (wLvl >= 3 && weapon.type === 'bullet' ? 1 : 0)
  };
}

function getAimDirection() {
  const dir = new THREE.Vector3(0, 0, -1);
  dir.applyEuler(camera.rotation);
  dir.normalize();

  // Gentle mobile aim-assist toward nearest zombie near the crosshair
  if (touchInput.enabled && state.zombies.length > 0) {
    let bestTarget = null;
    let bestDot = 0.92;
    const origin = camera.position;
    for (const z of state.zombies) {
      const targetPos = new THREE.Vector3(z.x, z.y + (z.isBoss ? 2.1 : 1.3), z.z);
      const toZ = targetPos.sub(origin);
      const dist = toZ.length();
      if (dist > 28) continue;
      toZ.normalize();
      const dot = dir.dot(toZ);
      if (dot > bestDot) {
        bestDot = dot;
        bestTarget = toZ;
      }
    }
    if (bestTarget) {
      dir.lerp(bestTarget, 0.55).normalize();
    }
  }
  return dir;
}

function fireWeapon() {
  const p = state.player;
  const weapon = getActiveWeapon();
  const stats = getWeaponStats(weapon);
  p.fireCooldown = stats.cooldown;
  viewRecoil = weapon.type === 'melee' ? 1.0 : 0.45;
  if (weapon.type !== 'melee') {
    muzzleLight.color.set(weapon.color);
    muzzleLight.intensity = 3.2;
    muzzleFlashTimer = 0.055;
  }

  const forward = getAimDirection();

  if (weapon.type === 'melee') {
    sound.bonk();
    state.shake = Math.max(state.shake, 0.25);

    const lowGrav = state.activeChaos && state.activeChaos.id === 'lowgrav' ? 2.8 : 1;
    let hitAny = false;
    for (let i = state.zombies.length - 1; i >= 0; i--) {
      const z = state.zombies[i];
      const dx = z.x - p.x;
      const dz = z.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= weapon.range + z.radius) {
        const dot = (dx * forward.x + dz * forward.z) / (dist || 1);
        if (dot >= 0.25 || dist < 2.2) {
          const ang = Math.atan2(dz, dx);
          damageZombie(
            z,
            stats.damage,
            Math.cos(ang) * weapon.knockback * lowGrav,
            Math.sin(ang) * weapon.knockback * lowGrav,
            'BONK!'
          );
          hitAny = true;
        }
      }
    }
    if (hitAny) state.hitStop = 0.02;
    return;
  }

  if (weapon.id === 'blaster') sound.pew();
  else if (weapon.id === 'taco') sound.shotgun();
  else if (weapon.id === 'nyan') sound.rainbow();
  else if (weapon.id === 'dubstep') sound.bassDrop();
  else if (weapon.id === 'nokia') sound.nokia();

  const origin = camera.position.clone().addScaledVector(forward, 0.9);
  origin.y -= 0.14;

  const count = stats.count;
  const colorNum = parseInt(weapon.color.replace('#', ''), 16);

  for (let i = 0; i < count; i++) {
    const dir = forward.clone();
    const spread = weapon.spread || 0;
    dir.x += (Math.random() - 0.5) * spread;
    dir.y += (Math.random() - 0.5) * spread * 0.7;
    dir.z += (Math.random() - 0.5) * spread;
    dir.normalize();

    const kind = weapon.id === 'taco'
      ? 'taco'
      : weapon.id === 'nyan'
        ? 'nyan'
        : weapon.id === 'dubstep'
          ? 'dubstep'
          : weapon.id === 'nokia'
            ? 'nokia'
            : 'bullet';

    const mesh = createProjectileMesh(kind, colorNum);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    worldGroup.add(mesh);

    state.projectiles.push({
      fromEnemy: false,
      kind,
      mesh,
      vx: dir.x * weapon.speed,
      vy: dir.y * weapon.speed,
      vz: dir.z * weapon.speed,
      radius: kind === 'dubstep' ? 0.48 : kind === 'nokia' ? 0.42 : 0.25,
      damage: stats.damage,
      pierce: weapon.pierce || 1,
      bounces: weapon.bounces || 0,
      explosiveRadius: weapon.radius || 0,
      knockback: weapon.knockback || 8,
      color: colorNum,
      hitIds: new Set(),
      life: kind === 'nokia' ? 3.0 : 1.7
    });
  }
}

function triggerUltimate() {
  if (state.chaosCharge < 100 || state.phase !== 'playing') return;
  state.chaosCharge = 0;
  sound.ult();
  state.shake = 0.75;

  const p = state.player;
  spawnShockwave(p.x, 0.4, p.z, 38, 0xff4fd8, 0.7);
  addFloatingText(p.x, p.y + 3.2, p.z, 'BRAINROT NUKE!!', '#ffd447', 54);
  pushKillfeed('💥 YOU UNLEASHED THE 3D BRAINROT NUKE!', true);

  // Clear enemy projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    if (state.projectiles[i].fromEnemy) {
      worldGroup.remove(state.projectiles[i].mesh);
      state.projectiles.splice(i, 1);
    }
  }

  const ultDmg = 260 + state.wave * 35;
  for (let i = state.zombies.length - 1; i >= 0; i--) {
    const z = state.zombies[i];
    const ang = Math.atan2(z.z - p.z, z.x - p.x);
    damageZombie(z, ultDmg, Math.cos(ang) * 28, Math.sin(ang) * 28, 'DELETED!');
  }
}

function triggerDash() {
  const p = state.player;
  if (!p || p.dashCooldown > 0 || p.dashTimer > 0) return;

  const { moveX, moveZ } = getMoveAxes();
  let dx = moveX;
  let dz = moveZ;
  if (dx === 0 && dz === 0) {
    dx = -Math.sin(p.yaw);
    dz = -Math.cos(p.yaw);
  }

  p.dashVx = dx * 34;
  p.dashVz = dz * 34;
  p.dashTimer = 0.18;
  p.invulnTimer = Math.max(p.invulnTimer, 0.28);
  p.dashCooldown = Math.max(0.7, 1.65 - state.perkLevels.speed * 0.16);

  sound.dash();
  addFloatingText(p.x, p.y + 2.4, p.z, 'YEET!', '#3bf0ff', 40);
  spawnParticles(p.x, p.y + 0.8, p.z, 0x3bf0ff, 12, 7);
}

function triggerRandomChaosEvent() {
  const chosen = CHAOS_EVENTS[Math.floor(Math.random() * CHAOS_EVENTS.length)];
  state.activeChaos = {
    id: chosen.id,
    title: chosen.title,
    timer: chosen.duration
  };
  state.chaosEventsTriggered += 1;
  state.airstrikeTimer = 0.35;
  state.tacoRainTimer = 0.3;
  state.lavaSpawnTimer = 0.4;

  sound.airhorn();
  pushKillfeed(`🌪️ CHAOS EVENT: ${chosen.title}`, true);
  showWaveToast('CHAOS EVENT!', chosen.title);
}

function damageZombie(z, amount, kx = 0, kz = 0, customWord = null) {
  const bigHeadCrit = state.activeChaos && state.activeChaos.id === 'bighead' ? 0.5 : 0;
  const critChance = 0.08 + state.perkLevels.damage * 0.06 + bigHeadCrit;
  const isCrit = Math.random() < critChance;
  const finalDmg = Math.round(amount * (isCrit ? 1.85 : 1));
  sound.hitMarker(isCrit);
  memes.trigger('zombieHit', state.time);

  z.hp -= finalDmg;
  z.hitFlash = 0.11;

  const kbScale = z.isBoss ? 0.2 : 1;
  z.knockVx += kx * kbScale;
  z.knockVz += kz * kbScale;
  if (state.activeChaos && state.activeChaos.id === 'lowgrav' && !z.isBoss) {
    z.vy = Math.max(z.vy, 9.5);
  }

  const word = customWord || (isCrit ? `CRIT ${finalDmg}!` : Math.random() < 0.28 ? MEME_HIT_WORDS[Math.floor(Math.random() * MEME_HIT_WORDS.length)] : `${finalDmg}`);
  addFloatingText(
    z.x + (Math.random() - 0.5) * 0.8,
    z.y + (z.isBoss ? 4.8 : 2.6),
    z.z + (Math.random() - 0.5) * 0.8,
    word,
    isCrit ? '#ffd447' : '#ffffff',
    isCrit ? 48 : 36
  );
  spawnParticles(z.x, z.y + 1.2, z.z, z.color, isCrit ? 9 : 4, 7);

  if (z.hp <= 0) {
    killZombie(z);
  }
}

function killZombie(z) {
  const idx = state.zombies.indexOf(z);
  if (idx === -1) return;
  state.zombies.splice(idx, 1);
  worldGroup.remove(z.rig.group);

  state.kills += 1;
  state.comboTimer = 2.8;
  state.streakKills += 1;
  state.combo = Math.min(10, state.combo + (z.isBoss ? 3 : 0.25));
  state.maxCombo = Math.max(state.maxCombo, Math.floor(state.combo));
  sound.comboKill(Math.floor(state.combo));

  if (z.isBoss || z.type === 'chungus') {
    memes.trigger('bigZombieKill', state.time, true);
  } else if (state.streakKills >= 4 && state.streakKills % 4 === 0) {
    memes.trigger('killStreak', state.time);
  }

  const modeCfg = getModeConfig();
  const euroMult = state.activeChaos && state.activeChaos.id === 'eurobeat' ? 2 : 1;
  state.score += Math.round(z.score * Math.floor(state.combo) * modeCfg.scoreMult * euroMult);
  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    localStorage.setItem(STORAGE_KEY, String(state.bestScore));
  }

  state.chaosCharge = Math.min(100, state.chaosCharge + (z.isBoss ? 45 : 5));
  spawnParticles(z.x, z.y + 1.2, z.z, z.color, z.isBoss ? 32 : 14, 10);

  if (z.explodes) {
    explodeAt(z.x, 1.0, z.z, 7.2, 75, 0xff6a33, true);
    addFloatingText(z.x, 2.8, z.z, 'AWW MAN!', '#ff9933', 46);
  }

  const coinBonus = 1 + state.perkLevels.magnet * 0.15;
  const stonksBonus = state.player.stonksTimer > 0 ? 2 : 1;
  const totalCoins = Math.max(1, Math.round(z.coins * modeCfg.coinMult * coinBonus * stonksBonus));
  const coinStacks = z.isBoss ? 7 : Math.min(3, Math.ceil(totalCoins / 5));
  const perCoin = Math.max(1, Math.round(totalCoins / coinStacks));
  for (let i = 0; i < coinStacks; i++) {
    spawnPickup('coin', z.x + (Math.random() - 0.5) * 1.4, 0.7, z.z + (Math.random() - 0.5) * 1.4, perCoin);
  }

  if (z.isBoss || Math.random() < 0.09) {
    spawnRandomPowerup(z.x, z.z);
  }

  if (z.isBoss || Math.random() < 0.25) {
    const verb = KILLFEED_VERBS[Math.floor(Math.random() * KILLFEED_VERBS.length)];
    pushKillfeed(`You ${verb} ${z.name}!`);
  }
}

function spawnPickup(kind, x, y, z, value = 0, label = '') {
  const mesh = createPickupMesh(kind);
  mesh.position.set(x, y, z);
  worldGroup.add(mesh);
  state.pickups.push({
    kind,
    value,
    label,
    mesh,
    x,
    y,
    z,
    life: 18
  });
}

function spawnRandomPowerup(x, z) {
  const r = Math.random();
  if (r < 0.34) spawnPickup('medkit', x, 0.85, z, 30, 'BORGAR HEAL +30');
  else if (r < 0.58) spawnPickup('dew', x, 0.85, z, 0, 'GAMER FUEL!');
  else if (r < 0.78) spawnPickup('uno', x, 0.85, z, 0, 'UNO REVERSE!');
  else if (r < 0.91) spawnPickup('stonks', x, 0.85, z, 0, 'STONKS 2X COINS!');
  else spawnPickup('magnet', x, 0.85, z, 0, 'YOINK ALL COINS!');
}

function spawnShockwave(x, y, z, maxRadius, colorHex, duration = 0.35) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 1.0, 28),
    new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  worldGroup.add(mesh);
  state.shockwaves.push({
    mesh,
    maxRadius,
    life: duration,
    maxLife: duration
  });
}

function explodeAt(x, y, z, radius, damage, colorHex = 0x3bf0ff, harmPlayer = false) {
  sound.explosion();
  state.shake = Math.max(state.shake, 0.45);
  spawnShockwave(x, 0.35, z, radius, colorHex, 0.35);
  spawnParticles(x, y, z, colorHex, 22, 13);

  const lowGrav = state.activeChaos && state.activeChaos.id === 'lowgrav' ? 2.6 : 1;
  for (let i = state.zombies.length - 1; i >= 0; i--) {
    const zb = state.zombies[i];
    const dist = Math.hypot(zb.x - x, zb.z - z);
    if (dist <= radius + zb.radius) {
      const ang = Math.atan2(zb.z - z, zb.x - x);
      damageZombie(zb, damage, Math.cos(ang) * 18 * lowGrav, Math.sin(ang) * 18 * lowGrav);
    }
  }

  if (harmPlayer && state.player) {
    const pDist = Math.hypot(state.player.x - x, state.player.z - z);
    if (pDist <= radius * 0.78) {
      hurtPlayer(16, 'Exploded by a Sus Boomer');
    }
  }
}

function hurtPlayer(amount, reason = 'Bonked by the Horde') {
  const p = state.player;
  if (!p || p.invulnTimer > 0 || state.phase !== 'playing') return;

  if (p.unoShield) {
    p.unoShield = false;
    p.invulnTimer = 1.0;
    sound.airhorn();
    addFloatingText(p.x, p.y + 2.8, p.z, 'NO U! (UNO REVERSE)', '#ffd447', 46);
    pushKillfeed('🃏 UNO REVERSE reflected massive damage!', true);
    explodeAt(p.x, 0.8, p.z, 9.5, 140, 0xffd447, false);
    return;
  }

  p.hp -= amount;
  p.invulnTimer = 0.75;
  state.shake = Math.max(state.shake, 0.45);
  sound.oof();
  addFloatingText(p.x, p.y + 2.4, p.z, `OOF -${amount}`, '#ff4d5a', 42);

  if (p.hp <= 0) {
    p.hp = 0;
    endGame(reason);
  } else if (p.hp / p.maxHp <= 0.3) {
    memes.trigger('lowHealth', state.time);
  } else {
    memes.trigger('playerHit', state.time);
  }
}

function winGame() {
  state.phase = 'win';
  mouse.down = false;
  touchInput.firing = false;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  el.crosshair.classList.add('hidden');
  el.pointerHint.classList.add('hidden');
  syncTouchVisibility();
  memes.trigger('win', state.time, true);

  document.getElementById('win-score').textContent = state.score.toLocaleString();
  document.getElementById('win-best').textContent = state.bestScore.toLocaleString();
  document.getElementById('win-kills').textContent = String(state.kills);
  document.getElementById('win-combo').textContent = `x${state.maxCombo}`;
  el.bestScoreStart.textContent = state.bestScore.toLocaleString();
  el.screenWin.classList.remove('hidden');
}

function endGame(reason) {
  state.phase = 'gameover';
  mouse.down = false;
  touchInput.firing = false;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  sound.stopMusic();
  el.crosshair.classList.add('hidden');
  el.pointerHint.classList.add('hidden');
  syncTouchVisibility();
  memes.trigger('lose', state.time, true);
  document.getElementById('gameover-reason').textContent = reason.toUpperCase();
  document.getElementById('go-score').textContent = state.score.toLocaleString();
  document.getElementById('go-best').textContent = state.bestScore.toLocaleString();
  document.getElementById('go-wave').textContent = String(state.wave);
  document.getElementById('go-kills').textContent = String(state.kills);
  document.getElementById('go-combo').textContent = `x${state.maxCombo}`;
  document.getElementById('go-chaos').textContent = String(state.chaosEventsTriggered);
  el.bestScoreStart.textContent = state.bestScore.toLocaleString();
  el.screenGameover.classList.remove('hidden');
}

function getMoveAxes() {
  const p = state.player;
  let forwardInput = touchInput.moveY;
  let strafeInput = touchInput.moveX;
  if (keys.has('KeyW') || keys.has('ArrowUp')) forwardInput += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) forwardInput -= 1;
  if (keys.has('KeyD')) strafeInput += 1;
  if (keys.has('KeyA')) strafeInput -= 1;

  if (forwardInput === 0 && strafeInput === 0) {
    return { moveX: 0, moveZ: 0 };
  }

  const fwdX = -Math.sin(p.yaw);
  const fwdZ = -Math.cos(p.yaw);
  const rightX = Math.cos(p.yaw);
  const rightZ = -Math.sin(p.yaw);

  let mx = fwdX * forwardInput + rightX * strafeInput;
  let mz = fwdZ * forwardInput + rightZ * strafeInput;
  const len = Math.hypot(mx, mz) || 1;
  return { moveX: mx / len, moveZ: mz / len };
}

function resolveArenaAndObstacles(entity, radius, heightCheck = false) {
  const lim = arena.arenaHalf - radius;
  entity.x = Math.max(-lim, Math.min(lim, entity.x));
  entity.z = Math.max(-lim, Math.min(lim, entity.z));

  for (const ob of arena.obstacles) {
    if (heightCheck && entity.y >= ob.height - 0.15) continue;
    const closestX = Math.max(ob.x - ob.halfW, Math.min(entity.x, ob.x + ob.halfW));
    const closestZ = Math.max(ob.z - ob.halfD, Math.min(entity.z, ob.z + ob.halfD));
    const dx = entity.x - closestX;
    const dz = entity.z - closestZ;
    const dist = Math.hypot(dx, dz);
    if (dist < radius) {
      if (dist > 0.0001) {
        const push = radius - dist;
        entity.x += (dx / dist) * push;
        entity.z += (dz / dist) * push;
      } else {
        entity.x += radius;
      }
    }
  }
}

function update(dt) {
  if (state.phase !== 'playing') return;

  if (state.hitStop > 0) {
    state.hitStop -= dt;
    return;
  }

  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 1.4);

  // Pulse disco arena lighting & dynamic music tempo
  const hasBoss = state.zombies.some((z) => z.isBoss);
  if (state.activeChaos && state.activeChaos.id === 'eurobeat') {
    arena.discoLight.color.setHSL((state.time * 1.4) % 1, 1, 0.55);
    arena.discoLight.intensity = 2.6;
    sound.setTempoFactor(1.25);
  } else {
    arena.discoLight.color.setHex(0xffdf9e);
    arena.discoLight.intensity = 0.55;
    sound.setTempoFactor(hasBoss ? 1.14 : 1.0);
  }

  if (muzzleFlashTimer > 0) {
    muzzleFlashTimer -= dt;
    if (muzzleFlashTimer <= 0) muzzleLight.intensity = 0;
  }

  if (state.toastTimer > 0) {
    state.toastTimer -= dt;
    if (state.toastTimer <= 0) el.waveToast.classList.add('hidden');
  }

  if (state.combo > 1 || state.streakKills > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.combo = 1;
      state.streakKills = 0;
    }
  }

  if (state.activeChaos) {
    state.activeChaos.timer -= dt;
    handleActiveChaos(dt);
    if (state.activeChaos.timer <= 0) {
      state.activeChaos = null;
      state.nextChaosTimer = getModeConfig().chaosInterval;
    }
  } else {
    state.nextChaosTimer -= dt;
    if (state.nextChaosTimer <= 0) {
      triggerRandomChaosEvent();
    }
  }

  updatePlayer(dt);
  updateWaveDirector(dt);
  updateZombies(dt);
  updateProjectiles(dt);
  updatePickups(dt);
  updateAirstrikes(dt);
  updateHazards(dt);
  updateVfx(dt);
  updateCameraAndViewmodel(dt);
  syncHud();
}

function handleActiveChaos(dt) {
  const c = state.activeChaos;
  if (!c) return;

  if (c.id === 'airstrike') {
    state.airstrikeTimer -= dt;
    if (state.airstrikeTimer <= 0) {
      state.airstrikeTimer = 0.65;
      const target = state.zombies.length > 0
        ? state.zombies[Math.floor(Math.random() * state.zombies.length)]
        : { x: (Math.random() * 2 - 1) * 28, z: (Math.random() * 2 - 1) * 28 };
      const ax = target.x + (Math.random() - 0.5) * 4;
      const az = target.z + (Math.random() - 0.5) * 4;

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(4.5, 5.4, 24),
        new THREE.MeshBasicMaterial({ color: 0xff4d5a, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(ax, 0.12, az);
      worldGroup.add(ring);

      const meteor = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.1, 0),
        new THREE.MeshStandardMaterial({ color: 0xff9933, emissive: 0xff3300, emissiveIntensity: 0.8 })
      );
      meteor.position.set(ax, 24, az);
      worldGroup.add(meteor);

      state.airstrikes.push({ x: ax, z: az, timer: 0.8, maxTimer: 0.8, ring, meteor });
    }
  } else if (c.id === 'tacos') {
    state.tacoRainTimer -= dt;
    if (state.tacoRainTimer <= 0) {
      state.tacoRainTimer = 0.7;
      const rx = (Math.random() * 2 - 1) * (arena.arenaHalf - 6);
      const rz = (Math.random() * 2 - 1) * (arena.arenaHalf - 6);
      if (Math.random() < 0.55) spawnPickup('coin', rx, 1.0, rz, 14);
      else spawnPickup('medkit', rx, 1.0, rz, 25, 'TACO HEAL +25');
    }
  } else if (c.id === 'lava') {
    state.lavaSpawnTimer -= dt;
    if (state.lavaSpawnTimer <= 0) {
      state.lavaSpawnTimer = 1.6;
      const hx = (Math.random() * 2 - 1) * (arena.arenaHalf - 8);
      const hz = (Math.random() * 2 - 1) * (arena.arenaHalf - 8);
      const rad = 3.2 + Math.random() * 1.6;
      const mesh = new THREE.Mesh(
        new THREE.CircleGeometry(rad, 22),
        new THREE.MeshBasicMaterial({ color: 0xff451e, transparent: true, opacity: 0.55 })
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(hx, 0.08, hz);
      worldGroup.add(mesh);
      state.hazards.push({ x: hx, z: hz, radius: rad, life: 5.0, tick: 0, mesh });
    }
  }
}

function updatePlayer(dt) {
  const p = state.player;

  // ArrowLeft / ArrowRight fallback turning for keyboard-only or un-locked play
  if (keys.has('ArrowLeft')) p.yaw += 2.3 * dt;
  if (keys.has('ArrowRight')) p.yaw -= 2.3 * dt;

  if (p.fireCooldown > 0) p.fireCooldown -= dt;
  if (p.dashCooldown > 0) p.dashCooldown -= dt;
  if (p.invulnTimer > 0) p.invulnTimer -= dt;
  if (p.dewTimer > 0) p.dewTimer -= dt;
  if (p.stonksTimer > 0) p.stonksTimer -= dt;

  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    p.x += p.dashVx * dt;
    p.z += p.dashVz * dt;
  } else {
    const { moveX, moveZ } = getMoveAxes();
    const speedPerk = 1 + state.perkLevels.speed * 0.12;
    const dewMult = p.dewTimer > 0 ? 1.35 : 1;
    const euroMult = state.activeChaos && state.activeChaos.id === 'eurobeat' ? 1.4 : 1;
    const spd = p.baseSpeed * speedPerk * dewMult * euroMult;
    p.x += moveX * spd * dt;
    p.z += moveZ * spd * dt;

    if (p.onGround && (moveX !== 0 || moveZ !== 0)) {
      p.stepTimer -= dt;
      if (p.stepTimer <= 0) {
        p.stepTimer = 0.34 / (dewMult * euroMult);
        sound.footstep();
      }
    }
  }

  // Vertical jump & Moon Physics gravity
  const grav = state.activeChaos && state.activeChaos.id === 'lowgrav' ? 12 : 27;
  p.vy -= grav * dt;
  p.y += p.vy * dt;

  // Stand on crates if above them
  let groundY = 0;
  for (const ob of arena.obstacles) {
    if (
      Math.abs(p.x - ob.x) <= ob.halfW + p.radius * 0.45 &&
      Math.abs(p.z - ob.z) <= ob.halfD + p.radius * 0.45 &&
      p.y >= ob.height - 0.35 &&
      p.vy <= 0
    ) {
      groundY = Math.max(groundY, ob.height);
    }
  }

  if (p.y <= groundY) {
    p.y = groundY;
    p.vy = 0;
    p.onGround = true;
  } else {
    p.onGround = false;
  }

  // Bounce pads!
  for (const pad of arena.jumpPads) {
    if (Math.hypot(p.x - pad.x, p.z - pad.z) < pad.radius && p.y <= 0.45 && p.vy <= 1) {
      p.vy = 20;
      p.onGround = false;
      sound.geyser();
      addFloatingText(p.x, p.y + 2.5, p.z, 'GEYSER YEET!', '#59d8ff', 42);
    }
  }

  resolveArenaAndObstacles(p, p.radius, true);

  if ((mouse.down || touchInput.firing) && p.fireCooldown <= 0) {
    fireWeapon();
  }
}

function updateCameraAndViewmodel(dt) {
  const p = state.player;
  viewRecoil = Math.max(0, viewRecoil - dt * 3.8);

  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;

  if (state.camMode === 'fps') {
    playerAvatar.group.visible = false;
    viewModelMount.visible = true;

    const bob = p.onGround && (keys.has('KeyW') || keys.has('KeyS') || keys.has('KeyA') || keys.has('KeyD'))
      ? Math.sin(state.time * 13) * 0.04
      : 0;

    camera.position.set(p.x + shakeX, p.y + 1.72 + bob + shakeY, p.z);
    camera.rotation.y = p.yaw;
    camera.rotation.x = p.pitch;

    if (currentViewModel) {
      const weapon = getActiveWeapon();
      if (weapon.type === 'melee') {
        currentViewModel.rotation.x = -0.35 - viewRecoil * 1.15;
        currentViewModel.position.z = -viewRecoil * 0.16;
      } else {
        currentViewModel.rotation.x = viewRecoil * 0.25;
        currentViewModel.position.z = viewRecoil * 0.22;
      }
      if (weapon.id === 'nokia') {
        currentViewModel.rotation.z = Math.sin(state.time * 3) * 0.2 + viewRecoil * 2;
      }
    }
  } else {
    // 3rd-person action cam
    playerAvatar.group.visible = true;
    viewModelMount.visible = false;
    playerAvatar.group.position.set(p.x, p.y, p.z);
    playerAvatar.group.rotation.y = p.yaw;
    playerAvatar.shieldRing.visible = p.unoShield;
    playerAvatar.shieldRing.rotation.z += dt * 3;

    const moving = keys.has('KeyW') || keys.has('KeyS') || keys.has('KeyA') || keys.has('KeyD');
    const swing = moving ? Math.sin(state.time * 12) * 0.5 : 0;
    playerAvatar.leftLeg.rotation.x = swing;
    playerAvatar.rightLeg.rotation.x = -swing;

    // Over-the-right-shoulder 3rd-person camera so crosshair stays clear of the head
    const camDist = 6.0;
    const camHeight = 3.1;
    const shoulder = 1.05;
    const rightX = Math.cos(p.yaw);
    const rightZ = -Math.sin(p.yaw);
    const cx = p.x + Math.sin(p.yaw) * camDist + rightX * shoulder;
    const cz = p.z + Math.cos(p.yaw) * camDist + rightZ * shoulder;
    camera.position.set(cx + shakeX, p.y + camHeight + shakeY, cz);
    camera.rotation.y = p.yaw;
    camera.rotation.x = Math.max(-0.85, Math.min(0.45, p.pitch - 0.12));
  }
}

function updateWaveDirector(dt) {
  if (state.waveSpawned < state.waveKillsTarget) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnZombie();
      state.waveSpawned += 1;
      const baseRate = Math.max(0.26, 1.1 - state.wave * 0.06);
      state.spawnTimer = baseRate / getModeConfig().spawnMult;
    }
  } else if (state.zombies.length === 0) {
    if (!state.endlessMode && state.wave >= MAX_CAMPAIGN_LEVEL) {
      winGame();
      return;
    }
    if (!state.waveCleared) {
      state.waveCleared = true;
      state.waveCooldown = 2.2;
      sound.powerup();
      showWaveToast(`LEVEL ${state.wave} CLEARED!`, 'NEXT LEVEL INCOMING — +25 HP RESTORED!');
    } else {
      state.waveCooldown -= dt;
      if (state.waveCooldown <= 0) {
        beginWave(state.wave + 1);
      }
    }
  }
}

function updateZombies(dt) {
  const p = state.player;
  if (state.zombies.length >= 12) {
    memes.trigger('tooManyZombies', state.time);
  }
  const euroMult = state.activeChaos && state.activeChaos.id === 'eurobeat' ? 1.3 : 1;
  const bigHeadActive = state.activeChaos && state.activeChaos.id === 'bighead';
  const grav = state.activeChaos && state.activeChaos.id === 'lowgrav' ? 12 : 26;

  for (let i = state.zombies.length - 1; i >= 0; i--) {
    const z = state.zombies[i];
    if (z.hitFlash > 0) z.hitFlash -= dt;

    // Visual Big Brain scale & flash
    const targetHeadScale = bigHeadActive ? 2.25 : 1.0;
    z.rig.headPivot.scale.setScalar(targetHeadScale);
    z.rig.torso.material.emissiveIntensity = z.hitFlash > 0 ? 0.9 : z.type === 'boomer' ? 0.55 : 0;

    const dx = p.x - z.x;
    const dz = p.z - z.z;
    const dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist;
    const nz = dz / dist;

    // Ranged Karen / Boss attacks
    if (z.ranged) {
      z.shootTimer -= dt;
      if (z.shootTimer <= 0 && dist < 34) {
        z.shootTimer = z.isBoss ? 1.55 : 2.35;
        const shots = z.isBoss ? 3 : 1;
        for (let s = 0; s < shots; s++) {
          const spread = shots === 1 ? 0 : (s - 1) * 0.22;
          const baseAng = Math.atan2(dz, dx) + spread;
          const dir = new THREE.Vector3(Math.cos(baseAng), (p.y + 1.2 - (z.y + 1.8)) / (dist || 1), Math.sin(baseAng)).normalize();
          const mesh = createProjectileMesh('enemy', 0xff4d5a);
          mesh.position.set(z.x, z.y + 1.8, z.z);
          worldGroup.add(mesh);
          state.projectiles.push({
            fromEnemy: true,
            kind: 'enemy',
            mesh,
            vx: dir.x * 18,
            vy: dir.y * 18,
            vz: dir.z * 18,
            radius: z.isBoss ? 0.42 : 0.28,
            damage: z.isBoss ? 16 : 10,
            life: 2.8
          });
        }
        if (Math.random() < 0.35) {
          addFloatingText(z.x, z.y + 2.7, z.z, z.isBoss ? 'YEET!' : 'MANAGER!', '#ffcf48', 36);
        }
      }
    }

    if (z.summoner) {
      z.summonTimer -= dt;
      if (z.summonTimer <= 0 && state.zombies.length < 44) {
        z.summonTimer = z.isBoss ? 5.2 : 4.5;
        spawnZombie('runner', { x: z.x + 1.8, z: z.z + 1.8 });
        addFloatingText(z.x, z.y + 2.8, z.z, 'SPAWN DROP!', '#3bf0ff', 34);
      }
    }

    if (z.isBoss) {
      z.chargeTimer -= dt;
      if (z.chargeTimer <= 0) {
        z.chargeTimer = 4.2;
        z.knockVx += nx * 24;
        z.knockVz += nz * 24;
        addFloatingText(z.x, z.y + 4.4, z.z, 'COMIN THROUGH!', '#ff4d5a', 46);
      }
    }

    const moveFactor = z.type === 'karen' && dist < 13 ? 0.15 : 1;
    z.x += (nx * z.speed * euroMult * moveFactor + z.knockVx) * dt;
    z.z += (nz * z.speed * euroMult * moveFactor + z.knockVz) * dt;

    z.knockVx *= Math.pow(0.02, dt);
    z.knockVz *= Math.pow(0.02, dt);

    // Vertical gravity for flying zombies (Moon Physics / Bonk)
    z.vy -= grav * dt;
    z.y += z.vy * dt;
    if (z.y <= 0) {
      z.y = 0;
      z.vy = 0;
    }

    // Soft separation
    for (let j = i - 1; j >= 0; j--) {
      const o = state.zombies[j];
      const sdx = z.x - o.x;
      const sdz = z.z - o.z;
      const sdist = Math.hypot(sdx, sdz);
      const minDist = z.radius + o.radius;
      if (sdist > 0.001 && sdist < minDist) {
        const push = (minDist - sdist) * 0.45;
        const px = (sdx / sdist) * push;
        const pz = (sdz / sdist) * push;
        z.x += px;
        z.z += pz;
        o.x -= px;
        o.z -= pz;
      }
    }

    resolveArenaAndObstacles(z, z.radius, false);

    // Update 3D mesh, jaw chatter & walk animation
    z.rig.group.position.set(z.x, z.y, z.z);
    z.rig.group.rotation.y = Math.atan2(dx, dz);
    const swing = Math.sin(state.time * (z.speed * 2.1) + z.seed) * 0.55;
    z.rig.legL.rotation.x = swing;
    z.rig.legR.rotation.x = -swing;
    if (z.rig.jaw) {
      z.rig.jaw.position.y = -0.24 - Math.abs(Math.sin(state.time * 6 + z.seed)) * 0.08;
    }
    if (Math.random() < 0.0018) {
      sound.zombieGroan(0.3);
    }

    // Player collision
    const hitDist = Math.hypot(p.x - z.x, p.z - z.z);
    if (hitDist < p.radius + z.radius && Math.abs(p.y - z.y) < 2.1) {
      if (z.explodes) {
        killZombie(z);
      } else {
        hurtPlayer(z.damage, `Bonked by ${z.name}`);
      }
    }
  }
}

function updateProjectiles(dt) {
  const lowGrav = state.activeChaos && state.activeChaos.id === 'lowgrav' ? 2.6 : 1;

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const b = state.projectiles[i];
    b.life -= dt;
    b.mesh.position.x += b.vx * dt;
    b.mesh.position.y += b.vy * dt;
    b.mesh.position.z += b.vz * dt;

    if (b.kind === 'nokia' || b.kind === 'taco') {
      b.mesh.rotation.x += dt * 12;
      b.mesh.rotation.y += dt * 10;
    }

    const pos = b.mesh.position;

    // Bounce Nokia off arena walls
    if (b.kind === 'nokia') {
      if (Math.abs(pos.x) > arena.arenaHalf && b.bounces > 0) {
        b.vx *= -1;
        b.bounces -= 1;
        sound.ricochet();
      }
      if (Math.abs(pos.z) > arena.arenaHalf && b.bounces > 0) {
        b.vz *= -1;
        b.bounces -= 1;
        sound.ricochet();
      }
      if (pos.y < 0.35 && b.vy < 0) {
        b.vy *= -0.8;
        pos.y = 0.35;
      }
    }

    // Remove on floor / out of bounds / expired
    const outOfBounds = Math.abs(pos.x) > arena.arenaHalf + 2 || Math.abs(pos.z) > arena.arenaHalf + 2 || pos.y < 0.08 || pos.y > 40;
    if (b.life <= 0 || (b.kind !== 'nokia' && outOfBounds)) {
      if (b.kind === 'dubstep' && pos.y <= 0.15) {
        explodeAt(pos.x, 0.5, pos.z, b.explosiveRadius, b.damage, 0x3bf0ff, false);
      }
      worldGroup.remove(b.mesh);
      state.projectiles.splice(i, 1);
      continue;
    }

    // Obstacle hit
    let hitObs = false;
    for (const ob of arena.obstacles) {
      if (
        Math.abs(pos.x - ob.x) <= ob.halfW + b.radius &&
        Math.abs(pos.z - ob.z) <= ob.halfD + b.radius &&
        pos.y <= ob.height
      ) {
        hitObs = true;
        break;
      }
    }
    if (hitObs) {
      if (b.kind === 'dubstep') {
        explodeAt(pos.x, pos.y, pos.z, b.explosiveRadius, b.damage, 0x3bf0ff, false);
      }
      if (b.kind === 'nokia' && b.bounces > 0) {
        b.vx *= -1;
        b.vz *= -1;
        b.bounces -= 1;
      } else {
        worldGroup.remove(b.mesh);
        state.projectiles.splice(i, 1);
        continue;
      }
    }

    if (b.fromEnemy) {
      const p = state.player;
      if (Math.hypot(pos.x - p.x, pos.z - p.z) < b.radius + p.radius && pos.y >= p.y && pos.y <= p.y + 2.2) {
        hurtPlayer(b.damage, 'Ratioed by a Karen Projectile');
        worldGroup.remove(b.mesh);
        state.projectiles.splice(i, 1);
      }
      continue;
    }

    // Player projectile vs zombies
    const bigHeadMult = state.activeChaos && state.activeChaos.id === 'bighead' ? 1.35 : 1;
    for (let j = state.zombies.length - 1; j >= 0; j--) {
      const z = state.zombies[j];
      if (b.hitIds && b.hitIds.has(z)) continue;
      const hDist = Math.hypot(pos.x - z.x, pos.z - z.z);
      const maxH = (z.isBoss ? 4.4 : 2.35) * bigHeadMult;
      if (hDist < b.radius + z.radius * bigHeadMult && pos.y >= z.y && pos.y <= z.y + maxH) {
        if (b.kind === 'dubstep') {
          explodeAt(pos.x, 0.7, pos.z, b.explosiveRadius, b.damage, 0x3bf0ff, false);
          worldGroup.remove(b.mesh);
          state.projectiles.splice(i, 1);
          break;
        }

        const ang = Math.atan2(b.vz, b.vx);
        damageZombie(z, b.damage, Math.cos(ang) * b.knockback * lowGrav, Math.sin(ang) * b.knockback * lowGrav);

        if (b.kind === 'nokia' && b.bounces > 0 && state.zombies.length > 0) {
          b.bounces -= 1;
          const next = state.zombies[Math.floor(Math.random() * state.zombies.length)];
          if (next && next !== z) {
            const toNext = new THREE.Vector3(next.x - pos.x, (next.y + 1.2) - pos.y, next.z - pos.z).normalize();
            const spd = Math.hypot(b.vx, b.vy, b.vz);
            b.vx = toNext.x * spd;
            b.vy = toNext.y * spd;
            b.vz = toNext.z * spd;
          }
        }

        if (b.hitIds) b.hitIds.add(z);
        b.pierce -= 1;
        if (b.pierce <= 0) {
          worldGroup.remove(b.mesh);
          state.projectiles.splice(i, 1);
          break;
        }
      }
    }
  }
}

function updatePickups(dt) {
  const p = state.player;
  const magnetRange = 4.5 * (1 + state.perkLevels.magnet * 0.6);

  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const item = state.pickups[i];
    item.life -= dt;
    if (item.life <= 0) {
      worldGroup.remove(item.mesh);
      state.pickups.splice(i, 1);
      continue;
    }

    item.mesh.rotation.y += dt * 3.2;
    item.mesh.position.y = item.y + Math.sin(state.time * 4 + item.x) * 0.18;

    const dx = p.x - item.x;
    const dz = p.z - item.z;
    const dist = Math.hypot(dx, dz) || 1;

    if (dist < magnetRange) {
      item.x += (dx / dist) * 18 * dt;
      item.z += (dz / dist) * 18 * dt;
      item.mesh.position.x = item.x;
      item.mesh.position.z = item.z;
    }

    if (dist < p.radius + 1.0 && Math.abs(p.y - item.y) < 2.4) {
      if (item.kind === 'coin') {
        state.coins += item.value;
        sound.coin();
        addFloatingText(p.x, p.y + 2.3, p.z, `+${item.value} COIN`, '#ffd447', 34);
      } else if (item.kind === 'medkit') {
        p.hp = Math.min(p.maxHp, p.hp + 30);
        sound.powerup();
        addFloatingText(p.x, p.y + 2.4, p.z, item.label || '+30 HP', '#4dff88', 40);
      } else if (item.kind === 'dew') {
        p.dewTimer = 9;
        sound.airhorn();
        addFloatingText(p.x, p.y + 2.5, p.z, 'GAMER FUEL OVERDRIVE!', '#4dff88', 44);
      } else if (item.kind === 'uno') {
        p.unoShield = true;
        sound.powerup();
        addFloatingText(p.x, p.y + 2.5, p.z, 'UNO REVERSE EQUIPPED!', '#ffd447', 42);
      } else if (item.kind === 'stonks') {
        p.stonksTimer = 11;
        sound.powerup();
        addFloatingText(p.x, p.y + 2.5, p.z, 'STONKS 2X COINS!', '#ff4fd8', 42);
      } else if (item.kind === 'magnet') {
        sound.powerup();
        addFloatingText(p.x, p.y + 2.5, p.z, 'YOINK!!', '#3bf0ff', 44);
        for (const other of state.pickups) {
          if (other.kind === 'coin') {
            other.x = p.x;
            other.z = p.z;
          }
        }
      }
      worldGroup.remove(item.mesh);
      state.pickups.splice(i, 1);
    }
  }
}

function updateAirstrikes(dt) {
  for (let i = state.airstrikes.length - 1; i >= 0; i--) {
    const a = state.airstrikes[i];
    a.timer -= dt;
    const pct = Math.max(0, a.timer / a.maxTimer);
    a.meteor.position.y = 0.8 + pct * 24;
    a.meteor.rotation.x += dt * 8;
    a.meteor.rotation.y += dt * 6;
    if (a.timer <= 0) {
      worldGroup.remove(a.ring);
      worldGroup.remove(a.meteor);
      explodeAt(a.x, 0.8, a.z, 6.2, 120, 0xffd447, false);
      addFloatingText(a.x, 2.5, a.z, 'GIGABONK!', '#ffd447', 44);
      state.airstrikes.splice(i, 1);
    }
  }
}

function updateHazards(dt) {
  const p = state.player;
  for (let i = state.hazards.length - 1; i >= 0; i--) {
    const h = state.hazards[i];
    h.life -= dt;
    h.tick -= dt;
    if (h.life <= 0) {
      worldGroup.remove(h.mesh);
      state.hazards.splice(i, 1);
      continue;
    }
    if (h.tick <= 0) {
      h.tick = 0.45;
      for (const z of state.zombies) {
        if (Math.hypot(z.x - h.x, z.z - h.z) < h.radius + z.radius * 0.5 && z.y < 0.8) {
          damageZombie(z, 14, 0, 0, 'SPICY!');
        }
      }
      if (Math.hypot(p.x - h.x, p.z - h.z) < h.radius && p.y < 0.5) {
        hurtPlayer(6, 'Melted in Hot Sauce');
      }
    }
  }
}

function updateVfx(dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life -= dt;
    pt.vy -= 18 * dt;
    pt.mesh.position.x += pt.vx * dt;
    pt.mesh.position.y += pt.vy * dt;
    pt.mesh.position.z += pt.vz * dt;
    pt.mesh.scale.setScalar(Math.max(0.01, pt.life / pt.maxLife));
    if (pt.life <= 0) {
      worldGroup.remove(pt.mesh);
      state.particles.splice(i, 1);
    }
  }

  for (let i = state.shockwaves.length - 1; i >= 0; i--) {
    const sw = state.shockwaves[i];
    sw.life -= dt;
    const progress = 1 - sw.life / sw.maxLife;
    sw.mesh.scale.setScalar(Math.max(0.1, progress * sw.maxRadius));
    sw.mesh.material.opacity = Math.max(0, sw.life / sw.maxLife);
    if (sw.life <= 0) {
      worldGroup.remove(sw.mesh);
      state.shockwaves.splice(i, 1);
    }
  }

  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.life -= dt;
    ft.sprite.position.y += ft.vy * dt;
    ft.sprite.material.opacity = Math.max(0, ft.life / ft.maxLife);
    if (ft.life <= 0) {
      worldGroup.remove(ft.sprite);
      ft.sprite.material.map.dispose();
      ft.sprite.material.dispose();
      state.floatingTexts.splice(i, 1);
    }
  }
}

function syncHud() {
  const p = state.player;
  if (!p) return;

  const hpPct = Math.max(0, (p.hp / p.maxHp) * 100);
  el.hpBar.style.width = `${hpPct}%`;
  el.hpText.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
  el.hpCard.classList.toggle('hp-warn', hpPct > 30 && hpPct <= 55);
  el.hpCard.classList.toggle('hp-danger', hpPct <= 30);

  const ultPct = Math.floor(state.chaosCharge);
  el.chaosBar.style.width = `${ultPct}%`;
  el.chaosText.textContent = ultPct >= 100 ? 'READY! [E / RMB]' : `${ultPct}%`;
  el.chaosPill.classList.toggle('chaos-ready', ultPct >= 100);
  el.touchUlt.classList.toggle('ready', ultPct >= 100);

  el.dashBadge.textContent = p.dashCooldown <= 0 ? '⚡ DASH [SHIFT]: READY' : `⚡ DASH: ${p.dashCooldown.toFixed(1)}s`;
  el.shieldBadge.classList.toggle('hidden', !p.unoShield);
  el.dewBadge.classList.toggle('hidden', p.dewTimer <= 0);
  if (p.dewTimer > 0) el.dewBadge.textContent = `🥤 GAMER FUEL ${p.dewTimer.toFixed(1)}s`;

  const remaining = Math.max(0, state.waveKillsTarget - state.waveSpawned) + state.zombies.length;
  el.waveLabel.textContent = state.endlessMode ? `🔥 ENDLESS LV.${state.wave}` : `🏆 LEVEL ${state.wave} / ${MAX_CAMPAIGN_LEVEL}`;
  el.zombiesLeft.textContent = `${remaining} LEFT`;
  el.killsText.textContent = String(state.kills);
  el.scoreLabel.textContent = state.score.toLocaleString();
  el.coinsText.textContent = String(state.coins);

  const cInt = Math.floor(state.combo);
  el.comboBadge.textContent = cInt >= 8 ? `x${cInt} MLG!` : `x${cInt}`;
  el.comboCard.classList.toggle('hot', cInt >= 3);

  if (state.activeChaos) {
    el.chaosEventBanner.classList.remove('hidden');
    el.chaosEventText.textContent = `${state.activeChaos.title} (${Math.ceil(state.activeChaos.timer)}s)`;
    el.chaosFrame.classList.remove('hidden');
  } else {
    el.chaosEventBanner.classList.add('hidden');
    el.chaosFrame.classList.add('hidden');
  }

  const boss = state.zombies.find((z) => z.isBoss);
  if (boss) {
    el.bossHud.classList.remove('hidden');
    el.bossName.textContent = boss.name;
    el.bossBar.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
  } else {
    el.bossHud.classList.add('hidden');
  }
}

function selectWeapon(idx) {
  const w = WEAPONS[idx];
  if (!w || !state.unlockedWeapons.has(w.id)) return;
  state.activeWeaponIndex = idx;
  setViewModel(w.id);
  renderWeaponBar();
}

function renderWeaponBar() {
  el.weaponBar.innerHTML = '';
  WEAPONS.forEach((w, idx) => {
    const unlocked = state.unlockedWeapons.has(w.id);
    const lvl = state.weaponLevels[w.id] || 1;
    const reqLvl = WEAPON_UNLOCK_LEVEL[w.id] || 1;
    const btn = document.createElement('button');
    btn.className = `weapon-slot${unlocked ? '' : ' locked'}${idx === state.activeWeaponIndex ? ' active' : ''}`;
    btn.innerHTML = `
      <div class="weapon-slot-top">
        <span>[${w.key}] ${w.icon}</span>
        <span>${unlocked ? `Lv.${lvl}` : `LVL ${reqLvl}`}</span>
      </div>
      <div class="weapon-slot-name">${w.name}</div>
    `;
    btn.addEventListener('click', () => {
      if (unlocked) selectWeapon(idx);
    });
    el.weaponBar.appendChild(btn);
  });
}

function toggleCameraMode() {
  state.camMode = state.camMode === 'fps' ? 'tps' : 'fps';
  el.btnCam.textContent = state.camMode === 'fps' ? '📷 FPS [V]' : '📷 3RD [V]';
}

function togglePause() {
  if (state.phase === 'playing') {
    state.phase = 'paused';
    mouse.down = false;
    touchInput.firing = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    el.pointerHint.classList.add('hidden');
    el.screenPause.classList.remove('hidden');
    syncTouchVisibility();
  } else if (state.phase === 'paused') {
    state.phase = 'playing';
    el.screenPause.classList.add('hidden');
    updatePointerHint();
    syncTouchVisibility();
  }
}

// Input Listeners
window.addEventListener('keydown', (e) => {
  keys.add(e.code);

  if (e.code === 'Space' && state.phase === 'playing') {
    e.preventDefault();
    const p = state.player;
    if (p.onGround) {
      const moon = state.activeChaos && state.activeChaos.id === 'lowgrav' ? 1.35 : 1;
      p.vy = 11.2 * moon;
      p.onGround = false;
      sound.jump();
    }
  } else if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && state.phase === 'playing') {
    triggerDash();
  } else if (e.code === 'KeyE' && state.phase === 'playing') {
    triggerUltimate();
  } else if (e.code === 'KeyV' && state.phase === 'playing') {
    toggleCameraMode();
  } else if (e.code === 'KeyP' || e.code === 'Escape') {
    togglePause();
  } else if (e.code === 'KeyM') {
    const on = sound.toggleMusic();
    el.btnMusic.textContent = `🎵 BEAT: ${on ? 'ON' : 'OFF'}`;
  } else if (e.key >= '1' && e.key <= '6' && state.phase === 'playing') {
    selectWeapon(Number(e.key) - 1);
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('mousemove', (e) => {
  if (state.phase !== 'playing' || !state.player) return;
  const p = state.player;
  if (document.pointerLockElement === canvas) {
    p.yaw -= e.movementX * 0.0024;
    p.pitch = Math.max(-1.15, Math.min(1.15, p.pitch - e.movementY * 0.0022));
  } else if (mouse.down && mouse.lastX !== null) {
    p.yaw -= (e.clientX - mouse.lastX) * 0.004;
    p.pitch = Math.max(-1.15, Math.min(1.15, p.pitch - (e.clientY - mouse.lastY) * 0.0035));
  }
  mouse.lastX = e.clientX;
  mouse.lastY = e.clientY;
});

canvas.addEventListener('mousedown', (e) => {
  sound.ensureContext();
  if (state.phase === 'playing' && document.pointerLockElement !== canvas && canvas.requestPointerLock) {
    try {
      Promise.resolve(canvas.requestPointerLock()).catch(() => {});
    } catch {
      // Ignore pointer lock rejection in restricted contexts
    }
  }
  if (e.button === 0) mouse.down = true;
  if (e.button === 2 && state.phase === 'playing') triggerUltimate();
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouse.down = false;
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('wheel', (e) => {
  if (state.phase !== 'playing') return;
  const dir = e.deltaY > 0 ? 1 : -1;
  for (let step = 1; step <= WEAPONS.length; step++) {
    const next = (state.activeWeaponIndex + dir * step + WEAPONS.length) % WEAPONS.length;
    if (state.unlockedWeapons.has(WEAPONS[next].id)) {
      selectWeapon(next);
      break;
    }
  }
});

// UI Buttons
document.querySelectorAll('.mode-card').forEach((card) => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.mode-card').forEach((c) => c.classList.remove('active'));
    card.classList.add('active');
    state.mode = card.dataset.mode;
  });
});

document.getElementById('btn-start').addEventListener('click', startNewRun);
document.getElementById('btn-retry').addEventListener('click', startNewRun);
document.getElementById('btn-win-retry').addEventListener('click', startNewRun);
document.getElementById('btn-restart-pause').addEventListener('click', startNewRun);
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-pause').addEventListener('click', togglePause);
el.btnCam.addEventListener('click', toggleCameraMode);
el.btnTouch.addEventListener('click', () => {
  touchInput.enabled = !touchInput.enabled;
  updatePointerHint();
  syncTouchVisibility();
});

document.getElementById('btn-full').addEventListener('click', () => {
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {});
  } else if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
});

document.getElementById('btn-endless').addEventListener('click', () => {
  state.endlessMode = true;
  state.phase = 'playing';
  el.screenWin.classList.add('hidden');
  el.crosshair.classList.remove('hidden');
  updatePointerHint();
  syncTouchVisibility();
  beginWave(state.wave + 1);
  syncHud();
});

document.getElementById('btn-win-menu').addEventListener('click', () => {
  state.phase = 'start';
  el.screenWin.classList.add('hidden');
  el.hudTop.classList.add('hidden');
  el.hudBottom.classList.add('hidden');
  el.crosshair.classList.add('hidden');
  el.pointerHint.classList.add('hidden');
  syncTouchVisibility();
  el.screenStart.classList.remove('hidden');
});

// Mobile Virtual Joystick & Touch Look / Fire-Drag-to-Aim / Actions
let joyTouchId = null;
let lookTouchId = null;
let lookLastX = 0;
let lookLastY = 0;
let fireTouchId = null;
let fireLastX = 0;
let fireLastY = 0;

function updateJoystick(clientX, clientY) {
  const rect = el.joyBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.42;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  el.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  const nx = dx / maxR;
  const ny = -dy / maxR;
  const mag = Math.hypot(nx, ny);
  if (mag < 0.12) {
    touchInput.moveX = 0;
    touchInput.moveY = 0;
  } else {
    touchInput.moveX = nx;
    touchInput.moveY = ny;
  }
}

el.joyBase.addEventListener('touchstart', (e) => {
  e.preventDefault();
  sound.ensureContext();
  const t = e.changedTouches[0];
  joyTouchId = t.identifier;
  updateJoystick(t.clientX, t.clientY);
}, { passive: false });

window.addEventListener('touchmove', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      updateJoystick(t.clientX, t.clientY);
    } else if (t.identifier === lookTouchId && state.phase === 'playing' && state.player) {
      const dx = t.clientX - lookLastX;
      const dy = t.clientY - lookLastY;
      state.player.yaw -= dx * 0.0062;
      state.player.pitch = Math.max(-1.15, Math.min(1.15, state.player.pitch - dy * 0.005));
      lookLastX = t.clientX;
      lookLastY = t.clientY;
    } else if (t.identifier === fireTouchId && state.phase === 'playing' && state.player) {
      // Drag on FIRE button aims smoothly while shooting!
      const dx = t.clientX - fireLastX;
      const dy = t.clientY - fireLastY;
      state.player.yaw -= dx * 0.0058;
      state.player.pitch = Math.max(-1.15, Math.min(1.15, state.player.pitch - dy * 0.0046));
      fireLastX = t.clientX;
      fireLastY = t.clientY;
    }
  }
}, { passive: false });

window.addEventListener('touchend', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      joyTouchId = null;
      touchInput.moveX = 0;
      touchInput.moveY = 0;
      el.joyKnob.style.transform = 'translate(0px, 0px)';
    } else if (t.identifier === lookTouchId) {
      lookTouchId = null;
    } else if (t.identifier === fireTouchId) {
      fireTouchId = null;
      touchInput.firing = false;
    }
  }
});

window.addEventListener('touchcancel', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      joyTouchId = null;
      touchInput.moveX = 0;
      touchInput.moveY = 0;
      el.joyKnob.style.transform = 'translate(0px, 0px)';
    } else if (t.identifier === lookTouchId) {
      lookTouchId = null;
    } else if (t.identifier === fireTouchId) {
      fireTouchId = null;
      touchInput.firing = false;
    }
  }
});

el.touchLookZone.addEventListener('touchstart', (e) => {
  e.preventDefault();
  sound.ensureContext();
  const t = e.changedTouches[0];
  lookTouchId = t.identifier;
  lookLastX = t.clientX;
  lookLastY = t.clientY;
}, { passive: false });

el.touchFire.addEventListener('touchstart', (e) => {
  e.preventDefault();
  sound.ensureContext();
  const t = e.changedTouches[0];
  fireTouchId = t.identifier;
  fireLastX = t.clientX;
  fireLastY = t.clientY;
  touchInput.firing = true;
}, { passive: false });
el.touchFire.addEventListener('touchend', () => { fireTouchId = null; touchInput.firing = false; });
el.touchFire.addEventListener('touchcancel', () => { fireTouchId = null; touchInput.firing = false; });

el.touchJump.addEventListener('touchstart', (e) => {
  e.preventDefault();
  const p = state.player;
  if (p && p.onGround && state.phase === 'playing') {
    const moon = state.activeChaos && state.activeChaos.id === 'lowgrav' ? 1.35 : 1;
    p.vy = 11.2 * moon;
    p.onGround = false;
    sound.jump();
  }
}, { passive: false });

el.touchDash.addEventListener('touchstart', (e) => {
  e.preventDefault();
  if (state.phase === 'playing') triggerDash();
}, { passive: false });

el.touchUlt.addEventListener('touchstart', (e) => {
  e.preventDefault();
  if (state.phase === 'playing') triggerUltimate();
}, { passive: false });

document.getElementById('btn-main-menu').addEventListener('click', () => {
  state.phase = 'start';
  el.screenGameover.classList.add('hidden');
  el.hudTop.classList.add('hidden');
  el.hudBottom.classList.add('hidden');
  el.crosshair.classList.add('hidden');
  el.pointerHint.classList.add('hidden');
  syncTouchVisibility();
  el.screenStart.classList.remove('hidden');
});

el.btnMusic.addEventListener('click', () => {
  const on = sound.toggleMusic();
  el.btnMusic.textContent = `🎵 BEAT: ${on ? 'ON' : 'OFF'}`;
});

el.btnSfx.addEventListener('click', () => {
  const on = sound.toggleSfx();
  el.btnSfx.textContent = on ? '🔊 SFX' : '🔇 SFX';
});

// Main Animation Loop (CSM + Dynamic Reflections + God Rays + Fire Flicker)
let lastTime = performance.now();
let frameCount = 0;

function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  frameCount += 1;

  if (state.phase === 'start') {
    state.time += dt;
    const t = state.time * 0.22;
    camera.position.set(Math.sin(t) * 28, 14, Math.cos(t) * 28);
    camera.lookAt(0, 2, 0);
  } else {
    update(dt);
  }

  // Update God Rays, Fire Barrels & Puddle Ripples
  if (arena.godRays) {
    arena.godRays.rayMat.uniforms.uTime.value = state.time;
  }
  if (arena.fireBarrels) {
    for (let i = 0; i < arena.fireBarrels.length; i++) {
      const fb = arena.fireBarrels[i];
      fb.fireCore.scale.y = 0.8 + Math.sin(state.time * 16 + i * 2.1) * 0.25;
      fb.fireCore.rotation.y += dt * 4;
    }
  }
  if (arena.reflections) {
    const { cubeCamera, puddle, puddleMat } = arena.reflections;
    puddleMat.uniforms.uTime.value = state.time;
    if (state.player) {
      const dPuddle = Math.hypot(state.player.x, state.player.z);
      puddleMat.uniforms.uRippleCenter.value.set(state.player.x, state.player.z);
      puddleMat.uniforms.uRippleStrength.value = dPuddle < 6.0 ? 1.0 : 0.0;
    }
    if (frameCount % 4 === 0) {
      puddle.visible = false;
      cubeCamera.update(renderer, scene);
      puddle.visible = true;
    }
  }

  csm.update();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
