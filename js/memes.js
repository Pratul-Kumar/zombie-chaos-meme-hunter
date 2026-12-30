import { sound } from './audio.js?v=20261230c';

function memeUrl(filename) {
  return `./assets/memes/${encodeURIComponent(filename)}`;
}

/**
 * Mapped directly to uploaded audio files in ./assets/memes/ + procedural SFX
 */
export const MEME_SLOTS = {
  zombieHit: {
    label: 'ZOMBIE HIT',
    text: 'EMOTIONAL DAMAGE!',
    color: '#f5a623',
    cooldown: 9.0,
    maxDurationMs: 4500,
    randomStart: true,
    silentToast: true,
    sfxKind: 'bonk',
    src: null
  },
  playerHit: {
    label: 'PLAYER BONKED',
    text: 'BRUH MOMENT!',
    color: '#ff4655',
    cooldown: 8.5,
    maxDurationMs: 4000,
    randomStart: true,
    silentToast: true,
    sfxKind: 'bruh',
    src: null
  },
  lowHealth: {
    label: 'LOW HP',
    text: 'CRITICAL HEALTH — STAY SHARP!',
    color: '#ff4655',
    cooldown: 11.0,
    maxDurationMs: 4500,
    randomStart: true,
    sfxKind: 'sadtrombone',
    src: null
  },
  killStreak: {
    label: '4+ STREAK',
    text: 'UNSTOPPABLE MEME STREAK!',
    color: '#f5a623',
    cooldown: 6.0,
    sfxKind: 'airhorn',
    src: memeUrl('WHEN kill 4+ zombine streak.mp3')
  },
  bigZombieKill: {
    label: 'HEAVY DOWN',
    text: 'BOSS / CHUNGUS ELIMINATED!',
    color: '#f5a623',
    cooldown: 3.0,
    sfxKind: 'stonks',
    src: memeUrl('when kill big zombine.mp3')
  },
  tooManyZombies: {
    label: 'HORDE ALERT',
    text: 'HEAVY SWARM INCOMING!',
    color: '#ff4655',
    cooldown: 12.0,
    sfxKind: 'airhorn',
    src: memeUrl('when two many zombie or big zomie.mp3')
  },
  win: {
    label: 'VICTORY',
    text: 'ALL WAVES CLEARED!',
    color: '#1ad991',
    cooldown: 2.0,
    sfxKind: 'stonks',
    src: memeUrl('when win.mp3')
  },
  lose: {
    label: 'ELIMINATED',
    text: 'OVERRUN BY THE HORDE',
    color: '#ff4655',
    cooldown: 2.0,
    sfxKind: 'sadtrombone',
    src: memeUrl('when died.mp3')
  }
};

export const RANDOM_MEMES = [
  {
    label: '💀 VINE BOOM',
    text: 'ZOMBIES CHECKING YOUR SEARCH HISTORY',
    color: '#ff4655',
    sfxKind: 'vineboom',
    src: memeUrl('when kill big zombine.mp3'),
    randomStart: true,
    maxDurationMs: 3600
  },
  {
    label: '📈 STONKS',
    text: 'HEADSHOT ECONOMY IS BOOMING',
    color: '#1ad991',
    sfxKind: 'stonks',
    src: null
  },
  {
    label: '🗿 GIGACHAD ENERGY',
    text: 'NO RETREAT. ONLY BONK.',
    color: '#f5a623',
    sfxKind: 'rizz',
    src: memeUrl('WHEN kill 4+ zombine streak.mp3'),
    randomStart: true,
    maxDurationMs: 3600
  },
  {
    label: '🎺 MLG DROP',
    text: '360 NO-SCOPE LICENSE ACTIVATED',
    color: '#f5a623',
    sfxKind: 'airhorn',
    src: null
  },
  {
    label: '🪟 XP CRASH',
    text: 'ZOMBIE BRAIN.EXE HAS STOPPED WORKING',
    color: '#38bdf8',
    sfxKind: 'xp',
    src: null
  },
  {
    label: '👁️ X-FILES',
    text: 'WHO ACTUALLY BUILT THIS ARENA?!',
    color: '#a36bff',
    sfxKind: 'illuminati',
    src: null
  },
  {
    label: '🔊 BRUH ALERT',
    text: 'ONLY IN OHIO SECTOR 5',
    color: '#ff4655',
    sfxKind: 'bruh',
    src: memeUrl('when two many zombie or big zomie.mp3'),
    randomStart: true,
    maxDurationMs: 3400
  },
  {
    label: '🔨 BONK PATROL',
    text: 'GO TO RESPAWN JAIL',
    color: '#f5a623',
    sfxKind: 'bonk',
    src: null
  },
  {
    label: '📉 SKILL ISSUE?',
    text: 'NOT ON MY WATCH — KEEP FIRING!',
    color: '#1ad991',
    sfxKind: 'vineboom',
    src: null
  },
  {
    label: '🎺 TROMBONE MOMENT',
    text: 'GARY FORGOT HIS HELMET AT HOME',
    color: '#f5a623',
    sfxKind: 'sadtrombone',
    src: null
  },
  {
    label: '✨ MAX RIZZ',
    text: 'DODGING ZOMBIES LIKE RENT IS DUE',
    color: '#38bdf8',
    sfxKind: 'rizz',
    src: null
  },
  {
    label: '🚨 CHAOS RADIO',
    text: 'LOCAL MAN TOO ANGRY TO BE EATEN',
    color: '#ff4655',
    sfxKind: 'vineboom',
    src: memeUrl('WHEN kill 4+ zombine streak.mp3'),
    randomStart: true,
    maxDurationMs: 3200
  }
];

