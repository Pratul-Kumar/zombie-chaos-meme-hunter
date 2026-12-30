export const WEAPONS = [
  {
    id: 'blaster',
    key: '1',
    name: 'Pew Blaster v2',
    role: 'PLASMA RIFLE',
    icon: '🔫',
    desc: 'Tactical plasma rifle with twin energy rails, tracer bolts, and crisp recoil.',
    cost: 0,
    cooldown: 0.145,
    damage: 25,
    speed: 54,
    count: 1,
    spread: 0.02,
    type: 'bullet',
    color: '#1ad991',
    knockback: 7,
    recoil: 0.42,
    stats: { dmg: 52, rate: 72, impact: 48 }
  },
  {
    id: 'bonk',
    key: '2',
    name: 'Titanium Bonk Bat',
    role: 'HEAVY MELEE',
    icon: '🏏',
    desc: 'Carbon-wrapped shockwave bat. Cleaves crowds and launches zombies flying.',
    cost: 0,
    cooldown: 0.36,
    damage: 64,
    range: 6.5,
    arc: 1.55,
    type: 'melee',
    color: '#f5a623',
    knockback: 28,
    recoil: 1.0,
    stats: { dmg: 78, rate: 45, impact: 95 }
  },
  {
    id: 'smg',
    key: '3',
    name: 'Viper-X Twin SMG',
    role: 'RAPID SMG',
    icon: '⚡',
    desc: 'Blistering fire rate with dual energy rails and +10% sprint agility.',
    cost: 120,
    cooldown: 0.068,
    damage: 14,
    speed: 58,
    count: 1,
    spread: 0.052,
    type: 'bullet',
    color: '#ff4655',
    knockback: 4.5,
    recoil: 0.28,
    moveMult: 1.1,
    stats: { dmg: 42, rate: 95, impact: 34 }
  },
  {
    id: 'taco',
    key: '4',
    name: 'Crunch-12 Shotgun',
    role: 'SCATTERGUN',
    icon: '🌮',
    desc: 'Pump-action 7-pellet crunch storm. Shreds hordes at close quarters.',
    cost: 180,
    cooldown: 0.5,
    damage: 20,
    speed: 42,
    count: 7,
    spread: 0.22,
    type: 'bullet',
    color: '#ff8f2b',
    knockback: 14,
    recoil: 0.78,
    stats: { dmg: 88, rate: 36, impact: 82 }
  },
  {
    id: 'nyan',
    key: '5',
    name: 'Prism Railgun',
    role: 'PIERCE RAIL',
    icon: '🌈',
    desc: 'Hyper-velocity plasma lance that pierces straight through 4 zombies.',
    cost: 260,
    cooldown: 0.24,
    damage: 48,
    speed: 78,
    count: 1,
    spread: 0.01,
    pierce: 4,
    type: 'bullet',
    color: '#38bdf8',
    knockback: 9,
    recoil: 0.56,
    stats: { dmg: 84, rate: 56, impact: 68 }
  },
  {
    id: 'dubstep',
    key: '6',
    name: 'Wub-90 Bass Cannon',
    role: 'SONIC LAUNCHER',
    icon: '🔊',
    desc: 'Fires volatile sub-bass orbs that detonate in massive area shockwaves.',
    cost: 360,
    cooldown: 0.66,
    damage: 102,
    speed: 35,
    radius: 8.4,
    count: 1,
    spread: 0.015,
    type: 'explosive',
    color: '#f5a623',
    knockback: 24,
    recoil: 0.92,
    stats: { dmg: 96, rate: 28, impact: 96 }
  },
  {
    id: 'nokia',
    key: '7',
    name: 'Nokia 3310 Brick',
    role: 'CHAIN RICOCHET',
    icon: '📱',
    desc: 'Indestructible armored brick that auto-ricochets across up to 6 targets.',
    cost: 460,
    cooldown: 0.44,
    damage: 58,
    speed: 44,
    pierce: 99,
    bounces: 6,
    count: 1,
    spread: 0.015,
    type: 'boomerang',
    color: '#9bb1ff',
    knockback: 12,
    recoil: 0.55,
    stats: { dmg: 76, rate: 48, impact: 75 }
  },
  {
    id: 'minigun',
    key: '8',
    name: 'Vulcan Overlord',
    role: 'ROTARY MINIGUN',
    icon: '🔥',
    desc: '6-barrel spinning rotary cannon that turns entire lanes into scrap.',
    cost: 600,
    cooldown: 0.052,
    damage: 18,
    speed: 64,
    count: 1,
    spread: 0.062,
    type: 'bullet',
    color: '#ff4655',
    knockback: 5.5,
    recoil: 0.24,
    stats: { dmg: 92, rate: 100, impact: 70 }
  }
];

