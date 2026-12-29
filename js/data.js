export const WEAPONS = [
  {
    id: 'blaster',
    key: '1',
    name: 'Pew Blaster',
    icon: '🔫',
    desc: 'Reliable starter pew-pew. Never jams, questionable stopping power.',
    cost: 0,
    cooldown: 0.16,
    damage: 22,
    speed: 44,
    count: 1,
    spread: 0.025,
    type: 'bullet',
    color: '#4dff88',
    knockback: 7
  },
  {
    id: 'bonk',
    key: '2',
    name: 'Cheems Bonk Bat',
    icon: '🏏',
    desc: 'Giant 3D melee shockwave! Launches zombies into orbit.',
    cost: 60,
    cooldown: 0.4,
    damage: 54,
    range: 6.2,
    arc: 1.5,
    type: 'melee',
    color: '#ffd447',
    knockback: 26
  },
  {
    id: 'taco',
    key: '3',
    name: 'Cheese & Taco Yeeter',
    icon: '🌮',
    desc: 'Shotgun blast of 6 flying 3D tacos! Extra crunchy.',
    cost: 120,
    cooldown: 0.55,
    damage: 18,
    speed: 36,
    count: 6,
    spread: 0.24,
    type: 'bullet',
    color: '#ff9933',
    knockback: 12
  },
  {
    id: 'nyan',
    key: '4',
    name: 'Nyan Rainbow Stream',
    icon: '🌈',
    desc: 'Hyper-speed piercing rainbow bolts. Tastes like Pop-Tarts.',
    cost: 210,
    cooldown: 0.085,
    damage: 16,
    speed: 52,
    count: 1,
    spread: 0.045,
    pierce: 3,
    type: 'bullet',
    color: '#ff4fd8',
    knockback: 4.5
  },
  {
    id: 'dubstep',
    key: '5',
    name: 'Dubstep Bass Cannon',
    icon: '🔊',
    desc: 'Fires wub-wub orbs that detonate in 3D neon shockwaves.',
    cost: 320,
    cooldown: 0.72,
    damage: 85,
    speed: 30,
    radius: 7.5,
    count: 1,
    spread: 0.02,
    type: 'explosive',
    color: '#3bf0ff',
    knockback: 22
  },
  {
    id: 'nokia',
    key: '6',
    name: 'Nokia 3310 Boomerang',
    icon: '📱',
    desc: 'Indestructible 3D brick phone that ricochets through crowds.',
    cost: 440,
    cooldown: 0.5,
    damage: 48,
    speed: 40,
    pierce: 99,
    bounces: 5,
    count: 1,
    spread: 0.02,
    type: 'boomerang',
    color: '#9bb1ff',
    knockback: 11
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
