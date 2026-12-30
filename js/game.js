import * as THREE from '../vendor/three/three.module.js';
import { CSM } from '../vendor/three/jsm/csm/CSM.js';
import { sound } from './audio.js?v=20261230c';
import { memes } from './memes.js?v=20261230c';
import {
  initFirebaseAuth,
  signInWithGoogle,
  signOutGoogle,
  loadCloudProgress,
  saveCloudProgress
} from './firebase.js?v=20261230c';
import {
  WEAPONS,
  ZOMBIE_TYPES,
  BOSS_TYPES,
  CHAOS_EVENTS,
  MEME_HIT_WORDS,
  KILLFEED_VERBS
} from './data.js?v=20261230c';
import {
  makeTextSprite,
  createArena3D,
  createPlayerMesh,
  createViewModel,
  createZombieMesh,
  createProjectileMesh,
  createTracerBeam,
  createPickupMesh
} from './models3d.js?v=20261230c';

const STORAGE_KEY = 'zombie_chaos_best_score_v1';
const ARMORY_STORAGE_KEY = 'zombie_chaos_armory_v1';
const SETTINGS_STORAGE_KEY = 'zombie_chaos_settings_v1';
const MAX_CAMPAIGN_LEVEL = 10;

const DEFAULT_SETTINGS = {
  touchSens: 1.0,
  mouseSens: 1.0,
  swipeBoost: true,
  sfxEnabled: true,
  musicEnabled: true,
  sfxVol: 90,
  musicVol: 52,
  difficulty: 'normal',
  autoMemes: true
};

const DIFFICULTY_LEVELS = {
  easy: {
    label: 'EASY',
    desc: 'Less zombies (0.6x horde) • Calmer spawns & lighter damage.',
    countMult: 0.6,
    spawnMult: 0.78,
    hpMult: 0.8,
    dmgMult: 0.75,
    rewardMult: 0.9
  },
  normal: {
    label: 'NORMAL',
    desc: 'Balanced zombie waves & damage.',
    countMult: 1.0,
    spawnMult: 1.0,
    hpMult: 1.0,
    dmgMult: 1.0,
    rewardMult: 1.0
  },
  hard: {
    label: 'HARD',
    desc: 'More zombies (1.6x horde) • Faster spawns & +35% Loot.',
    countMult: 1.6,
    spawnMult: 1.45,
    hpMult: 1.2,
    dmgMult: 1.25,
    rewardMult: 1.35
  }
};