export const PERKS = [
  {
    id: 'heal',
    name: 'Bandage ("Turn It Off & On")',
    icon: '🩹',
    desc: 'Restores +45 HP immediately.',
    baseCost: 35,
    costScale: 1.15,
    maxLevel: 99
  },
  {
    id: 'damage',
    name: 'Emotional Damage+',
    icon: '💥',
    desc: '+18% all weapon damage & +6% crit chance per level.',
    baseCost: 75,
    costScale: 1.45,
    maxLevel: 6
  },
  {
    id: 'firerate',
    name: 'Caffeine Overdose',
    icon: '⚡',
    desc: '+14% attack speed across all weapons.',
    baseCost: 85,
    costScale: 1.45,
    maxLevel: 6
  },
  {
    id: 'speed',
    name: 'Eurobeat Sneakers',
    icon: '👟',
    desc: '+12% move speed & shorter Yeet Dash cooldown.',
    baseCost: 70,
    costScale: 1.4,
    maxLevel: 5
  },
  {
    id: 'maxhp',
    name: 'Gigachad Jawline',
    icon: '🗿',
    desc: '+25 Max HP & heal 25 HP.',
    baseCost: 80,
    costScale: 1.4,
    maxLevel: 6
  },
  {
    id: 'magnet',
    name: 'Stonks Yoink Magnet',
    icon: '🧲',
    desc: '+60% coin pickup range & +15% bonus MemeCoins.',
    baseCost: 65,
    costScale: 1.4,
    maxLevel: 5
  }
];

export const ZOMBIE_TYPES = {
  shambler: {
    name: 'Brainrot Gary',
    hp: 42,
    speed: 4.8,
    radius: 0.85,
    damage: 12,
    score: 25,
    coins: 4,
    color: 0x5ce65c
  },
  runner: {
    name: 'Skibidi Zoomer',
    hp: 26,
    speed: 9.2,
    radius: 0.72,
    damage: 9,
    score: 40,
    coins: 6,
    color: 0xff5277
  },
  chungus: {
    name: 'Big Chungus Tank',
    hp: 170,
    speed: 3.4,
    radius: 1.35,
    damage: 22,
    score: 85,
    coins: 14,
    color: 0xa36bff
  },
  karen: {
    name: 'Karen Spitter',
    hp: 55,
    speed: 4.4,
    radius: 0.85,
    damage: 10,
    ranged: true,
    score: 65,
    coins: 10,
    color: 0xffcf48
  },
  boomer: {
    name: 'Sus Barrel Boomer',
    hp: 48,
    speed: 5.8,
    radius: 0.95,
    damage: 34,
    explodes: true,
    score: 60,
    coins: 9,
    color: 0xff6a33
  },
  dj: {
    name: 'Rickroll Necro-DJ',
    hp: 120,
    speed: 4.2,
    radius: 0.95,
    damage: 14,
    summoner: true,
    score: 110,
    coins: 18,
    color: 0x3bf0ff
  }
};

export const BOSS_TYPES = [
  {
    id: 'shrek',
    name: 'GIGA-SHREK (SWAMP LORD)',
    hp: 950,
    speed: 4.8,
    radius: 2.0,
    damage: 28,
    score: 600,
    coins: 85,
    color: 0x7cd938,
    quip: 'WHAT ARE YE DOIN IN MY SWAMP?!'
  },
  {
    id: 'florida',
    name: 'FLORIDA MAN ON AN ALLIGATOR',
    hp: 1650,
    speed: 6.2,
    radius: 2.15,
    damage: 32,
    score: 950,
    coins: 130,
    color: 0xff8a33,
    quip: 'HOLD MY MOUNTAIN DEW!'
  },
  {
    id: 'gigachad',
    name: 'OMEGA-CHAD ZOMBIE',
    hp: 2500,
    speed: 5.5,
    radius: 2.25,
    damage: 38,
    score: 1500,
    coins: 200,
    color: 0xd4d8ff,
    quip: 'AVERAGE BRAIN ENJOYER'
  }
];

export const CHAOS_EVENTS = [
  {
    id: 'tacos',
    title: 'ITS RAINING TACOS! (HEAL + LOOT)',
    duration: 12
  },
  {
    id: 'lowgrav',
    title: 'MOON PHYSICS (LOW GRAVITY + MEGA YEET)',
    duration: 14
  },
  {
    id: 'eurobeat',
    title: 'EUROBEAT OVERDRIVE (2X SPEED & SCORE)',
    duration: 13
  },
  {
    id: 'airstrike',
    title: 'GIGABONK AIRSTRIKE!',
    duration: 12
  },
  {
    id: 'bighead',
    title: 'BIG BRAIN MODE (GIANT ZOMBIE HEADS)',
    duration: 14
  },
  {
    id: 'lava',
    title: 'THE FLOOR IS HOT SAUCE!',
    duration: 12
  }
];

export const MEME_HIT_WORDS = [
  'BONK!', 'OOF!', 'YEET!', 'CRIT!', 'STONKS!', 'BRUH', 'EMOTIONAL DAMAGE!', 'NO CAP!', 'RATIO!'
];

export const KILLFEED_VERBS = [
  'BONKED', 'YEETED', 'RATIOED', 'VIBE-CHECKED', 'UNINSTALLED', 'MEME-BEAMED', 'SENT TO BRAZIL'
];
