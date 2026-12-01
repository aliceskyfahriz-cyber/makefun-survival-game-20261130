// Emberfall Isle — sound, synthesized, no audio files.
// One clear job: every sound the game makes, built from WebAudio
// oscillators and noise, so the game ships no audio assets at all.

const AudioSys = {
  ctx: null,
  muted: false,
  master: null,
  crackleTimer: 0,

  // The context starts on the first user gesture (browsers demand it).
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch (e) {
      this.ctx = null;
    }
  },

  // A short tone: frequency slide, waveform, length, volume.
  tone(freq, freqEnd, dur, type, vol) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t);
      if (freqEnd && freqEnd !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + dur);
      g.gain.setValueAtTime(vol || 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (e) { /* sound is garnish; never break the game */ }
  },

  // A burst of filtered noise (chops, hits, rain patter).
  noise(dur, filterFreq, vol) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filterFreq || 800;
      const g = this.ctx.createGain();
      g.gain.value = vol || 0.25;
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start(t);
    } catch (e) { /* sound is garnish */ }
  },

  play(name) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'chop': this.noise(0.09, 900, 0.3); this.tone(140, 70, 0.08, 'triangle', 0.25); break;
      case 'chip': this.noise(0.07, 2400, 0.28); break;
      case 'fell': this.noise(0.35, 500, 0.3); this.tone(90, 40, 0.3, 'triangle', 0.25); break;
      case 'break': this.noise(0.25, 1800, 0.3); break;
      case 'swing': this.noise(0.12, 1400, 0.12); break;
      case 'hit': this.noise(0.1, 700, 0.35); this.tone(200, 90, 0.1, 'square', 0.15); break;
      case 'hurt': this.tone(220, 70, 0.3, 'sawtooth', 0.3); break;
      case 'eat': this.tone(520, 780, 0.12, 'sine', 0.2); this.tone(780, 1040, 0.12, 'sine', 0.15); break;
      case 'craft': this.tone(440, 440, 0.08, 'square', 0.12); setTimeout(() => this.tone(660, 660, 0.1, 'square', 0.12), 90); break;
      case 'cook': this.noise(0.3, 1200, 0.2); this.tone(300, 600, 0.2, 'sine', 0.15); break;
      case 'pickup': this.tone(880, 1320, 0.09, 'sine', 0.15); break;
      case 'howl': this.tone(300, 520, 0.9, 'sawtooth', 0.08); this.tone(310, 540, 0.9, 'sawtooth', 0.05); break;
      case 'wolfdown': this.tone(400, 60, 0.4, 'sawtooth', 0.25); break;
      case 'dawn': this.tone(523, 523, 0.15, 'sine', 0.18); setTimeout(() => this.tone(659, 659, 0.15, 'sine', 0.18), 140); setTimeout(() => this.tone(784, 784, 0.25, 'sine', 0.18), 280); break;
      case 'death': this.tone(330, 55, 1.1, 'sawtooth', 0.25); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.3, 'sine', 0.2), i * 160)); break;
    }
  },

  // Campfire crackle: a soft random pop now and then while a fire burns.
  tick(G, dt) {
    if (!this.ctx || this.muted) return;
    this.crackleTimer -= dt;
    let nearFire = false;
    for (let i = 0; i < G.structures.length; i++) {
      if (G.structures[i].kind !== 'fire') continue;
      const dx = G.player.x - G.structures[i].x;
      const dy = G.player.y - G.structures[i].y;
      if (dx * dx + dy * dy < 420 * 420) { nearFire = true; break; }
    }
    if (nearFire && this.crackleTimer <= 0) {
      this.crackleTimer = 0.12 + Math.random() * 0.4;
      this.noise(0.05, 3000, 0.06);
    }
  },
};