class MemeManager {
  constructor() {
    this.lastTriggered = {};
    this.audioCache = new Map();
    this.currentAudio = null;
    this.stopTimer = null;
    this.bannerEl = null;
    this.bannerTitleEl = null;
    this.bannerTextEl = null;
    this.bannerTimer = null;
    this.autoTimer = 5.5;
    this.recentIndices = [];
  }

  bindUI(bannerEl, titleEl, textEl) {
    this.bannerEl = bannerEl;
    this.bannerTitleEl = titleEl;
    this.bannerTextEl = textEl;
  }

  resetCooldowns() {
    this.lastTriggered = {};
    this.recentIndices = [];
    this.autoTimer = 5.5;
    this.stopCurrentAudio();
  }

  stopCurrentAudio() {
    clearTimeout(this.stopTimer);
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // Ignore media reset errors
      }
      this.currentAudio = null;
    }
  }

  _showToast(label, text, color, durationMs = 2200) {
    if (!this.bannerEl || !this.bannerTitleEl || !this.bannerTextEl) return;
    this.bannerTitleEl.textContent = label;
    this.bannerTextEl.textContent = text;
    this.bannerEl.style.borderLeftColor = color;
    this.bannerTitleEl.style.color = color;
    this.bannerEl.classList.remove('hidden');

    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      this.bannerEl.classList.add('hidden');
    }, durationMs);
  }

  updateAuto(dt, nowSeconds, enabled = true) {
    if (!enabled) return false;
    this.autoTimer -= dt;
    if (this.autoTimer > 0) return false;
    this.autoTimer = 10 + Math.random() * 7;
    return this.triggerRandom(nowSeconds);
  }

  triggerRandom(nowSeconds) {
    if (RANDOM_MEMES.length === 0) return false;
    let pick = 0;
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = Math.floor(Math.random() * RANDOM_MEMES.length);
      if (!this.recentIndices.includes(candidate)) {
        pick = candidate;
        break;
      }
      pick = candidate;
    }
    this.recentIndices.push(pick);
    if (this.recentIndices.length > 4) this.recentIndices.shift();

    const meme = RANDOM_MEMES[pick];
    this.lastTriggered.__auto = nowSeconds;
    this._showToast(meme.label, meme.text, meme.color, 2500);

    if (sound.sfxEnabled) {
      if (meme.src) {
        this._playCustomAudio(meme, meme.sfxKind || 'vineboom');
      } else {
        sound.playMemeSfx(meme.sfxKind || 'vineboom');
      }
    }
    return true;
  }

  trigger(slotKey, nowSeconds, force = false) {
    const slot = MEME_SLOTS[slotKey];
    if (!slot) return false;

    const prev = this.lastTriggered[slotKey] ?? -999;
    if (!force && nowSeconds - prev < slot.cooldown) {
      return false;
    }
    this.lastTriggered[slotKey] = nowSeconds;

    if (!slot.silentToast) {
      this._showToast(slot.label, slot.text, slot.color, 2000);
    }

    if (sound.sfxEnabled) {
      if (slot.src) {
        this._playCustomAudio(slot, slotKey);
      } else {
        this._playFallbackStinger(slotKey, slot.sfxKind);
      }
    }

    return true;
  }

  _playCustomAudio(slot, fallbackKey) {
    try {
      this.stopCurrentAudio();

      let audio = this.audioCache.get(slot.src);
      if (!audio) {
        audio = new Audio(slot.src);
        audio.preload = 'auto';
        this.audioCache.set(slot.src, audio);
      }

      if (slot.randomStart && Number.isFinite(audio.duration) && audio.duration > 6) {
        audio.currentTime = Math.random() * Math.max(0, audio.duration - 4);
      } else {
        audio.currentTime = 0;
      }

      audio.volume = Math.max(0.08, Math.min(1, sound.sfxVolume * 0.92));
      this.currentAudio = audio;
      audio.play().catch(() => {
        this._playFallbackStinger(fallbackKey, slot.sfxKind);
      });

      if (slot.maxDurationMs) {
        this.stopTimer = setTimeout(() => {
          if (this.currentAudio === audio) {
            this.stopCurrentAudio();
          }
        }, slot.maxDurationMs);
      }
    } catch {
      this._playFallbackStinger(fallbackKey, slot.sfxKind);
    }
  }

  _playFallbackStinger(slotKey, sfxKind = null) {
    if (sfxKind && typeof sound.playMemeSfx === 'function') {
      sound.playMemeSfx(sfxKind);
      return;
    }
    if (slotKey === 'win') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        sound._osc(f, 0.18, 'triangle', 0.12, f * 1.02, i * 0.09);
      });
    } else if (slotKey === 'lose') {
      [349.23, 329.63, 311.13, 261.63].forEach((f, i) => {
        sound._osc(f, 0.24, 'sawtooth', 0.09, f * 0.92, i * 0.18);
      });
    } else if (slotKey === 'lowHealth') {
      sound._osc(620, 0.14, 'square', 0.08, 420);
      sound._osc(620, 0.14, 'square', 0.08, 420, 0.16);
    } else if (slotKey === 'tooManyZombies') {
      sound.airhorn();
    } else if (slotKey === 'zombieHit') {
      sound._osc(480, 0.09, 'triangle', 0.1, 720);
    } else {
      sound._osc(260, 0.15, 'sawtooth', 0.09, 140);
    }
  }
}

export const memes = new MemeManager();