function getDifficultyConfig() {
  return DIFFICULTY_LEVELS[settings.difficulty] || DIFFICULTY_LEVELS.normal;
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    const validDiff = parsed.difficulty === 'easy' || parsed.difficulty === 'hard' ? parsed.difficulty : 'normal';
    return {
      touchSens: Math.min(2.5, Math.max(0.4, Number(parsed.touchSens) || DEFAULT_SETTINGS.touchSens)),
      mouseSens: Math.min(2.5, Math.max(0.3, Number(parsed.mouseSens) || DEFAULT_SETTINGS.mouseSens)),
      swipeBoost: parsed.swipeBoost !== undefined ? Boolean(parsed.swipeBoost) : DEFAULT_SETTINGS.swipeBoost,
      sfxEnabled: parsed.sfxEnabled !== undefined ? Boolean(parsed.sfxEnabled) : DEFAULT_SETTINGS.sfxEnabled,
      musicEnabled: parsed.musicEnabled !== undefined ? Boolean(parsed.musicEnabled) : DEFAULT_SETTINGS.musicEnabled,
      sfxVol: parsed.sfxVol !== undefined ? Math.min(100, Math.max(0, Number(parsed.sfxVol) || 0)) : DEFAULT_SETTINGS.sfxVol,
      musicVol: parsed.musicVol !== undefined ? Math.min(100, Math.max(0, Number(parsed.musicVol) || 0)) : DEFAULT_SETTINGS.musicVol,
      difficulty: validDiff,
      autoMemes: parsed.autoMemes !== undefined ? Boolean(parsed.autoMemes) : DEFAULT_SETTINGS.autoMemes
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

const settings = loadSettings();
sound.setSfxEnabled(settings.sfxEnabled);
sound.setMusicEnabled(settings.musicEnabled);
sound.setSfxVolume(settings.sfxVol / 100);
sound.setMusicVolume(settings.musicVol / 100);

function detectMobileViewport() {
  return (
    ('ontouchstart' in window) ||
    navigator.maxTouchPoints > 0 ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    window.innerWidth <= 900
  );
}

const isMobileDevice = detectMobileViewport();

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
scene.background = new THREE.Color(0x4c627d);
scene.fog = new THREE.FogExp2(0x9a8c8a, 0.0058);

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
let hitmarkerTimer = 0;
let bloomTimer = 0;
let swayX = 0;
let swayY = 0;

// 3rd-person player avatar
const playerAvatar = createPlayerMesh(setupCsmMat);
playerAvatar.group.visible = false;
scene.add(playerAvatar.group);

// UI Elements
const el = {
  chaosFrame: document.getElementById('chaos-frame'),
  damageArcs: document.getElementById('damage-arcs'),
  offscreenChevrons: document.getElementById('offscreen-chevrons'),
  crosshair: document.getElementById('crosshair'),
  hitmarker: document.getElementById('hitmarker'),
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
  dashState: document.querySelector('#dash-badge .ab-state'),
  shieldBadge: document.getElementById('shield-badge'),
  dewBadge: document.getElementById('dew-badge'),
  waveLabel: document.getElementById('wave-label'),
  zombiesLeft: document.getElementById('zombies-left'),
  killsText: document.getElementById('kills-text'),
  scoreLabel: document.getElementById('score-label'),
  comboCard: document.getElementById('combo-card'),
  comboBadge: document.getElementById('combo-badge'),
  bossHud: document.getElementById('boss-hud'),
  bossName: document.getElementById('boss-name'),
  bossBar: document.getElementById('boss-bar'),
  killfeed: document.getElementById('killfeed'),
  weaponBar: document.getElementById('weapon-bar'),
  mobWpnPrev: document.getElementById('mob-wpn-prev'),
  mobWpnNext: document.getElementById('mob-wpn-next'),
  mobWpnCycle: document.getElementById('mob-wpn-cycle'),
  mobWpnIcon: document.getElementById('mob-wpn-icon'),
  mobWpnName: document.getElementById('mob-wpn-name'),
  mobWpnLvl: document.getElementById('mob-wpn-lvl'),
  mobWpnDots: document.getElementById('mob-wpn-dots'),
  screenStart: document.getElementById('screen-start'),
  screenStore: document.getElementById('screen-store'),
  screenPause: document.getElementById('screen-pause'),
  screenSnazzy: document.getElementById('screen-snazzy'),
  snazzyStepAsk: document.getElementById('snazzy-step-ask'),
  snazzyStepCelebrate: document.getElementById('snazzy-step-celebrate'),
  btnSnazzyYes: document.getElementById('btn-snazzy-yes'),
  btnSnazzyNo: document.getElementById('btn-snazzy-no'),
  btnSnazzyClose: document.getElementById('btn-snazzy-close'),
  screenWin: document.getElementById('screen-win'),
  screenGameover: document.getElementById('screen-gameover'),
  bestScoreStart: document.getElementById('best-score-start'),
  lobbyCoins: document.getElementById('lobby-coins'),
  lobbyEquippedName: document.getElementById('lobby-equipped-name'),
  btnGoogleSignIn: document.getElementById('btn-google-signin'),
  btnGoogleSignOut: document.getElementById('btn-google-signout'),
  userProfilePill: document.getElementById('user-profile-pill'),
  userAvatar: document.getElementById('user-avatar'),
  userName: document.getElementById('user-name'),
  authStatus: document.getElementById('auth-status'),
  storeGrid: document.getElementById('store-grid'),
  storeCoins: document.getElementById('store-coins'),
  storeEquippedLabel: document.getElementById('store-equipped-label'),
  waveToast: document.getElementById('wave-toast'),
  waveToastTitle: document.getElementById('wave-toast-title'),
  waveToastSub: document.getElementById('wave-toast-sub'),
  memeToast: document.getElementById('meme-toast'),
  memeToastTitle: document.getElementById('meme-toast-title'),
  memeToastText: document.getElementById('meme-toast-text'),
  touchControls: document.getElementById('touch-controls'),
  joyZone: document.getElementById('joy-zone'),
  joyBase: document.getElementById('joy-base'),
  joyKnob: document.getElementById('joy-knob'),
  touchLookZone: document.getElementById('touch-look-zone'),
  touchFire: document.getElementById('touch-fire'),
  touchJump: document.getElementById('touch-jump'),
  touchDash: document.getElementById('touch-dash'),
  touchDashCd: document.getElementById('touch-dash-cd'),
  touchUlt: document.getElementById('touch-ult'),
  touchUltPct: document.getElementById('touch-ult-pct'),
  btnCam: document.getElementById('btn-cam'),
  btnMusic: document.getElementById('btn-music'),
  btnSfx: document.getElementById('btn-sfx'),
  btnLobbySettings: document.getElementById('btn-lobby-settings'),
  pauseKicker: document.getElementById('pause-kicker'),
  pauseTitle: document.getElementById('pause-title'),
  btnResume: document.getElementById('btn-resume'),
  btnRestartPause: document.getElementById('btn-restart-pause'),
  rangeTouchSens: document.getElementById('range-touch-sens'),
  valTouchSens: document.getElementById('val-touch-sens'),
  rangeMouseSens: document.getElementById('range-mouse-sens'),
  valMouseSens: document.getElementById('val-mouse-sens'),
  btnSwipeBoost: document.getElementById('btn-swipe-boost'),
  btnSensReset: document.getElementById('btn-sens-reset'),
  rangeSfxVol: document.getElementById('range-sfx-vol'),
  valSfxVol: document.getElementById('val-sfx-vol'),
  rangeMusicVol: document.getElementById('range-music-vol'),
  valMusicVol: document.getElementById('val-music-vol'),
  difficultySelector: document.getElementById('difficulty-selector'),
  diffDesc: document.getElementById('diff-desc'),
  btnAutoMemes: document.getElementById('btn-auto-memes')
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

function applyLayoutMode() {
  const useMobile = detectMobileViewport();
  touchInput.enabled = useMobile;
  document.body.classList.toggle('layout-mobile', useMobile);
  document.body.classList.toggle('layout-desktop', !useMobile);

  if (typeof syncTouchVisibility === 'function') syncTouchVisibility();
  if (typeof updatePointerHint === 'function') updatePointerHint();
}

function handleResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  applyLayoutMode();
}
window.addEventListener('resize', handleResize);

let currentUser = null;

function setAuthStatus(msg = '', isError = false) {
  if (!el.authStatus) return;
  if (!msg) {
    el.authStatus.textContent = '';
    el.authStatus.classList.add('hidden');
    el.authStatus.classList.remove('error');
    return;
  }
  el.authStatus.textContent = msg;
  el.authStatus.classList.remove('hidden');
  el.authStatus.classList.toggle('error', isError);
}

function getArmoryKey(uid = null) {
  return uid ? `${ARMORY_STORAGE_KEY}_${uid}` : ARMORY_STORAGE_KEY;
}

function loadArmory(uid = null) {
  try {
    const raw = localStorage.getItem(getArmoryKey(uid));
    if (raw) {
      const parsed = JSON.parse(raw);
      const owned = Array.isArray(parsed.owned) && parsed.owned.length > 0 ? parsed.owned : ['blaster', 'bonk'];
      const upgrades = parsed.upgrades && typeof parsed.upgrades === 'object' ? parsed.upgrades : {};
      owned.forEach((id) => {
        if (!upgrades[id]) upgrades[id] = 1;
      });
      const equippedId = owned.includes(parsed.equippedId) ? parsed.equippedId : owned[0];
      return {
        coins: Math.max(0, Number(parsed.coins) || 0),
        owned,
        upgrades,
        equippedId
      };
    }
  } catch {
    // Fallback to default armory
  }
  return {
    coins: 150,
    owned: ['blaster', 'bonk'],
    upgrades: { blaster: 1, bonk: 1 },
    equippedId: 'blaster'
  };
}

const armory = loadArmory();

function saveArmory() {
  try {
    localStorage.setItem(getArmoryKey(null), JSON.stringify(armory));
    if (currentUser) {
      localStorage.setItem(getArmoryKey(currentUser.uid), JSON.stringify(armory));
      saveCloudProgress(currentUser.uid, {
        bestScore: state.bestScore,
        coins: armory.coins,
        owned: armory.owned,
        upgrades: armory.upgrades,
        equippedId: armory.equippedId
      });
    }
  } catch {
    // Ignore storage quota errors
  }
}

function addCoins(amount) {
  const gain = Math.max(0, Math.round(amount));
  if (!gain) return;
  state.coins += gain;
  armory.coins += gain;
  saveArmory();
  syncLobbyLoadout();
}

function syncLobbyLoadout() {
  const eq = WEAPONS.find((w) => w.id === armory.equippedId) || WEAPONS[0];
  const lvl = armory.upgrades[eq.id] || 1;
  if (el.lobbyCoins) el.lobbyCoins.textContent = armory.coins.toLocaleString();
  if (el.lobbyEquippedName) el.lobbyEquippedName.textContent = `${eq.icon} ${eq.name} (LV.${lvl})`;
  if (el.storeCoins) el.storeCoins.textContent = armory.coins.toLocaleString();
  if (el.storeEquippedLabel) el.storeEquippedLabel.textContent = `${eq.icon} ${eq.name} (LV.${lvl})`;
  if (el.bestScoreStart) el.bestScoreStart.textContent = state.bestScore.toLocaleString();
}

// Game State
const state = {
  phase: 'start', // start | store | playing | paused | win | gameover
  mode: 'normal', // normal | turbo | onehp
  camMode: 'fps', // fps | tps
  endlessMode: false,
  time: 0,
  score: 0,
  bestScore: Number(localStorage.getItem(STORAGE_KEY) || 0),
  coins: armory.coins,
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
  unlockedWeapons: new Set(armory.owned),
  weaponLevels: { ...armory.upgrades },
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
  airstrikes: [],
  tracers: []
};

const MAX_CHEVRONS = 8;
const chevronPool = [];
if (el.offscreenChevrons) {
  for (let i = 0; i < MAX_CHEVRONS; i++) {
    const ch = document.createElement('div');
    ch.className = 'offscreen-chevron hidden';
    ch.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M12 2L20 19L12 14.5L4 19L12 2Z" fill="currentColor"/></svg>';
    el.offscreenChevrons.appendChild(ch);
    chevronPool.push(ch);
  }
}

const activeDamageArcs = [];

function clearDirectionalOverlays() {
  activeDamageArcs.length = 0;
  if (el.damageArcs) {
    el.damageArcs.innerHTML = '';
    el.damageArcs.classList.add('hidden');
  }
  for (const ch of chevronPool) ch.classList.add('hidden');
  if (el.offscreenChevrons) el.offscreenChevrons.classList.add('hidden');
}

function triggerDamageArc(sourcePos = null) {
  const p = state.player;
  if (!el.damageArcs || !p) return;

  let deg = 180;
  if (sourcePos && Number.isFinite(sourcePos.x) && Number.isFinite(sourcePos.z)) {
    const dx = sourcePos.x - p.x;
    const dz = sourcePos.z - p.z;
    const fwdX = -Math.sin(p.yaw);
    const fwdZ = -Math.cos(p.yaw);
    const rightX = Math.cos(p.yaw);
    const rightZ = -Math.sin(p.yaw);
    const dotFwd = dx * fwdX + dz * fwdZ;
    const dotRight = dx * rightX + dz * rightZ;
    deg = (Math.atan2(dotRight, dotFwd) * 180) / Math.PI;
  }

  while (activeDamageArcs.length >= 6) {
    const oldest = activeDamageArcs.shift();
    if (oldest && oldest.el.parentNode) oldest.el.remove();
  }

  const arcEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  arcEl.setAttribute('viewBox', '0 0 100 100');
  arcEl.setAttribute('class', 'damage-arc');
  arcEl.innerHTML = sourcePos
    ? '<path d="M 22 15 A 42 42 0 0 1 78 15" fill="none" stroke="#ff2d42" stroke-width="5.5" stroke-linecap="round"/>'
    : '<circle cx="50" cy="50" r="44" fill="none" stroke="#ff2d42" stroke-width="4" stroke-dasharray="18 14" opacity="0.75"/>';
  arcEl.style.transform = `rotate(${deg.toFixed(1)}deg)`;
  arcEl.style.opacity = '1';
  el.damageArcs.classList.remove('hidden');
  el.damageArcs.appendChild(arcEl);

  activeDamageArcs.push({ el: arcEl, life: 0.85, maxLife: 0.85, deg });
}

function updateDamageArcs(dt) {
  for (let i = activeDamageArcs.length - 1; i >= 0; i--) {
    const arc = activeDamageArcs[i];
    arc.life -= dt;
    if (arc.life <= 0) {
      if (arc.el.parentNode) arc.el.remove();
      activeDamageArcs.splice(i, 1);
    } else {
      const ratio = arc.life / arc.maxLife;
      arc.el.style.opacity = ratio.toFixed(3);
      arc.el.style.transform = `rotate(${arc.deg.toFixed(1)}deg) scale(${(1.0 + (1 - ratio) * 0.08).toFixed(3)})`;
    }
  }
}

const _projVec = new THREE.Vector3();

function updateOffscreenChevrons() {
  const p = state.player;
  if (!p || !el.offscreenChevrons || state.phase !== 'playing') {
    for (const ch of chevronPool) ch.classList.add('hidden');
    return;
  }

  const w = window.innerWidth;
  const h = window.innerHeight;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const padX = Math.max(26, w * 0.045);
  const padY = Math.max(54, h * 0.08);
  const halfW = Math.max(40, cx - padX);
  const halfH = Math.max(40, cy - padY);

  const fwdX = -Math.sin(p.yaw);
  const fwdZ = -Math.cos(p.yaw);
  const rightX = Math.cos(p.yaw);
  const rightZ = -Math.sin(p.yaw);

  const candidates = [];
  for (const z of state.zombies) {
    const dx = z.x - p.x;
    const dz = z.z - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 38) continue;

    const dotFwd = dx * fwdX + dz * fwdZ;
    const dotRight = dx * rightX + dz * rightZ;

    _projVec.set(z.x, z.y + 1.2, z.z).project(camera);
    const onScreen = dotFwd > 0 && Math.abs(_projVec.x) <= 0.9 && Math.abs(_projVec.y) <= 0.9;
    if (onScreen) continue;

    candidates.push({ z, dist, dotFwd, dotRight });
  }

  candidates.sort((a, b) => a.dist - b.dist);

  for (let i = 0; i < MAX_CHEVRONS; i++) {
    const ch = chevronPool[i];
    if (i >= candidates.length) {
      ch.classList.add('hidden');
      continue;
    }

    const c = candidates[i];
    const ang = Math.atan2(c.dotRight, c.dotFwd);
    const rx = Math.sin(ang);
    const ry = -Math.cos(ang);
    const tx = Math.abs(rx) > 1e-4 ? halfW / Math.abs(rx) : 1e9;
    const ty = Math.abs(ry) > 1e-4 ? halfH / Math.abs(ry) : 1e9;
    const tEdge = Math.min(tx, ty);

    const px = cx + rx * tEdge;
    const py = cy + ry * tEdge;
    const deg = (ang * 180) / Math.PI;
    const prox = Math.max(0.4, Math.min(1, 1.15 - c.dist / 36));

    ch.classList.remove('hidden');
    ch.classList.toggle('near', c.dist < 10 || c.z.windupTimer > 0);
    ch.style.left = `${px.toFixed(1)}px`;
    ch.style.top = `${py.toFixed(1)}px`;
    ch.style.opacity = prox.toFixed(2);
    ch.style.transform = `rotate(${deg.toFixed(1)}deg) scale(${(0.82 + prox * 0.35).toFixed(2)})`;
  }
}

el.bestScoreStart.textContent = state.bestScore.toLocaleString();
syncLobbyLoadout();

function setViewModel(weaponId) {
  if (currentViewModel) {
    viewModelMount.remove(currentViewModel);
  }
  currentViewModel = createViewModel(weaponId);
  viewModelMount.add(currentViewModel);
  viewModelMount.position.set(0.36, -0.32, -0.58);

  if (playerAvatar.weaponMount) {
    while (playerAvatar.weaponMount.children.length > 0) {
      playerAvatar.weaponMount.remove(playerAvatar.weaponMount.children[0]);
    }
    const tpModel = createViewModel(weaponId);
    if (tpModel.userData.muzzleFlash) tpModel.userData.muzzleFlash.visible = false;
    playerAvatar.weaponMount.add(tpModel);
  }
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
  state.tracers = [];
  clearDirectionalOverlays();
}

function syncTouchVisibility() {
  const playing = state.phase === 'playing';
  const show = playing && touchInput.enabled;
  el.touchControls.classList.toggle('hidden', !show);
  if (el.offscreenChevrons) el.offscreenChevrons.classList.toggle('hidden', !playing);
  if (el.damageArcs && !playing) el.damageArcs.classList.add('hidden');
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
  state.coins = armory.coins;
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
  hitmarkerTimer = 0;
  bloomTimer = 0;

  state.unlockedWeapons = new Set(armory.owned);
  state.weaponLevels = { ...armory.upgrades };
  const eqIdx = WEAPONS.findIndex((w) => w.id === armory.equippedId && state.unlockedWeapons.has(w.id));
  state.activeWeaponIndex = eqIdx >= 0 ? eqIdx : 0;
  state.perkLevels = { heal: 0, damage: 0, firerate: 0, speed: 0, maxhp: 0, magnet: 0 };

  state.player = createPlayer();
  setViewModel(getActiveWeapon().id);

  el.killfeed.innerHTML = '';
  el.memeToast.classList.add('hidden');
  el.hitmarker.classList.add('hidden');
  el.chaosFrame.classList.add('hidden');
  el.screenStart.classList.add('hidden');
  el.screenStore.classList.add('hidden');
  el.screenPause.classList.add('hidden');
  el.screenWin.classList.add('hidden');
  el.screenGameover.classList.add('hidden');
  el.hudTop.classList.remove('hidden');
  el.hudBottom.classList.remove('hidden');
  el.crosshair.classList.remove('hidden');
  if (el.damageArcs) el.damageArcs.classList.remove('hidden');
  if (el.offscreenChevrons) el.offscreenChevrons.classList.remove('hidden');
  applyLayoutMode();

  beginWave(1);
  renderWeaponBar();
  syncHud();
}

function updatePointerHint() {
  const locked = document.pointerLockElement === canvas;
  const show = state.phase === 'playing' && !locked && !touchInput.enabled;
  el.pointerHint.classList.toggle('hidden', !show);
}
document.addEventListener('pointerlockchange', updatePointerHint);
applyLayoutMode();

const WEAPON_UNLOCK_LEVEL = {
  blaster: 1,
  bonk: 1,
  smg: 2,
  taco: 3,
  nyan: 4,
  dubstep: 5,
  nokia: 6,
  minigun: 7
};

let ambientGroanTimer = 1.5;
let lastDeathSfxAt = -99;

function beginWave(waveNum) {
  state.wave = waveNum;
  state.waveCleared = false;
  state.waveSpawned = 0;
  state.waveCooldown = 0;
  state.spawnTimer = 0.5;
  ambientGroanTimer = 1.4;
  const baseTarget = Math.round(9 + waveNum * 4.5);
  state.waveKillsTarget = Math.max(5, Math.round(baseTarget * getDifficultyConfig().countMult));

  if (waveNum > 1) {
    addCoins(30 + waveNum * 6);
    if (state.player && state.mode !== 'onehp') {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 25);
    }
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
  state.toastTimer = 1.8;
}

function pushKillfeed(text, isChaos = false) {
  const item = document.createElement('div');
  item.className = `killfeed-item${isChaos ? ' chaos' : ''}`;
  item.textContent = text;
  el.killfeed.prepend(item);
  while (el.killfeed.children.length > 4) {
    el.killfeed.lastChild.remove();
  }
  setTimeout(() => {
    if (item.parentNode) item.remove();
  }, 3800);
}

function addFloatingText(x, y, z, text, color = '#ffffff', size = 42, scale = 0.95) {
  if (state.camMode === 'fps' && Math.hypot(x - camera.position.x, z - camera.position.z) < 1.9) {
    return;
  }
  const sprite = makeTextSprite(text, color, size, scale);
  sprite.position.set(x, y, z);
  worldGroup.add(sprite);
  state.floatingTexts.push({
    sprite,
    vy: 2.0,
    life: 0.78,
    maxLife: 0.78
  });
}

function spawnParticles(x, y, z, colorHex, count = 10, speed = 8) {
  if (state.camMode === 'fps' && Math.hypot(x - camera.position.x, z - camera.position.z) < 1.25) {
    return;
  }
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false
  });
  const geo = new THREE.SphereGeometry(0.11, 6, 6);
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
      life: 0.36 + Math.random() * 0.3,
      maxLife: 0.66
    });
  }
}

