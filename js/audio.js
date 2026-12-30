class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.noiseBuffer = null;
    this.sfxEnabled = true;
    this.musicEnabled = true;
    this.sfxVolume = 0.9;
    this.musicVolume = 0.52;
    this.musicTimer = null;
    this.step = 0;
    this.tempoFactor = 1.0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.85;

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.sfxVolume;

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicVolume;

      this.sfxBus.connect(comp);
      this.musicBus.connect(comp);
      comp.connect(this.master);
      this.master.connect(this.ctx.destination);

      // Reusable 1.5s white noise buffer
      const len = Math.floor(this.ctx.sampleRate * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setTempoFactor(factor) {
    this.tempoFactor = Math.max(0.8, Math.min(1.5, factor));
  }

  setSfxVolume(vol) {
    this.sfxVolume = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this.sfxBus) this.sfxBus.gain.value = this.sfxVolume;
  }

  setMusicVolume(vol) {
    this.musicVolume = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this.musicBus) this.musicBus.gain.value = this.musicVolume;
  }

  setSfxEnabled(on) {
    this.sfxEnabled = Boolean(on);
    return this.sfxEnabled;
  }

  setMusicEnabled(on) {
    this.musicEnabled = Boolean(on);
    if (!this.musicEnabled) this.stopMusic();
    return this.musicEnabled;
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    return this.sfxEnabled;
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) this.startMusic();
    else this.stopMusic();
    return this.musicEnabled;
  }

  _osc(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0, bus = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.01, dur * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(bus || this.sfxBus);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  _noise(dur = 0.14, vol = 0.12, filterType = 'lowpass', freq = 1000, q = 1, delay = 0, bus = null) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus || this.sfxBus);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  pew() {
    if (!this.sfxEnabled) return;
    this._osc(640, 0.08, 'sawtooth', 0.09, 160);
    this._osc(1250, 0.045, 'triangle', 0.06, 380);
    this._noise(0.055, 0.08, 'bandpass', 2200, 1.5);
  }

  smg() {
    if (!this.sfxEnabled) return;
    this._osc(860, 0.045, 'square', 0.055, 290);
    this._noise(0.032, 0.075, 'highpass', 2100, 1.2);
  }

  minigun() {
    if (!this.sfxEnabled) return;
    this._osc(260, 0.042, 'sawtooth', 0.08, 90);
    this._noise(0.038, 0.095, 'bandpass', 1500, 1.0);
  }

  bonk() {
    if (!this.sfxEnabled) return;
    // Hollow wood comic BONK + heavy sub thump
    this._osc(310, 0.12, 'triangle', 0.22, 130);
    this._osc(590, 0.09, 'sine', 0.14, 240, 0.01);
    this._osc(110, 0.1, 'sine', 0.16, 48);
    this._noise(0.07, 0.09, 'bandpass', 900, 2.0);
  }

  shotgun() {
    if (!this.sfxEnabled) return;
    this._noise(0.22, 0.22, 'lowpass', 1700, 0.8);
    this._noise(0.12, 0.16, 'highpass', 1800, 0.7);
    this._osc(190, 0.16, 'sawtooth', 0.14, 48);
  }

  rainbow() {
    if (!this.sfxEnabled) return;
    const scale = [523.25, 659.25, 783.99, 987.77, 1174.66];
    const note = scale[Math.floor(Math.random() * scale.length)];
    this._osc(note, 0.075, 'sine', 0.085, note * 1.18);
    this._osc(note * 1.5, 0.06, 'triangle', 0.045, note * 1.65);
  }

  bassDrop() {
    if (!this.sfxEnabled) return;
    this._osc(145, 0.38, 'sawtooth', 0.16, 36);
    this._osc(75, 0.42, 'sine', 0.2, 30);
    this._noise(0.22, 0.14, 'lowpass', 650, 1.5);
  }

  nokia() {
    if (!this.sfxEnabled) return;
    this._osc(1318.5, 0.055, 'square', 0.06, 1318.5);
    this._osc(1174.6, 0.065, 'square', 0.06, 1174.6, 0.055);
    this._noise(0.04, 0.05, 'bandpass', 3200, 3);
  }

  ricochet() {
    if (!this.sfxEnabled) return;
    this._osc(1750, 0.08, 'sine', 0.07, 920);
  }

  explosion() {
    if (!this.sfxEnabled) return;
    this._noise(0.45, 0.26, 'lowpass', 850, 0.7);
    this._noise(0.24, 0.18, 'bandpass', 1400, 0.9);
    this._osc(130, 0.42, 'sawtooth', 0.19, 24);
    this._osc(65, 0.48, 'sine', 0.22, 22);
  }

  hitMarker(isCrit = false) {
    if (!this.sfxEnabled) return;
    if (isCrit) {
      this._osc(1180, 0.06, 'triangle', 0.1, 1480);
      this._osc(1760, 0.09, 'sine', 0.09, 1760, 0.03);
    } else {
      this._osc(680, 0.035, 'triangle', 0.055, 420);
    }
  }

  comboKill(combo = 1) {
    if (!this.sfxEnabled) return;
    const base = 420 + Math.min(10, combo) * 42;
    this._osc(base, 0.08, 'triangle', 0.08, base * 1.15);
  }

  _panBus(pan = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !pan || typeof ctx.createStereoPanner !== 'function') {
      return this.sfxBus;
    }
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.sfxBus);
    return panner;
  }

  zombieTelegraph(pan = 0, intensity = 0.82) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bus = this._panBus(pan);
    const vol = Math.max(0.15, Math.min(1, intensity));
    // Tense rising 0.35s warning snarl + sharp metallic glint cue
    this._osc(240, 0.31, 'sawtooth', 0.14 * vol, 620, 0, bus);
    this._osc(360, 0.28, 'triangle', 0.1 * vol, 880, 0.03, bus);
    this._noise(0.24, 0.13 * vol, 'bandpass', 1450, 2.4, 0.02, bus);
  }

  zombieGroan(intensity = 0.45, pitchMult = 1, pan = 0) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bus = this._panBus(pan);
    const vol = Math.max(0.05, Math.min(1, intensity));
    const f = (74 + Math.random() * 38) * pitchMult;
    this._osc(f, 0.52, 'sawtooth', 0.14 * vol, f * 0.62, 0, bus);
    this._osc(f * 1.46, 0.44, 'triangle', 0.095 * vol, f * 0.85, 0.04, bus);
    this._osc(f * 0.55, 0.48, 'sine', 0.11 * vol, f * 0.42, 0.02, bus);
    this._noise(0.36, 0.11 * vol, 'bandpass', 480 + Math.random() * 260, 2.5, 0, bus);
  }

  zombieHiss(intensity = 0.65, pan = 0) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bus = this._panBus(pan);
    const vol = Math.max(0.05, Math.min(1, intensity));
    this._noise(0.28, 0.16 * vol, 'bandpass', 1850 + Math.random() * 650, 2.2, 0, bus);
    this._osc(420 + Math.random() * 140, 0.22, 'sawtooth', 0.09 * vol, 195, 0, bus);
    this._osc(680, 0.16, 'square', 0.045 * vol, 290, 0.02, bus);
  }

  zombieBite(pan = 0) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bus = this._panBus(pan);
    this._noise(0.14, 0.19, 'bandpass', 950, 1.4, 0, bus);
    this._osc(210, 0.14, 'sawtooth', 0.15, 72, 0, bus);
    this._osc(145, 0.18, 'triangle', 0.14, 58, 0.05, bus);
  }

  zombieDeath(isBoss = false) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (isBoss) {
      this._osc(135, 0.85, 'sawtooth', 0.2, 34);
      this._osc(85, 0.9, 'sine', 0.22, 24, 0.06);
      this._noise(0.65, 0.2, 'lowpass', 620, 1.4);
      return;
    }
    const f = 140 + Math.random() * 55;
    this._osc(f, 0.26, 'sawtooth', 0.1, f * 0.42);
    this._noise(0.16, 0.1, 'lowpass', 720, 1.2);
  }

  bossRoar() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this._osc(96, 0.85, 'sawtooth', 0.2, 42);
    this._osc(144, 0.78, 'sawtooth', 0.14, 62, 0.04);
    this._osc(54, 0.92, 'sine', 0.24, 28, 0.02);
    this._noise(0.7, 0.18, 'bandpass', 420, 1.8, 0.05);
  }

  playMemeSfx(kind = 'vineboom') {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (kind === 'vineboom') {
      this._osc(115, 0.55, 'sine', 0.28, 34);
      this._osc(62, 0.65, 'triangle', 0.24, 26);
      this._noise(0.18, 0.14, 'lowpass', 360, 1.2);
    } else if (kind === 'bruh') {
      this._osc(195, 0.28, 'sawtooth', 0.14, 112);
      this._osc(148, 0.34, 'triangle', 0.14, 88, 0.03);
    } else if (kind === 'stonks') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        this._osc(freq, 0.14, 'triangle', 0.12, freq * 1.03, i * 0.065);
      });
    } else if (kind === 'illuminati') {
      [329.63, 392.0, 493.88, 392.0].forEach((freq, i) => {
        this._osc(freq, 0.22, 'sine', 0.11, freq * 0.99, i * 0.14);
      });
    } else if (kind === 'sadtrombone') {
      [311.13, 293.66, 277.18, 261.63].forEach((freq, i) => {
        this._osc(freq, i === 3 ? 0.45 : 0.2, 'sawtooth', 0.1, freq * 0.94, i * 0.2);
      });
    } else if (kind === 'xp') {
      [622.25, 466.16, 415.3, 622.25].forEach((freq, i) => {
        this._osc(freq, 0.16, 'triangle', 0.11, freq, i * 0.1);
      });
    } else if (kind === 'rizz') {
      [440, 554.37, 659.25, 880, 1108.73].forEach((freq, i) => {
        this._osc(freq, 0.11, 'sine', 0.1, freq * 1.02, i * 0.05);
      });
    } else if (kind === 'bonk') {
      this.bonk();
    } else {
      this.airhorn();
    }
  }

  coin() {
    if (!this.sfxEnabled) return;
    this._osc(987.8, 0.06, 'sine', 0.09, 987.8);
    this._osc(1318.5, 0.13, 'sine', 0.095, 1318.5, 0.05);
  }

  powerup() {
    if (!this.sfxEnabled) return;
    [440, 554.37, 659.25, 880].forEach((f, idx) => {
      this._osc(f, 0.11, 'triangle', 0.09, f * 1.03, idx * 0.055);
    });
  }

  shopBuy() {
    if (!this.sfxEnabled) return;
    this._osc(587.33, 0.07, 'triangle', 0.1, 587.33);
    this._osc(880, 0.14, 'triangle', 0.11, 880, 0.065);
  }

  airhorn() {
    if (!this.sfxEnabled) return;
    [0, 0.13, 0.26].forEach((d, idx) => {
      const dur = idx === 2 ? 0.42 : 0.095;
      this._osc(466.16, dur, 'sawtooth', 0.09, 455, d);
      this._osc(587.33, dur, 'sawtooth', 0.075, 575, d);
      this._osc(932.33, dur, 'square', 0.035, 915, d);
    });
  }

  oof() {
    if (!this.sfxEnabled) return;
    this._osc(280, 0.19, 'sawtooth', 0.14, 98);
    this._osc(150, 0.22, 'triangle', 0.14, 60);
    this._noise(0.12, 0.11, 'lowpass', 700);
  }

  jump() {
    if (!this.sfxEnabled) return;
    this._osc(210, 0.12, 'sine', 0.08, 460);
  }

  geyser() {
    if (!this.sfxEnabled) return;
    this._noise(0.32, 0.16, 'bandpass', 1400, 1.4);
    this._osc(240, 0.26, 'sine', 0.12, 820);
  }

  dash() {
    if (!this.sfxEnabled) return;
    this._noise(0.14, 0.12, 'bandpass', 1600, 1.2);
    this._osc(320, 0.13, 'sine', 0.09, 860);
  }

  footstep() {
    if (!this.sfxEnabled) return;
    this._noise(0.038, 0.042, 'lowpass', 480 + Math.random() * 140, 0.9);
  }

  ult() {
    if (!this.sfxEnabled) return;
    this.airhorn();
    this._osc(135, 0.72, 'sawtooth', 0.18, 36, 0.08);
    this._osc(65, 0.8, 'sine', 0.22, 26, 0.08);
    this._noise(0.65, 0.2, 'lowpass', 1600, 0.8, 0.08);
  }

  startMusic() {
    if (!this.musicEnabled || this.musicTimer) return;
    this.ensureContext();

    const bass = [110, 0, 110, 146.83, 130.81, 0, 98, 130.81, 110, 0, 164.81, 146.83, 130.81, 110, 98, 123.47];
    const lead = [440, 0, 523.25, 0, 659.25, 587.33, 523.25, 0, 440, 0, 523.25, 659.25, 783.99, 0, 659.25, 587.33];

    const scheduleStep = () => {
      if (!this.musicEnabled) return;
      if (this.ctx && this.ctx.state === 'running') {
        const idx = this.step % bass.length;

        // Kick on 0, 4, 8, 12
        if (idx % 4 === 0) {
          this._osc(118, 0.14, 'sine', 0.15, 36, 0, this.musicBus);
        }
        // Crisp snare on 4, 12
        if (idx % 8 === 4) {
          this._noise(0.09, 0.075, 'highpass', 1500, 1.0, 0, this.musicBus);
          this._osc(185, 0.06, 'triangle', 0.06, 95, 0, this.musicBus);
        }
        // Offbeat hi-hat
        if (idx % 2 === 1) {
          this._noise(0.035, 0.03, 'highpass', 5800, 1.2, 0, this.musicBus);
        }

        // Driving synth bass
        if (bass[idx] > 0) {
          this._osc(bass[idx], 0.14, 'sawtooth', 0.052, bass[idx] * 0.98, 0, this.musicBus);
        }
        // Arcade lead
        if (lead[idx] > 0) {
          this._osc(lead[idx], 0.11, 'triangle', 0.032, null, 0, this.musicBus);
        }

        this.step++;
      }
      const stepMs = Math.round(148 / this.tempoFactor);
      this.musicTimer = setTimeout(scheduleStep, stepMs);
    };

    scheduleStep();
  }

  stopMusic() {
    if (this.musicTimer) {
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const sound = new SoundEngine();
