// Procedural Web Audio API soundscape & Foley synthesizer (zero external audio files)
export class CoastalAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.bgmEnabled = true;
    this.masterGain = null;
    this.oceanGain = null;
    this.windGain = null;
    this.windFilter = null;
    this.tickTimer = 0;
    this.bgmTimer = null;
    this.chordStep = 0;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0;
    this.masterGain.connect(this.ctx.destination);

    // Build pink-ish noise buffer for surf & coastal breeze
    const sr = this.ctx.sampleRate;
    const bufLen = sr * 3;
    const buf = this.ctx.createBuffer(1, bufLen, sr);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.1) * 0.65;
    }

    // Ocean surf loop
    const surf = this.ctx.createBufferSource();
    surf.buffer = buf;
    surf.loop = true;
    const surfFilter = this.ctx.createBiquadFilter();
    surfFilter.type = 'lowpass';
    surfFilter.frequency.value = 380;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(surfFilter.frequency);
    lfo.start();
    this.oceanGain = this.ctx.createGain();
    this.oceanGain.gain.value = 0.24;
    surf.connect(surfFilter);
    surfFilter.connect(this.oceanGain);
    this.oceanGain.connect(this.masterGain);
    surf.start();

    // Speed-reactive wind breeze loop
    const wind = this.ctx.createBufferSource();
    wind.buffer = buf;
    wind.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 500;
    this.windFilter.Q.value = 1.6;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.04;
    wind.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    wind.start();

    this.initialized = true;
    this.startBgmLoop();
  }

  setEnabled(on) {
    if (on && !this.initialized) this.init();
    this.enabled = on;
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended' && on) {
      this.ctx.resume().catch(() => {});
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(on ? 0.55 : 0.0, now, 0.12);
  }

  toggle() {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  setBgm(on) {
    this.bgmEnabled = on;
  }

  startBgmLoop() {
    if (this.bgmTimer) clearInterval(this.bgmTimer);
    // Sunny Riviera marimba / kalimba progression: Cmaj7 - Am7 - Fmaj7 - G6
    const chords = [
      [261.63, 329.63, 392.00, 493.88, 587.33],
      [220.00, 261.63, 329.63, 392.00, 523.25],
      [174.61, 220.00, 261.63, 329.63, 440.00],
      [196.00, 246.94, 293.66, 329.63, 493.88]
    ];
    this.bgmTimer = setInterval(() => {
      if (!this.enabled || !this.bgmEnabled || !this.ctx) return;
      if (this.ctx.state !== 'running') return;
      const chord = chords[Math.floor(this.chordStep / 4) % chords.length];
      const noteIdx = [0, 2, 1, 4, 2, 3, 1, 4][this.chordStep % 8];
      const freq = chord[noteIdx % chord.length];
      this.playMarimba(freq, 0.06, 0.52);
      if (this.chordStep % 4 === 0) {
        this.playMarimba(chord[0] * 0.5, 0.045, 0.85);
      }
      this.chordStep++;
    }, 460);
  }

  playMarimba(freq, volume = 0.08, dur = 0.4) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    const over = this.ctx.createOscillator();
    over.type = 'triangle';
    over.frequency.setValueAtTime(freq * 4, now);
    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(volume * 0.22, now);
    overGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    over.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    over.start(now);
    osc.stop(now + dur + 0.02);
    over.stop(now + 0.1);
  }

  update(dt, speed, airborne) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const speedNorm = Math.min(Math.abs(speed) / 14, 1.3);
    this.windFilter.frequency.setTargetAtTime(380 + speedNorm * 950, now, 0.08);
    this.windGain.gain.setTargetAtTime(0.03 + speedNorm * 0.14 + (airborne ? 0.06 : 0), now, 0.08);

    // Soft bike freewheel / chain click synced to speed
    if (speed > 0.6 && !airborne) {
      this.tickTimer += dt * speed;
      if (this.tickTimer > 1.8) {
        this.tickTimer = 0;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(920 + Math.random() * 140, now);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.018, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.035);
      }
    }
  }

  playBell() {
    if (!this.enabled) {
      this.setEnabled(true);
    }
    if (!this.ctx) return;
    // Double vintage brass bicycle bell "Ding-Ding!"
    [0, 0.15].forEach((offset, idx) => {
      const t = this.ctx.currentTime + offset;
      const base = idx === 0 ? 1568 : 1760;
      const ratios = [1, 2.01, 2.74, 4.07];
      ratios.forEach((r, ri) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * r, t);
        const g = this.ctx.createGain();
        const peak = 0.22 / (ri + 1.0);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (ri === 0 ? 0.95 : 0.45));
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 1.0);
      });
    });
  }

  playSquawk() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.25);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(750, now);
    f.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playFishCatch(combo = 1, isGolden = false) {
    if (!this.enabled || !this.ctx) return;
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    const base = scale[(combo - 1) % scale.length];
    this.playMarimba(base, 0.22, 0.42);
    setTimeout(() => this.playMarimba(base * 1.25, 0.18, 0.45), 75);
    if (isGolden) {
      setTimeout(() => this.playMarimba(base * 1.5, 0.24, 0.65), 145);
      setTimeout(() => this.playMarimba(base * 2.0, 0.20, 0.8), 220);
    }
  }

  playJump() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(510, now + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playFlap() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }
}