function spawnBulletTracer(startPos, endPos, colorHex) {
  const mesh = createTracerBeam(startPos, endPos, colorHex);
  worldGroup.add(mesh);
  state.tracers.push({
    mesh,
    life: 0.095,
    maxLife: 0.095
  });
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
  const diffCfg = getDifficultyConfig();
  const rig = createZombieMesh(type, def.color, false, setupCsmMat);
  rig.group.position.set(pt.x, 0, pt.z);
  worldGroup.add(rig.group);
  if (type === 'chungus') {
    memes.trigger('tooManyZombies', state.time);
    sound.zombieGroan(0.65, 0.72);
  } else if (type === 'runner' || type === 'karen') {
    if (Math.random() < 0.45) sound.zombieHiss(0.52);
  } else if (Math.random() < 0.45) {
    sound.zombieGroan(0.45);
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
    hp: Math.round(def.hp * scale * diffCfg.hpMult),
    maxHp: Math.round(def.hp * scale * diffCfg.hpMult),
    speed: def.speed * (1 + Math.min(0.45, (state.wave - 1) * 0.035)),
    radius: def.radius,
    damage: Math.max(1, Math.round(def.damage * diffCfg.dmgMult)),
    score: def.score,
    coins: def.coins,
    color: def.color,
    ranged: !!def.ranged,
    explodes: !!def.explodes,
    summoner: !!def.summoner,
    shootTimer: 1.2 + Math.random() * 1.4,
    summonTimer: 3.5 + Math.random() * 2,
    windupTimer: 0,
    attackCooldown: 0,
    normalEmissiveHex: type === 'boomer' ? 0x661200 : 0x440810,
    hitFlash: 0,
    seed: Math.random() * 10,
    isBoss: false
  });
}

