import { sound } from './audio.js';

function memeUrl(filename) {
  return `./assets/memes/${encodeURIComponent(filename)}`;
}

/**
 * Mapped directly to your uploaded files in ./assets/memes/
 */
export const MEME_SLOTS = {
  zombieHit: {
    label: 'ZOMBIE HIT',
    text: 'EMOTIONAL DAMAGE!',
    color: '#ffd447',
    cooldown: 9.0,
    maxDurationMs: 4500,
    randomStart: true,
    src: memeUrl('vidssave.com Ranking The Funniest Indian Memes 😂_ #Shorts #shortsfeed 48KBPS.mp3')
  },
  playerHit: {
    label: 'PLAYER BONKED',
    text: 'BRUH MOMENT!',
    color: '#ff9933',
    cooldown: 6.5,
    maxDurationMs: 4000,
    randomStart: true,
    src: memeUrl('vidssave.com Ranking The Funniest Indian Memes 😂_ #Shorts #shortsfeed 48KBPS.mp3')
  },
  lowHealth: {
    label: 'LOW HEALTH',
    text: 'CALL AN AMBULANCE... BUT NOT FOR ME!',
    color: '#ff4d5a',
    cooldown: 11.0,
    maxDurationMs: 4500,
    randomStart: true,
    src: memeUrl('vidssave.com Ranking The Funniest Indian Memes 😂_ #Shorts #shortsfeed 48KBPS.mp3')
  },
  killStreak: {
    label: '4+ KILL STREAK!',
    text: 'UNSTOPPABLE MEME STREAK!!',
    color: '#3bf0ff',
    cooldown: 6.0,
    src: memeUrl('WHEN kill 4+ zombine streak.mp3')
  },
  bigZombieKill: {
    label: 'BIG ZOMBIE DOWN!',
    text: 'CHUNGUS / BOSS DELETED!!',
    color: '#ffd447',
    cooldown: 3.0,
    src: memeUrl('when kill big zombine.mp3')
  },
  tooManyZombies: {
    label: 'HORDE / BIG ZOMBIE ALERT!',
    text: 'WHY ARE YOU RUNNING?! TOO MANY ZOMBIES!',
    color: '#ff4fd8',
    cooldown: 12.0,
    src: memeUrl('when two many zombie or big zomie.mp3')
  },
  win: {
    label: 'VICTORY MEME',
    text: 'GG EZ! CERTIFIED GIGACHAD HUNTER!',
    color: '#4dff88',
    cooldown: 2.0,
    src: memeUrl('when win.mp3')
  },
  lose: {
    label: 'DEFEAT MEME',
    text: 'SKILL ISSUE / DIRECTED BY ROBERT B. WEIDE',
    color: '#ff4d5a',
    cooldown: 2.0,
    src: memeUrl('when died.mp3')
  }
};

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
  }

  bindUI(bannerEl, titleEl, textEl) {
    this.bannerEl = bannerEl;
    this.bannerTitleEl = titleEl;
    this.bannerTextEl = textEl;
  }

  resetCooldowns() {
    this.lastTriggered = {};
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

  trigger(slotKey, nowSeconds, force = false) {
    const slot = MEME_SLOTS[slotKey];
    if (!slot) return false;

    const prev = this.lastTriggered[slotKey] ?? -999;
    if (!force && nowSeconds - prev < slot.cooldown) {
      return false;
    }
    this.lastTriggered[slotKey] = nowSeconds;

    if (this.bannerEl && this.bannerTitleEl && this.bannerTextEl) {
      this.bannerTitleEl.textContent = slot.label;
      this.bannerTextEl.textContent = slot.text;
      this.bannerEl.style.borderColor = slot.color;
      this.bannerTitleEl.style.color = slot.color;
      this.bannerEl.classList.remove('hidden');

      clearTimeout(this.bannerTimer);
      this.bannerTimer = setTimeout(() => {
        this.bannerEl.classList.add('hidden');
      }, 2600);
    }

    if (sound.sfxEnabled) {
      if (slot.src) {
        this._playCustomAudio(slot, slotKey);
      } else {
        this._playFallbackStinger(slotKey);
      }
    }

    return true;
  }

  _playCustomAudio(slot, slotKey) {
    try {
      this.stopCurrentAudio();

      let audio = this.audioCache.get(slot.src);
      if (!audio) {
        audio = new Audio(slot.src);
        audio.preload = 'auto';
        this.audioCache.set(slot.src, audio);
      }

      if (slot.randomStart && Number.isFinite(audio.duration) && audio.duration > 8) {
        audio.currentTime = Math.random() * Math.max(0, audio.duration - 6);
      } else {
        audio.currentTime = 0;
      }

      audio.volume = 0.88;
      this.currentAudio = audio;
      audio.play().catch(() => {
        this._playFallbackStinger(slotKey);
      });

      if (slot.maxDurationMs) {
        this.stopTimer = setTimeout(() => {
          if (this.currentAudio === audio) {
            this.stopCurrentAudio();
          }
        }, slot.maxDurationMs);
      }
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
