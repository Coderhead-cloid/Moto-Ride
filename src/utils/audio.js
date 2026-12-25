import { Howler } from 'howler';

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.osc1 = null;
    this.osc2 = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.windFilter = null;
    this.windGain = null;
    this.noiseBuf = null;
    this.unlocked = false;
    this.muted = false;
    this.ambientEnabled = true;
    this.engineProfile = 'twin_deep';
    this.chirpTimer = 1.6;
    this.stepTimer = 0;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.36;
      this.master.connect(this.ctx.destination);

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 280;
      this.engineFilter.Q.value = 2.2;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.osc1 = this.ctx.createOscillator();
      this.osc1.type = 'sawtooth';
      this.osc1.frequency.value = 46;

      this.osc2 = this.ctx.createOscillator();
      this.osc2.type = 'triangle';
      this.osc2.frequency.value = 23;

      this.osc1.connect(this.engineFilter);
      this.osc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.osc1.start();
      this.osc2.start();

      // Shared noise buffer for wind & footsteps
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuf;
      windSrc.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 340;
      this.windFilter.Q.value = 0.85;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;

      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      windSrc.start();

      this.unlocked = true;
    } catch {
      // ignore on restricted environments
    }
  }

  setEngineProfile(profile) {
    this.engineProfile = profile || 'twin_deep';
  }

  setMuted(muted) {
    this.muted = muted;
    Howler.mute(muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.36, this.ctx.currentTime, 0.05);
    }
  }

  setAmbientEnabled(enabled) {
    this.ambientEnabled = enabled;
  }

  playHorn() {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    for (const f of [392, 494]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const lp = this.ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
      gain.gain.setValueAtTime(0.11, t + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.33);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.35);
    }
  }

  playShiftBlip() {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(85, t + 0.09);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  playChime() {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      const s = t + idx * 0.075;
      g.gain.setValueAtTime(0.001, s);
      g.gain.linearRampToValueAtTime(0.1, s + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.28);
      osc.connect(g);
      g.connect(this.master);
      osc.start(s);
      osc.stop(s + 0.3);
    });
  }

  _playFootstep() {
    if (!this.ctx || !this.master || !this.noiseBuf || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 650 + Math.random() * 350;
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 0.1);
  }

  _playBirdChirp(volume) {
    if (!this.ctx || !this.master || this.muted || !this.ambientEnabled || volume <= 0.005) return;
    const t0 = this.ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 2);
    const baseFreq = 2400 + Math.random() * 1400;

    for (let i = 0; i < notes; i++) {
      const start = t0 + i * (0.11 + Math.random() * 0.07);
      const dur = 0.07 + Math.random() * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';

      const f1 = baseFreq + (Math.random() - 0.3) * 480;
      const f2 = f1 + 420 + Math.random() * 540;
      osc.frequency.setValueAtTime(f1, start);
      osc.frequency.exponentialRampToValueAtTime(f2, start + dur * 0.55);
      osc.frequency.exponentialRampToValueAtTime(f1 * 1.05, start + dur);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    }
  }

  update(dt, { speed = 0, rpm = 1100, throttle = 0, onBike = true, started = false, walking = false }) {
    if (!this.unlocked || !this.ctx) return;
    const t = this.ctx.currentTime;

    if (!started) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.12);
      this.windGain.gain.setTargetAtTime(0, t, 0.12);
      return;
    }

    const baseMap = { thump: 32, twin_deep: 40, boxer: 46, rally: 58 };
    const spanMap = { thump: 85, twin_deep: 108, boxer: 118, rally: 155 };
    const base = baseMap[this.engineProfile] || 40;
    const span = spanMap[this.engineProfile] || 108;

    const rpmNorm = Math.min(1, Math.max(0, (rpm - 1100) / 7400));
    const freq = base + rpmNorm * span + throttle * 10;

    this.osc1.frequency.setTargetAtTime(freq, t, 0.04);
    this.osc2.frequency.setTargetAtTime(freq * 0.5, t, 0.04);
    this.engineFilter.frequency.setTargetAtTime(220 + rpmNorm * 820 + throttle * 260, t, 0.05);
    this.engineGain.gain.setTargetAtTime(onBike ? 0.075 + rpmNorm * 0.11 + throttle * 0.05 : 0.012, t, 0.08);

    const speedNorm = Math.min(1, speed / 160);
    const windLevel = this.ambientEnabled ? (onBike ? speedNorm * 0.22 : 0.04) : 0;
    this.windFilter.frequency.setTargetAtTime(280 + speedNorm * 1100, t, 0.09);
    this.windGain.gain.setTargetAtTime(windLevel, t, 0.12);

    // Gravel footsteps when walking ON_FOOT
    if (!onBike && walking) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this._playFootstep();
        this.stepTimer = 0.44;
      }
    } else {
      this.stepTimer = 0.1;
    }

    // Organic high-altitude bird chirps
    this.chirpTimer -= dt;
    if (this.chirpTimer <= 0) {
      const chirpVol = onBike ? Math.max(0.015, 0.09 * (1 - speedNorm * 0.8)) : 0.11;
      this._playBirdChirp(chirpVol);
      this.chirpTimer = 1.9 + Math.random() * 3.4;
    }
  }
}

export const audioEngine = new AudioEngine();