function spawnBoss(bossDef, wave) {
  const pt = spawnEdgePoint();
  const scale = 1 + Math.max(0, Math.floor(wave / 3) - 1) * 0.45;
  const diffCfg = getDifficultyConfig();
  const rig = createZombieMesh(bossDef.id, bossDef.color, true, setupCsmMat);
  rig.group.position.set(pt.x, 0, pt.z);
  worldGroup.add(rig.group);
  memes.trigger('tooManyZombies', state.time);
  sound.bossRoar();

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
    hp: Math.round(bossDef.hp * scale * diffCfg.hpMult),
    maxHp: Math.round(bossDef.hp * scale * diffCfg.hpMult),
    speed: bossDef.speed,
    radius: bossDef.radius,
    damage: Math.max(1, Math.round(bossDef.damage * diffCfg.dmgMult)),
    score: bossDef.score,
    coins: bossDef.coins,
    color: bossDef.color,
    ranged: true,
    summoner: true,
    shootTimer: 1.8,
    summonTimer: 5.0,
    chargeTimer: 4.5,
    windupTimer: 0,
    attackCooldown: 0,
    normalEmissiveHex: bossDef.id === 'gigachad' ? 0x32104a : 0x440810,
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
  viewRecoil = weapon.recoil || (weapon.type === 'melee' ? 1.0 : 0.45);
  bloomTimer = 0.09;
  el.crosshair.classList.add('bloom');

  if (weapon.type !== 'melee') {
    muzzleLight.color.set(weapon.color);
    muzzleLight.intensity = 3.6;
    muzzleFlashTimer = 0.055;
    if (currentViewModel && currentViewModel.userData.muzzleFlash) {
      const mf = currentViewModel.userData.muzzleFlash;
      mf.visible = true;
      mf.rotation.z = Math.random() * Math.PI * 2;
      mf.scale.setScalar(0.85 + Math.random() * 0.5);
    }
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
  else if (weapon.id === 'smg') sound.smg();
  else if (weapon.id === 'minigun') sound.minigun();
  else if (weapon.id === 'taco') sound.shotgun();
  else if (weapon.id === 'nyan') sound.rainbow();
  else if (weapon.id === 'dubstep') sound.bassDrop();
  else if (weapon.id === 'nokia') sound.nokia();

  const origin = camera.position.clone().addScaledVector(forward, 0.95);
  origin.y -= 0.04;

  const camRight = new THREE.Vector3(1, 0, 0).applyEuler(camera.rotation);
  const camUp = new THREE.Vector3(0, 1, 0).applyEuler(camera.rotation);
  const tracerStart = state.camMode === 'fps'
    ? camera.position.clone().addScaledVector(forward, 1.08).addScaledVector(camRight, 0.3).addScaledVector(camUp, -0.2)
    : new THREE.Vector3(p.x, p.y + 1.32, p.z).addScaledVector(forward, 0.95);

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

    if (kind === 'bullet' || kind === 'nyan') {
      let traceLen = 52;
      for (const z of state.zombies) {
        const toZ = new THREE.Vector3(z.x - origin.x, (z.y + (z.isBoss ? 1.8 : 1.1)) - origin.y, z.z - origin.z);
        const proj = toZ.dot(dir);
        if (proj > 0 && proj < traceLen) {
          const perpSq = toZ.lengthSq() - proj * proj;
          const hitR = z.radius + 0.35;
          if (perpSq <= hitR * hitR) traceLen = proj;
        }
      }
      const tracerEnd = origin.clone().addScaledVector(dir, traceLen);
      spawnBulletTracer(tracerStart, tracerEnd, colorNum);
    }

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
  spawnShockwave(p.x, 0.4, p.z, 38, 0xff4655, 0.7);
  pushKillfeed('💥 BRAINROT NUKE DETONATED!', true);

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
  spawnParticles(p.x, p.y + 0.8, p.z, 0xf5a623, 12, 7);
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
  pushKillfeed(`🌪️ CHAOS: ${chosen.title}`, true);
  showWaveToast('CHAOS EVENT', chosen.title);
}

function damageZombie(z, amount, kx = 0, kz = 0, customWord = null) {
  const bigHeadCrit = state.activeChaos && state.activeChaos.id === 'bighead' ? 0.5 : 0;
  const critChance = 0.08 + state.perkLevels.damage * 0.06 + bigHeadCrit;
  const isCrit = Math.random() < critChance;
  const finalDmg = Math.round(amount * (isCrit ? 1.85 : 1));
  sound.hitMarker(isCrit);
  memes.trigger('zombieHit', state.time);

  hitmarkerTimer = 0.1;
  el.hitmarker.classList.remove('hidden');
  el.hitmarker.classList.toggle('crit', isCrit || z.hp - finalDmg <= 0);

  z.hp -= finalDmg;
  z.hitFlash = 0.09;

  const kbScale = z.isBoss ? 0.2 : 1;
  z.knockVx += kx * kbScale;
  z.knockVz += kz * kbScale;
  if (state.activeChaos && state.activeChaos.id === 'lowgrav' && !z.isBoss) {
    z.vy = Math.max(z.vy, 9.5);
  }

  const word = customWord || (isCrit ? `CRIT ${finalDmg}!` : Math.random() < 0.28 ? MEME_HIT_WORDS[Math.floor(Math.random() * MEME_HIT_WORDS.length)] : `${finalDmg}`);
  addFloatingText(
    z.x + (Math.random() - 0.5) * 0.7,
    z.y + (z.isBoss ? 4.9 : 2.85),
    z.z + (Math.random() - 0.5) * 0.7,
    word,
    isCrit ? '#f5a623' : '#ffffff',
    isCrit ? 44 : 34,
    0.92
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
  if (z.isBoss || state.time - lastDeathSfxAt > 0.14) {
    lastDeathSfxAt = state.time;
    sound.zombieDeath(z.isBoss);
  }

  if (z.isBoss || z.type === 'chungus') {
    memes.trigger('bigZombieKill', state.time, true);
  } else if (state.streakKills >= 4 && state.streakKills % 4 === 0) {
    memes.trigger('killStreak', state.time);
  }

  const modeCfg = getModeConfig();
  const diffCfg = getDifficultyConfig();
  const euroMult = state.activeChaos && state.activeChaos.id === 'eurobeat' ? 2 : 1;
  state.score += Math.round(z.score * Math.floor(state.combo) * modeCfg.scoreMult * diffCfg.rewardMult * euroMult);
  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    localStorage.setItem(STORAGE_KEY, String(state.bestScore));
    if (currentUser) {
      localStorage.setItem(`${STORAGE_KEY}_${currentUser.uid}`, String(state.bestScore));
    }
  }

  state.chaosCharge = Math.min(100, state.chaosCharge + (z.isBoss ? 45 : 5));
  spawnParticles(z.x, z.y + 1.2, z.z, z.color, z.isBoss ? 32 : 14, 10);

  if (z.explodes) {
    explodeAt(z.x, 1.0, z.z, 7.2, 75, 0xff6a33, true);
    addFloatingText(z.x, 2.8, z.z, 'AWW MAN!', '#ff9933', 46);
  }

  const coinBonus = 1 + state.perkLevels.magnet * 0.15;
  const stonksBonus = state.player.stonksTimer > 0 ? 2 : 1;
  const totalCoins = Math.max(1, Math.round(z.coins * modeCfg.coinMult * diffCfg.rewardMult * coinBonus * stonksBonus));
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
      hurtPlayer(16, 'Exploded by a Sus Boomer', { x, z });
    }
  }
}

function hurtPlayer(amount, reason = 'Bonked by the Horde', sourcePos = null) {
  const p = state.player;
  if (!p || p.invulnTimer > 0 || state.phase !== 'playing') return;

  if (p.unoShield) {
    p.unoShield = false;
    p.invulnTimer = 1.0;
    sound.airhorn();
    pushKillfeed('🃏 UNO REVERSE reflected massive damage!', true);
    explodeAt(p.x, 0.8, p.z, 9.5, 140, 0xffd447, false);
    return;
  }

  p.hp -= amount;
  p.invulnTimer = 0.75;
  state.shake = Math.max(state.shake, 0.45);
  sound.oof();
  triggerDamageArc(sourcePos);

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
  clearActiveTouches();
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  el.crosshair.classList.add('hidden');
  el.pointerHint.classList.add('hidden');
  el.waveToast.classList.add('hidden');
  el.memeToast.classList.add('hidden');
  el.chaosFrame.classList.add('hidden');
  syncTouchVisibility();
  memes.trigger('win', state.time, true);

  document.getElementById('win-score').textContent = state.score.toLocaleString();
  document.getElementById('win-best').textContent = state.bestScore.toLocaleString();
  document.getElementById('win-kills').textContent = String(state.kills);
  document.getElementById('win-combo').textContent = `x${state.maxCombo}`;
  el.bestScoreStart.textContent = state.bestScore.toLocaleString();
  saveArmory();
  el.screenWin.classList.remove('hidden');
}

