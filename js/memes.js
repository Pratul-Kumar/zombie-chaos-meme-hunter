import { sound } from './audio.js';

/**
 * Drop your meme audio files (.mp3 / .wav / .ogg) into ./assets/memes/
 * and set each slot's `src` path below (e.g. './assets/memes/win.mp3').
 * Leave `src: null` to use the built-in synth fallback until you add your audio!
 */
export const MEME_SLOTS = {
  zombieHit: {
    label: 'ZOMBIE HIT',
    text: 'EMOTIONAL DAMAGE!',
    color: '#ffd447',
    cooldown: 5.5,
    src: null // e.g. './assets/memes/zombie-hit.mp3'
  },
  playerHit: {
    label: 'PLAYER BONKED',
    text: 'BRUH MOMENT!',
    color: '#ff9933',
    cooldown: 4.5,
    src: null // e.g. './assets/memes/player-hit.mp3'
  },
  lowHealth: {
    label: 'LOW HEALTH',
    text: 'CALL AN AMBULANCE... BUT NOT FOR ME!',
    color: '#ff4d5a',
    cooldown: 11.0,
    src: null // e.g. './assets/memes/low-health.mp3'
  },
  tooManyZombies: {
    label: 'HORDE ALERT',
    text: 'WHY ARE YOU RUNNING?! TOO MANY ZOMBIES!',
    color: '#ff4fd8',
    cooldown: 13.0,
    src: null // e.g. './assets/memes/too-many-zombies.mp3'
  },
  win: {
    label: 'VICTORY MEME',
    text: 'GG EZ! CERTIFIED GIGACHAD HUNTER!',
    color: '#4dff88',
    cooldown: 2.0,
    src: null // e.g. './assets/memes/win.mp3'
  },
  lose: {
    label: 'DEFEAT MEME',
    text: 'SKILL ISSUE / DIRECTED BY ROBERT B. WEIDE',
    color: '#ff4d5a',
    cooldown: 2.0,
    src: null // e.g. './assets/memes/lose.mp3'
  }
};

class MemeManager {
  constructor() {
    this.lastTriggered = {};
    this.audioCache = new Map();
    this.bannerEl = null;
    this.bannerTitleEl = null;
    this.bannerTextEl = null;
    this.bannerTimer = null;
  }

  bindUI(bannerEl, titleEl, textEl) {
    this.bannerEl = bannerEl;
    this.bannerTitleEl = titleEl;
    this.bannerTextEl = textEl;
  }

  resetCooldowns() {
    this.lastTriggered = {};
  }

  trigger(slotKey, nowSeconds, force = false) {
    const slot = MEME_SLOTS[slotKey];
    if (!slot) return false;

    const prev = this.lastTriggered[slotKey] ?? -999;
    if (!force && nowSeconds - prev < slot.cooldown) {
      return false;
    }
    this.lastTriggered[slotKey] = nowSeconds;

    // Show visual meme banner
    if (this.bannerEl && this.bannerTitleEl && this.bannerTextEl) {
      this.bannerTitleEl.textContent = slot.label;
      this.bannerTextEl.textContent = slot.text;
      this.bannerEl.style.borderColor = slot.color;
      this.bannerTitleEl.style.color = slot.color;
      this.bannerEl.classList.remove('hidden');

      clearTimeout(this.bannerTimer);
      this.bannerTimer = setTimeout(() => {
        this.bannerEl.classList.add('hidden');
      }, 2400);
    }

    // Play custom audio if user configured `src`, otherwise fallback synth meme stinger
    if (sound.sfxEnabled) {
      if (slot.src) {
        this._playCustomAudio(slot.src, slotKey);
      } else {
        this._playFallbackStinger(slotKey);
      }
    }

    return true;
  }

  _playCustomAudio(src, slotKey) {
    try {
      let audio = this.audioCache.get(src);
      if (!audio) {
        audio = new Audio(src);
        this.audioCache.set(src, audio);
      }
      audio.currentTime = 0;
      audio.volume = 0.85;
      audio.play().catch(() => {
        this._playFallbackStinger(slotKey);
      });
    } catch {
      this._playFallbackStinger(slotKey);
    }
  }

  _playFallbackStinger(slotKey) {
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