function endGame(reason) {
  state.phase = 'gameover';
  mouse.down = false;
  clearActiveTouches();
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  sound.stopMusic();
  el.crosshair.classList.add('hidden');
  el.pointerHint.classList.add('hidden');
  el.waveToast.classList.add('hidden');
  el.memeToast.classList.add('hidden');
  el.chaosFrame.classList.add('hidden');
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
  saveArmory();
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
  updateDamageArcs(dt);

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
    if (muzzleFlashTimer <= 0) {
      muzzleLight.intensity = 0;
      if (currentViewModel && currentViewModel.userData.muzzleFlash) {
        currentViewModel.userData.muzzleFlash.visible = false;
      }
    }
  }

  if (hitmarkerTimer > 0) {
    hitmarkerTimer -= dt;
    if (hitmarkerTimer <= 0) el.hitmarker.classList.add('hidden');
  }

  if (bloomTimer > 0) {
    bloomTimer -= dt;
    if (bloomTimer <= 0) el.crosshair.classList.remove('bloom');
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

  memes.updateAuto(dt, state.time, settings.autoMemes);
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
    const weaponMoveMult = getActiveWeapon().moveMult || 1;
    const spd = p.baseSpeed * speedPerk * dewMult * euroMult * weaponMoveMult;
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
  viewRecoil = Math.max(0, viewRecoil - dt * 4.2);

  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;

  if (state.camMode === 'fps') {
    playerAvatar.group.visible = false;
    viewModelMount.visible = true;

    const isMoving = keys.has('KeyW') || keys.has('KeyS') || keys.has('KeyA') || keys.has('KeyD') || Math.hypot(touchInput.moveX, touchInput.moveY) > 0.1;
    const bob = p.onGround && isMoving
      ? Math.sin(state.time * 13) * 0.04
      : 0;

    camera.position.set(p.x + shakeX, p.y + 1.72 + bob + shakeY, p.z);
    camera.rotation.y = p.yaw;
    camera.rotation.x = p.pitch;

    // Smooth tactical idle & stride weapon sway
    const targetSwayX = (isMoving ? Math.cos(state.time * 6.5) * 0.018 : Math.sin(state.time * 1.8) * 0.004);
    const targetSwayY = (isMoving ? Math.abs(Math.sin(state.time * 6.5)) * -0.018 : Math.cos(state.time * 2.2) * 0.004);
    swayX += (targetSwayX - swayX) * Math.min(1, dt * 12);
    swayY += (targetSwayY - swayY) * Math.min(1, dt * 12);
    viewModelMount.position.set(0.36 + swayX, -0.32 + swayY, -0.58);

    if (currentViewModel) {
      const weapon = getActiveWeapon();
      if (weapon.type === 'melee') {
        currentViewModel.rotation.x = -0.32 - viewRecoil * 1.2;
        currentViewModel.rotation.y = 0.16 + viewRecoil * 0.75;
        currentViewModel.position.z = -viewRecoil * 0.18;
      } else {
        currentViewModel.rotation.x = viewRecoil * 0.24;
        currentViewModel.rotation.y = 0;
        currentViewModel.position.z = viewRecoil * 0.2;
      }
      if (currentViewModel.userData.slide) {
        const baseZ = weapon.id === 'smg' ? -0.06 : weapon.id === 'taco' ? -0.34 : -0.14;
        currentViewModel.userData.slide.position.z = baseZ + viewRecoil * 0.09;
      }
      if (currentViewModel.userData.spinner) {
        const spinSpeed = (mouse.down || touchInput.firing) ? 26 : 1.5;
        currentViewModel.userData.spinner.rotation.z += dt * spinSpeed;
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

    const moving = keys.has('KeyW') || keys.has('KeyS') || keys.has('KeyA') || keys.has('KeyD') || Math.hypot(touchInput.moveX, touchInput.moveY) > 0.1;
    const swing = moving ? Math.sin(state.time * 12) * 0.5 : 0;
    playerAvatar.leftLeg.rotation.x = swing;
    playerAvatar.rightLeg.rotation.x = -swing;
    if (playerAvatar.armL) {
      playerAvatar.armL.rotation.x = 0.25 - swing * 0.65;
    }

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
      const baseRate = Math.max(0.24, 1.1 - state.wave * 0.06);
      state.spawnTimer = baseRate / (getModeConfig().spawnMult * getDifficultyConfig().spawnMult);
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

  const camRightX = Math.cos(p.yaw);
  const camRightZ = -Math.sin(p.yaw);

  // Periodic ambient zombie horde sounds scaled by proximity & stereo pan of nearest zombie
  if (state.zombies.length > 0) {
    ambientGroanTimer -= dt;
    if (ambientGroanTimer <= 0) {
      ambientGroanTimer = Math.max(1.5, 3.8 - Math.min(2.0, state.zombies.length * 0.14)) + Math.random() * 1.4;
      let nearest = state.zombies[0];
      let bestDist = Infinity;
      for (const zb of state.zombies) {
        const d = Math.hypot(p.x - zb.x, p.z - zb.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = zb;
        }
      }
      const proximity = Math.max(0.22, Math.min(0.85, 1.0 - bestDist / 48));
      const nPan = ((nearest.x - p.x) * camRightX + (nearest.z - p.z) * camRightZ) / (bestDist || 1);
      if (nearest.type === 'runner' || nearest.type === 'karen') {
        sound.zombieHiss(proximity * 0.8, nPan);
      } else {
        sound.zombieGroan(proximity, nearest.isBoss ? 0.68 : 1.0, nPan);
      }
    }
  }

  for (let i = state.zombies.length - 1; i >= 0; i--) {
    const z = state.zombies[i];
    if (z.hitFlash > 0) z.hitFlash -= dt;
    if (z.attackCooldown > 0) z.attackCooldown -= dt;

    const dx = p.x - z.x;
    const dz = p.z - z.z;
    const dist = Math.hypot(dx, dz) || 1;
    const nx = dx / dist;
    const nz = dz / dist;
    const zPan = ((z.x - p.x) * camRightX + (z.z - p.z) * camRightZ) / dist;

    // 0.35s Attack Wind-up Telegraph
    let windingUp = false;
    if (z.windupTimer > 0) {
      z.windupTimer -= dt;
      windingUp = true;
      if (z.windupTimer <= 0) {
        z.attackCooldown = 0.45;
        z.rig.torso.material.emissive.setHex(z.normalEmissiveHex);
        if (dist < p.radius + z.radius + 0.65 && Math.abs(p.y - z.y) < 2.2) {
          if (z.explodes) {
            killZombie(z);
            continue;
          } else {
            if (p.invulnTimer <= 0) sound.zombieBite(zPan);
            hurtPlayer(z.damage, `Bonked by ${z.name}`, { x: z.x, z: z.z });
          }
        }
      }
    } else if (z.attackCooldown <= 0 && dist < p.radius + z.radius + 0.35 && Math.abs(p.y - z.y) < 2.1) {
      z.windupTimer = 0.35;
      windingUp = true;
      sound.zombieTelegraph(zPan, Math.max(0.5, Math.min(1.0, 1.1 - dist / 14)));
    }

    // Visual Big Brain scale & Orange Wind-up Telegraph Glow (or clean white hit flash)
    const targetHeadScale = bigHeadActive ? 2.25 : 1.0;
    z.rig.headPivot.scale.setScalar(targetHeadScale);
    if (windingUp) {
      z.rig.torso.material.emissive.setHex(0xff8c1a);
      z.rig.torso.material.emissiveIntensity = 0.85 + Math.sin(state.time * 42) * 0.25;
    } else if (z.hitFlash > 0) {
      z.rig.torso.material.emissive.setHex(0xdbeafe);
      z.rig.torso.material.emissiveIntensity = 0.65;
    } else {
      z.rig.torso.material.emissive.setHex(z.normalEmissiveHex);
      z.rig.torso.material.emissiveIntensity = z.type === 'boomer' ? 0.45 : 0;
    }

    // Ranged Karen / Boss attacks
    if (z.ranged && !windingUp) {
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
          addFloatingText(z.x, z.y + 2.7, z.z, z.isBoss ? 'YEET!' : 'MANAGER!', '#ffcf48', 36, 0.9);
        }
      }
    }

    if (z.summoner) {
      z.summonTimer -= dt;
      if (z.summonTimer <= 0 && state.zombies.length < 44) {
        z.summonTimer = z.isBoss ? 5.2 : 4.5;
        spawnZombie('runner', { x: z.x + 1.8, z: z.z + 1.8 });
        addFloatingText(z.x, z.y + 2.8, z.z, 'SPAWN DROP!', '#3bf0ff', 34, 0.9);
      }
    }

    if (z.isBoss && !windingUp) {
      z.chargeTimer -= dt;
      if (z.chargeTimer <= 0) {
        z.chargeTimer = 4.2;
        z.knockVx += nx * 24;
        z.knockVz += nz * 24;
        sound.bossRoar();
        addFloatingText(z.x, z.y + 4.4, z.z, 'COMIN THROUGH!', '#ff4d5a', 42, 0.95);
      }
    }

    const moveFactor = windingUp ? 0 : (z.type === 'karen' && dist < 13 ? 0.15 : 1);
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

    // Update 3D mesh, jaw chatter, wind-up arms & walk animation
    z.rig.group.position.set(z.x, z.y, z.z);
    z.rig.group.rotation.y = Math.atan2(dx, dz);
    const swing = windingUp ? 0 : Math.sin(state.time * (z.speed * 2.1) + z.seed) * 0.55;
    z.rig.legL.rotation.x = swing;
    z.rig.legR.rotation.x = -swing;
    const baseArm = z.type === 'runner' ? 0.95 : -1.25;
    if (z.rig.armL && z.rig.armR) {
      if (windingUp) {
        z.rig.armL.rotation.x = -2.35;
        z.rig.armR.rotation.x = -2.35;
      } else {
        z.rig.armL.rotation.x = baseArm + swing * 0.25;
        z.rig.armR.rotation.x = baseArm - swing * 0.25;
      }
    }
    if (z.rig.jaw) {
      z.rig.jaw.position.y = -0.24 - Math.abs(Math.sin(state.time * (windingUp ? 16 : 6) + z.seed)) * 0.08;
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
        hurtPlayer(b.damage, 'Ratioed by a Karen Projectile', { x: pos.x, z: pos.z });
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
        addCoins(item.value);
        sound.coin();
        addFloatingText(p.x, p.y + 2.3, p.z, `+${item.value} COIN`, '#f5a623', 34);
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
    const ratio = Math.max(0.01, pt.life / pt.maxLife);
    pt.mesh.scale.setScalar(ratio);
    pt.mesh.material.opacity = ratio * 0.9;
    if (pt.life <= 0) {
      worldGroup.remove(pt.mesh);
      state.particles.splice(i, 1);
    }
  }

  for (let i = state.tracers.length - 1; i >= 0; i--) {
    const tr = state.tracers[i];
    tr.life -= dt;
    if (tr.life <= 0) {
      worldGroup.remove(tr.mesh);
      tr.mesh.geometry.dispose();
      tr.mesh.material.dispose();
      state.tracers.splice(i, 1);
    } else {
      tr.mesh.material.opacity = (tr.life / tr.maxLife) * 0.85;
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

  updateOffscreenChevrons();

  const hpPct = Math.max(0, (p.hp / p.maxHp) * 100);
  el.hpBar.style.width = `${hpPct}%`;
  el.hpText.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
  el.hpCard.classList.toggle('hp-warn', hpPct > 30 && hpPct <= 55);
  el.hpCard.classList.toggle('hp-danger', hpPct <= 30);

  const ultPct = Math.floor(state.chaosCharge);
  el.chaosBar.style.width = `${ultPct}%`;
  el.chaosText.textContent = ultPct >= 100 ? 'READY' : `${ultPct}%`;
  el.chaosPill.classList.toggle('chaos-ready', ultPct >= 100);
  el.touchUlt.classList.toggle('ready', ultPct >= 100);
  if (el.touchUltPct) el.touchUltPct.textContent = ultPct >= 100 ? 'ULT!' : `${ultPct}%`;

  const dashReady = p.dashCooldown <= 0;
  if (el.dashState) el.dashState.textContent = dashReady ? 'READY' : `${p.dashCooldown.toFixed(1)}s`;
  el.dashBadge.classList.toggle('cooling', !dashReady);
  el.touchDash.classList.toggle('cooling', !dashReady);
  if (el.touchDashCd) el.touchDashCd.textContent = dashReady ? 'DASH' : `${p.dashCooldown.toFixed(1)}s`;

  el.shieldBadge.classList.toggle('hidden', !p.unoShield);
  el.dewBadge.classList.toggle('hidden', p.dewTimer <= 0);
  if (p.dewTimer > 0) el.dewBadge.textContent = `🥤 ${p.dewTimer.toFixed(1)}s`;

  const remaining = Math.max(0, state.waveKillsTarget - state.waveSpawned) + state.zombies.length;
  el.waveLabel.textContent = state.endlessMode ? `ENDLESS ${state.wave}` : `LV ${state.wave}/${MAX_CAMPAIGN_LEVEL}`;
  el.zombiesLeft.textContent = `${remaining} LEFT`;
  el.killsText.textContent = String(state.kills);
  el.scoreLabel.textContent = state.score.toLocaleString();

  const cInt = Math.floor(state.combo);
  el.comboBadge.textContent = cInt >= 8 ? `x${cInt}!` : `x${cInt}`;
  el.comboCard.classList.toggle('hot', cInt >= 3);

  el.chaosFrame.classList.toggle('hidden', !state.activeChaos);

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

function cycleUnlockedWeapon(dir = 1) {
  for (let step = 1; step <= WEAPONS.length; step++) {
    const next = (state.activeWeaponIndex + dir * step + WEAPONS.length) % WEAPONS.length;
    if (state.unlockedWeapons.has(WEAPONS[next].id)) {
      selectWeapon(next);
      break;
    }
  }
}

function renderWeaponBar() {
  // Desktop Valorant stacked loadout (shows owned weapons cleanly)
  el.weaponBar.innerHTML = '';
  WEAPONS.forEach((w, idx) => {
    const unlocked = state.unlockedWeapons.has(w.id);
    if (!unlocked) return;
    const lvl = state.weaponLevels[w.id] || 1;
    const btn = document.createElement('button');
    btn.className = `weapon-slot${idx === state.activeWeaponIndex ? ' active' : ''}`;
    btn.innerHTML = `
      <span class="weapon-slot-key">${w.key}</span>
      <span class="weapon-slot-icon">${w.icon}</span>
      <span class="weapon-slot-name">${w.name}</span>
      <span class="weapon-slot-lvl">LV.${lvl}</span>
    `;
    btn.addEventListener('click', () => selectWeapon(idx));
    el.weaponBar.appendChild(btn);
  });

  // Mobile Free Fire top-right weapon card
  const active = getActiveWeapon();
  const activeLvl = state.weaponLevels[active.id] || 1;
  el.mobWpnIcon.textContent = active.icon;
  el.mobWpnName.textContent = active.name;
  el.mobWpnLvl.textContent = `LV.${activeLvl}`;

  el.mobWpnDots.innerHTML = '';
  WEAPONS.forEach((w, idx) => {
    if (!state.unlockedWeapons.has(w.id)) return;
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = `mwc-dot${idx === state.activeWeaponIndex ? ' active' : ''}`;
    dot.textContent = w.key;
    dot.addEventListener('click', (e) => {
      e.stopPropagation();
      selectWeapon(idx);
    });
    el.mobWpnDots.appendChild(dot);
  });
}

let storeReturnScreen = 'start';

function getUpgradeCost(weaponId) {
  const lvl = armory.upgrades[weaponId] || 1;
  return Math.round(80 * Math.pow(1.45, lvl - 1));
}

function renderArmoryStore() {
  syncLobbyLoadout();
  el.storeGrid.innerHTML = '';

  WEAPONS.forEach((w) => {
    const owned = armory.owned.includes(w.id);
    const equipped = armory.equippedId === w.id;
    const lvl = armory.upgrades[w.id] || 1;
    const upgCost = getUpgradeCost(w.id);
    const maxed = lvl >= 5;

    const card = document.createElement('div');
    card.className = `store-card${owned ? ' owned' : ''}${equipped ? ' equipped' : ''}`;
    card.innerHTML = `
      <div class="sc-top">
        <div class="sc-title-wrap">
          <span class="sc-icon">${w.icon}</span>
          <div>
            <div class="sc-role">${w.role}</div>
            <div class="sc-name">${w.name}</div>
          </div>
        </div>
        <span class="sc-lvl">${owned ? `LV.${lvl}/5` : `${w.cost} C`}</span>
      </div>
      <div class="sc-desc">${w.desc}</div>
      <div class="sc-stats">
        <div class="sc-stat-row"><span>DMG</span><div class="sc-bar-track"><div class="sc-bar-fill" style="width:${Math.min(100, w.stats.dmg + (lvl - 1) * 8)}%"></div></div></div>
        <div class="sc-stat-row"><span>RATE</span><div class="sc-bar-track"><div class="sc-bar-fill" style="width:${Math.min(100, w.stats.rate + (lvl - 1) * 4)}%"></div></div></div>
        <div class="sc-stat-row"><span>IMPACT</span><div class="sc-bar-track"><div class="sc-bar-fill" style="width:${w.stats.impact}%"></div></div></div>
      </div>
      <div class="sc-actions"></div>
    `;

    const actions = card.querySelector('.sc-actions');
    if (!owned) {
      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'sc-btn sc-btn-buy';
      buyBtn.textContent = `BUY • ${w.cost} COINS`;
      buyBtn.disabled = armory.coins < w.cost;
      buyBtn.addEventListener('click', () => {
        if (armory.coins < w.cost) return;
        sound.ensureContext();
        sound.shopBuy();
        armory.coins -= w.cost;
        armory.owned.push(w.id);
        armory.upgrades[w.id] = 1;
        armory.equippedId = w.id;
        saveArmory();
        renderArmoryStore();
      });
      actions.appendChild(buyBtn);
    } else {
      const eqBtn = document.createElement('button');
      eqBtn.type = 'button';
      eqBtn.className = `sc-btn sc-btn-equip${equipped ? ' active' : ''}`;
      eqBtn.textContent = equipped ? 'EQUIPPED' : 'EQUIP';
      eqBtn.addEventListener('click', () => {
        sound.ensureContext();
        sound.coin();
        armory.equippedId = w.id;
        saveArmory();
        renderArmoryStore();
      });

      const upgBtn = document.createElement('button');
      upgBtn.type = 'button';
      upgBtn.className = 'sc-btn sc-btn-upg';
      upgBtn.textContent = maxed ? 'MAXED' : `UPG ${upgCost}`;
      upgBtn.disabled = maxed || armory.coins < upgCost;
      upgBtn.addEventListener('click', () => {
        if (maxed || armory.coins < upgCost) return;
        sound.ensureContext();
        sound.shopBuy();
        armory.coins -= upgCost;
        armory.upgrades[w.id] = lvl + 1;
        saveArmory();
        renderArmoryStore();
      });

      actions.append(eqBtn, upgBtn);
    }

    el.storeGrid.appendChild(card);
  });
}

function openArmoryStore(fromScreen = 'start') {
  storeReturnScreen = fromScreen;
  state.phase = 'store';
  el.screenStart.classList.add('hidden');
  el.screenGameover.classList.add('hidden');
  el.screenWin.classList.add('hidden');
  el.hudTop.classList.add('hidden');
  el.hudBottom.classList.add('hidden');
  el.crosshair.classList.add('hidden');
  el.hitmarker.classList.add('hidden');
  el.screenStore.classList.remove('hidden');
  renderArmoryStore();
}

function closeArmoryStore() {
  el.screenStore.classList.add('hidden');
  syncLobbyLoadout();
  if (storeReturnScreen === 'gameover') {
    state.phase = 'gameover';
    el.screenGameover.classList.remove('hidden');
  } else if (storeReturnScreen === 'win') {
    state.phase = 'win';
    el.screenWin.classList.remove('hidden');
  } else {
    state.phase = 'start';
    el.screenStart.classList.remove('hidden');
  }
}

function toggleCameraMode() {
  state.camMode = state.camMode === 'fps' ? 'tps' : 'fps';
  el.btnCam.classList.toggle('cam-tps', state.camMode === 'tps');
  el.btnCam.setAttribute('aria-pressed', String(state.camMode === 'tps'));
}

function syncSettingsUI() {
  if (el.rangeTouchSens) el.rangeTouchSens.value = settings.touchSens.toFixed(1);
  if (el.valTouchSens) el.valTouchSens.textContent = `${settings.touchSens.toFixed(1)}x`;
  if (el.rangeMouseSens) el.rangeMouseSens.value = settings.mouseSens.toFixed(1);
  if (el.valMouseSens) el.valMouseSens.textContent = `${settings.mouseSens.toFixed(1)}x`;
  if (el.btnSwipeBoost) {
    el.btnSwipeBoost.textContent = `SWIPE BOOST: ${settings.swipeBoost ? 'ON' : 'OFF'}`;
  }
  if (el.btnSfx) el.btnSfx.textContent = `AUDIO: ${sound.sfxEnabled ? 'ON' : 'OFF'}`;
  if (el.btnMusic) el.btnMusic.textContent = `MUSIC: ${sound.musicEnabled ? 'ON' : 'OFF'}`;
  if (el.rangeSfxVol) el.rangeSfxVol.value = String(settings.sfxVol);
  if (el.valSfxVol) el.valSfxVol.textContent = `${settings.sfxVol}%`;
  if (el.rangeMusicVol) el.rangeMusicVol.value = String(settings.musicVol);
  if (el.valMusicVol) el.valMusicVol.textContent = `${settings.musicVol}%`;
  if (el.btnAutoMemes) {
    el.btnAutoMemes.textContent = `RANDOM MEMES: ${settings.autoMemes ? 'ON' : 'OFF'}`;
  }
  if (el.difficultySelector) {
    el.difficultySelector.querySelectorAll('.diff-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.diff === settings.difficulty);
    });
  }
  if (el.diffDesc) {
    el.diffDesc.textContent = getDifficultyConfig().desc;
  }
}

function openLobbySettings() {
  if (state.phase !== 'start') return;
  state.phase = 'settings';
  syncSettingsUI();
  if (el.pauseKicker) el.pauseKicker.textContent = 'GAME SETTINGS';
  if (el.pauseTitle) el.pauseTitle.textContent = 'SETTINGS';
  if (el.btnResume) el.btnResume.textContent = 'SAVE & CLOSE';
  if (el.btnRestartPause) el.btnRestartPause.classList.add('hidden');
  el.screenPause.classList.remove('hidden');
}

function togglePause() {
  if (state.phase === 'settings') {
    state.phase = 'start';
    el.screenPause.classList.add('hidden');
    if (el.btnRestartPause) el.btnRestartPause.classList.remove('hidden');
    return;
  }
  if (state.phase === 'playing') {
    state.phase = 'paused';
    mouse.down = false;
    clearActiveTouches();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    el.pointerHint.classList.add('hidden');
    syncSettingsUI();
    if (el.pauseKicker) el.pauseKicker.textContent = 'PAUSED // SETTINGS';
    if (el.pauseTitle) el.pauseTitle.textContent = 'SETTINGS';
    if (el.btnResume) el.btnResume.textContent = 'RESUME';
    if (el.btnRestartPause) el.btnRestartPause.classList.remove('hidden');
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
    if (state.phase === 'store') closeArmoryStore();
    else togglePause();
  } else if (e.code === 'KeyM') {
    const on = sound.toggleMusic();
    settings.musicEnabled = on;
    saveSettings();
    syncSettingsUI();
  } else if (e.key >= '1' && e.key <= '8' && state.phase === 'playing') {
    selectWeapon(Number(e.key) - 1);
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

window.addEventListener('mousemove', (e) => {
  if (state.phase !== 'playing' || !state.player) return;
  const p = state.player;
  const mSens = settings.mouseSens;
  if (document.pointerLockElement === canvas) {
    const mx = Math.max(-220, Math.min(220, e.movementX || 0));
    const my = Math.max(-220, Math.min(220, e.movementY || 0));
    p.yaw -= mx * 0.0024 * mSens;
    p.pitch = Math.max(-1.15, Math.min(1.15, p.pitch - my * 0.0022 * mSens));
  } else if (mouse.down && mouse.lastX !== null) {
    const dx = Math.max(-220, Math.min(220, e.clientX - mouse.lastX));
    const dy = Math.max(-220, Math.min(220, e.clientY - mouse.lastY));
    p.yaw -= dx * 0.004 * mSens;
    p.pitch = Math.max(-1.15, Math.min(1.15, p.pitch - dy * 0.0035 * mSens));
  }
  mouse.lastX = e.clientX;
  mouse.lastY = e.clientY;
});

canvas.addEventListener('mousedown', (e) => {
  sound.ensureContext();
  if (state.phase === 'playing' && !touchInput.enabled && document.pointerLockElement !== canvas && canvas.requestPointerLock) {
    try {
      Promise.resolve(canvas.requestPointerLock()).catch(() => {});
    } catch {
      // Ignore pointer lock rejection in restricted contexts
    }
  }
  if (e.button === 0 && !touchInput.enabled) mouse.down = true;
  if (e.button === 2 && state.phase === 'playing') triggerUltimate();
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouse.down = false;
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('wheel', (e) => {
  if (state.phase !== 'playing') return;
  cycleUnlockedWeapon(e.deltaY > 0 ? 1 : -1);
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
document.getElementById('btn-open-store').addEventListener('click', () => openArmoryStore('start'));
document.getElementById('btn-go-store').addEventListener('click', () => openArmoryStore('gameover'));
document.getElementById('btn-win-store').addEventListener('click', () => openArmoryStore('win'));
document.getElementById('btn-store-back').addEventListener('click', closeArmoryStore);
document.getElementById('btn-store-deploy').addEventListener('click', startNewRun);
document.getElementById('btn-retry').addEventListener('click', startNewRun);
document.getElementById('btn-win-retry').addEventListener('click', startNewRun);
document.getElementById('btn-restart-pause').addEventListener('click', startNewRun);
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-pause').addEventListener('click', togglePause);
el.btnCam.addEventListener('click', toggleCameraMode);

el.btnGoogleSignIn.addEventListener('click', async () => {
  sound.ensureContext();
  el.btnGoogleSignIn.disabled = true;
  setAuthStatus('Connecting to Google...');
  const res = await signInWithGoogle();
  el.btnGoogleSignIn.disabled = false;
  if (res.error) {
    setAuthStatus(res.error, true);
  } else if (!res.redirecting && res.user) {
    setAuthStatus(`Signed in as ${res.user.displayName || res.user.email}`);
  }
});

el.btnGoogleSignOut.addEventListener('click', async () => {
  await signOutGoogle();
  setAuthStatus('Signed out.');
});

initFirebaseAuth(async (user) => {
  currentUser = user;
  if (user) {
    el.btnGoogleSignIn.classList.add('hidden');
    el.userProfilePill.classList.remove('hidden');
    el.userName.textContent = user.displayName || user.email || 'Hunter';
    if (user.photoURL) {
      el.userAvatar.src = user.photoURL;
      el.userAvatar.classList.remove('hidden');
    } else {
      el.userAvatar.classList.add('hidden');
    }

    // Merge local UID cache & Firestore cloud progress if available
    const localUidSave = loadArmory(user.uid);
    const cloud = await loadCloudProgress(user.uid);

    const mergedOwned = new Set([
      ...armory.owned,
      ...localUidSave.owned,
      ...(Array.isArray(cloud?.owned) ? cloud.owned : [])
    ]);
    armory.owned = Array.from(mergedOwned);

    const allUpgrades = { ...armory.upgrades };
    for (const src of [localUidSave.upgrades, cloud?.upgrades]) {
      if (!src || typeof src !== 'object') continue;
      for (const [k, v] of Object.entries(src)) {
        allUpgrades[k] = Math.max(allUpgrades[k] || 1, Number(v) || 1);
      }
    }
    armory.upgrades = allUpgrades;
    armory.coins = Math.max(armory.coins, localUidSave.coins || 0, Number(cloud?.coins) || 0);
    if (cloud?.equippedId && armory.owned.includes(cloud.equippedId)) {
      armory.equippedId = cloud.equippedId;
    }

    const bestFromCloud = Number(cloud?.bestScore) || 0;
    const bestFromUid = Number(localStorage.getItem(`${STORAGE_KEY}_${user.uid}`) || 0);
    state.bestScore = Math.max(state.bestScore, bestFromCloud, bestFromUid);
    localStorage.setItem(STORAGE_KEY, String(state.bestScore));
    localStorage.setItem(`${STORAGE_KEY}_${user.uid}`, String(state.bestScore));

    saveArmory();
    syncLobbyLoadout();
    if (state.phase === 'store') renderArmoryStore();
    setAuthStatus('');
  } else {
    el.btnGoogleSignIn.classList.remove('hidden');
    el.userProfilePill.classList.add('hidden');
  }
});

el.mobWpnPrev.addEventListener('click', (e) => {
  e.stopPropagation();
  cycleUnlockedWeapon(-1);
});
el.mobWpnNext.addEventListener('click', (e) => {
  e.stopPropagation();
  cycleUnlockedWeapon(1);
});
el.mobWpnCycle.addEventListener('click', (e) => {
  e.stopPropagation();
  cycleUnlockedWeapon(1);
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
  applyLayoutMode();
  beginWave(state.wave + 1);
  syncHud();
});

document.getElementById('btn-win-menu').addEventListener('click', () => {
  state.phase = 'start';
  el.screenWin.classList.add('hidden');
  el.hudTop.classList.add('hidden');
  el.hudBottom.classList.add('hidden');
  el.crosshair.classList.add('hidden');
  el.hitmarker.classList.add('hidden');
  el.pointerHint.classList.add('hidden');
  el.waveToast.classList.add('hidden');
  el.memeToast.classList.add('hidden');
  el.chaosFrame.classList.add('hidden');
  syncTouchVisibility();
  syncLobbyLoadout();
  el.screenStart.classList.remove('hidden');
});

// Free Fire Dynamic Floating Joystick + Look / Fire-Drag-to-Aim / Actions
let joyTouchId = null;
let joyOriginX = 0;
let joyOriginY = 0;
let lookTouchId = null;
let lookLastX = 0;
let lookLastY = 0;
let lookLastTime = 0;
let fireTouchId = null;
let fireLastX = 0;
let fireLastY = 0;
let fireLastTime = 0;

function resetJoystick() {
  joyTouchId = null;
  touchInput.moveX = 0;
  touchInput.moveY = 0;
  el.joyBase.classList.remove('active');
  el.joyBase.style.left = '';
  el.joyBase.style.top = '';
  el.joyBase.style.bottom = '';
  el.joyKnob.style.transform = 'translate(0px, 0px)';
}

function clearActiveTouches() {
  resetJoystick();
  lookTouchId = null;
  fireTouchId = null;
  touchInput.firing = false;
}

function applyTouchLookDelta(dx, dy, dtMs, scale = 1) {
  const p = state.player;
  if (!p) return;
  const clampedDx = Math.max(-220, Math.min(220, dx));
  const clampedDy = Math.max(-220, Math.min(220, dy));
  const safeDt = Math.max(4, Math.min(60, dtMs || 16));

  let accel = 1.0;
  if (settings.swipeBoost) {
    const speedPxPerSec = (Math.hypot(clampedDx, clampedDy) / safeDt) * 1000;
    const t = Math.max(0, Math.min(1, (speedPxPerSec - 180) / 1050));
    accel = 1.0 + t * 0.85 + t * t * 0.45;
  }

  const sens = settings.touchSens * scale;
  const yawRate = 0.0112 * sens * accel;
  const pitchRate = 0.0068 * sens * (1 + (accel - 1) * 0.55);

  p.yaw -= clampedDx * yawRate;
  p.pitch = Math.max(-1.15, Math.min(1.15, p.pitch - clampedDy * pitchRate));
}

function updateJoystick(clientX, clientY) {
  const maxR = (el.joyBase.offsetWidth || 108) * 0.44;
  let dx = clientX - joyOriginX;
  let dy = clientY - joyOriginY;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  el.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  const nx = dx / maxR;
  const ny = -dy / maxR;
  const mag = Math.hypot(nx, ny);
  if (mag < 0.1) {
    touchInput.moveX = 0;
    touchInput.moveY = 0;
  } else {
    touchInput.moveX = nx;
    touchInput.moveY = ny;
  }
}

el.joyZone.addEventListener('touchstart', (e) => {
  e.preventDefault();
  sound.ensureContext();
  if (joyTouchId !== null) return;
  const t = e.changedTouches[0];
  joyTouchId = t.identifier;

  const zoneRect = el.joyZone.getBoundingClientRect();
  const baseW = el.joyBase.offsetWidth || 108;
  const half = baseW / 2;
  const pad = 12;

  const clampedX = Math.max(zoneRect.left + half + pad, Math.min(zoneRect.right - half - pad, t.clientX));
  const clampedY = Math.max(zoneRect.top + half + pad, Math.min(zoneRect.bottom - half - pad, t.clientY));

  joyOriginX = clampedX;
  joyOriginY = clampedY;

  el.joyBase.classList.add('active');
  el.joyBase.style.left = `${clampedX - zoneRect.left - half}px`;
  el.joyBase.style.top = `${clampedY - zoneRect.top - half}px`;
  el.joyBase.style.bottom = 'auto';

  updateJoystick(t.clientX, t.clientY);
}, { passive: false });

window.addEventListener('touchmove', (e) => {
  const now = performance.now();
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      updateJoystick(t.clientX, t.clientY);
    } else if (t.identifier === lookTouchId && state.phase === 'playing' && state.player) {
      const dx = t.clientX - lookLastX;
      const dy = t.clientY - lookLastY;
      applyTouchLookDelta(dx, dy, now - lookLastTime, 1.0);
      lookLastX = t.clientX;
      lookLastY = t.clientY;
      lookLastTime = now;
    } else if (t.identifier === fireTouchId && state.phase === 'playing' && state.player) {
      // Free Fire style: drag on FIRE button aims smoothly while shooting!
      const dx = t.clientX - fireLastX;
      const dy = t.clientY - fireLastY;
      applyTouchLookDelta(dx, dy, now - fireLastTime, 0.92);
      fireLastX = t.clientX;
      fireLastY = t.clientY;
      fireLastTime = now;
    }
  }
}, { passive: false });

window.addEventListener('touchend', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      resetJoystick();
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
      resetJoystick();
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
  if (lookTouchId !== null) return;
  const t = e.changedTouches[0];
  lookTouchId = t.identifier;
  lookLastX = t.clientX;
  lookLastY = t.clientY;
  lookLastTime = performance.now();
}, { passive: false });

el.touchFire.addEventListener('touchstart', (e) => {
  e.preventDefault();
  sound.ensureContext();
  if (fireTouchId !== null) return;
  const t = e.changedTouches[0];
  fireTouchId = t.identifier;
  fireLastX = t.clientX;
  fireLastY = t.clientY;
  fireLastTime = performance.now();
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
  el.hitmarker.classList.add('hidden');
  el.pointerHint.classList.add('hidden');
  el.waveToast.classList.add('hidden');
  el.memeToast.classList.add('hidden');
  el.chaosFrame.classList.add('hidden');
  syncTouchVisibility();
  syncLobbyLoadout();
  el.screenStart.classList.remove('hidden');
});

el.btnMusic.addEventListener('click', () => {
  const on = sound.toggleMusic();
  settings.musicEnabled = on;
  saveSettings();
  syncSettingsUI();
});

el.btnSfx.addEventListener('click', () => {
  const on = sound.toggleSfx();
  settings.sfxEnabled = on;
  saveSettings();
  syncSettingsUI();
});

if (el.rangeSfxVol) {
  el.rangeSfxVol.addEventListener('input', () => {
    settings.sfxVol = Math.min(100, Math.max(0, Number(el.rangeSfxVol.value) || 0));
    sound.setSfxVolume(settings.sfxVol / 100);
    syncSettingsUI();
    saveSettings();
  });
}

if (el.rangeMusicVol) {
  el.rangeMusicVol.addEventListener('input', () => {
    settings.musicVol = Math.min(100, Math.max(0, Number(el.rangeMusicVol.value) || 0));
    sound.setMusicVolume(settings.musicVol / 100);
    syncSettingsUI();
    saveSettings();
  });
}

if (el.btnLobbySettings) {
  el.btnLobbySettings.addEventListener('click', openLobbySettings);
}

if (el.rangeTouchSens) {
  el.rangeTouchSens.addEventListener('input', () => {
    settings.touchSens = Math.min(2.5, Math.max(0.4, Number(el.rangeTouchSens.value) || 1.0));
    syncSettingsUI();
    saveSettings();
  });
}

if (el.rangeMouseSens) {
  el.rangeMouseSens.addEventListener('input', () => {
    settings.mouseSens = Math.min(2.5, Math.max(0.3, Number(el.rangeMouseSens.value) || 1.0));
    syncSettingsUI();
    saveSettings();
  });
}

if (el.btnSwipeBoost) {
  el.btnSwipeBoost.addEventListener('click', () => {
    settings.swipeBoost = !settings.swipeBoost;
    syncSettingsUI();
    saveSettings();
  });
}

if (el.btnSensReset) {
  el.btnSensReset.addEventListener('click', () => {
    settings.touchSens = DEFAULT_SETTINGS.touchSens;
    settings.mouseSens = DEFAULT_SETTINGS.mouseSens;
    settings.swipeBoost = DEFAULT_SETTINGS.swipeBoost;
    syncSettingsUI();
    saveSettings();
  });
}

if (el.difficultySelector) {
  el.difficultySelector.querySelectorAll('.diff-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextDiff = btn.dataset.diff;
      if (!DIFFICULTY_LEVELS[nextDiff]) return;
      settings.difficulty = nextDiff;
      if (state.phase === 'paused' && state.wave > 0) {
        const baseTarget = Math.round(9 + state.wave * 4.5);
        state.waveKillsTarget = Math.max(state.waveSpawned, Math.max(5, Math.round(baseTarget * getDifficultyConfig().countMult)));
      }
      syncSettingsUI();
      saveSettings();
    });
  });
}

if (el.btnAutoMemes) {
  el.btnAutoMemes.addEventListener('click', () => {
    settings.autoMemes = !settings.autoMemes;
    syncSettingsUI();
    saveSettings();
  });
}

syncSettingsUI();

// Temporary Snazzy Zone Pre-Game Pop-up
if (el.btnSnazzyYes) {
  el.btnSnazzyYes.addEventListener('click', () => {
    sound.ensureContext();
    sound.powerup();
    if (el.snazzyStepAsk) el.snazzyStepAsk.classList.add('hidden');
    if (el.snazzyStepCelebrate) el.snazzyStepCelebrate.classList.remove('hidden');
  });
}

if (el.btnSnazzyNo) {
  el.btnSnazzyNo.addEventListener('click', () => {
    sound.ensureContext();
    if (el.screenSnazzy) el.screenSnazzy.classList.add('hidden');
  });
}

if (el.btnSnazzyClose) {
  el.btnSnazzyClose.addEventListener('click', () => {
    sound.ensureContext();
    if (el.screenSnazzy) el.screenSnazzy.classList.add('hidden');
  });
}

// Main Animation Loop (CSM + Dynamic Reflections + God Rays + Fire Flicker)
let lastTime = performance.now();
let frameCount = 0;

function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  frameCount += 1;

  if (state.phase === 'start' || state.phase === 'store') {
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
