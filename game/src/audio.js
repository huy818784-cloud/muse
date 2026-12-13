// All sound is synthesized with WebAudio — no audio files, nothing to download.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.stepFlip = false;
  }

  /** Browsers require a user gesture before audio; call on first input. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, { type = 'sine', dur = 0.18, gain = 0.12, delay = 0, slide = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.12, gain = 0.08, delay = 0, freq = 900 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const amp = this.ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(this.ctx.destination);
    src.start(t0);
  }

  play(event) {
    if (!this.ctx || this.muted) return;
    switch (event) {
      case 'step':
        this.stepFlip = !this.stepFlip;
        this.noise({ dur: 0.05, gain: 0.025, freq: this.stepFlip ? 520 : 430 });
        break;
      case 'bump': this.tone(92, { type: 'triangle', dur: 0.12, gain: 0.14, slide: -30 }); break;
      case 'locked':
        this.tone(196, { type: 'square', dur: 0.1, gain: 0.05 });
        this.tone(147, { type: 'square', dur: 0.16, gain: 0.05, delay: 0.1 });
        break;
      case 'key':
        [880, 1174.7, 1568].forEach((f, i) => this.tone(f, { dur: 0.34, gain: 0.1, delay: i * 0.09 }));
        break;
      case 'shard':
        this.tone(1318.5, { dur: 0.3, gain: 0.09 });
        this.tone(1975.5, { dur: 0.42, gain: 0.07, delay: 0.08 });
        break;
      case 'flare':
        this.noise({ dur: 0.5, gain: 0.1, freq: 2400 });
        this.tone(523.25, { dur: 0.5, gain: 0.06, slide: 420 });
        break;
      case 'chalk': this.noise({ dur: 0.09, gain: 0.05, freq: 3200 }); break;
      case 'caught':
        this.tone(659.3, { type: 'sawtooth', dur: 0.45, gain: 0.08, slide: -480 });
        this.noise({ dur: 0.3, gain: 0.09, freq: 300 });
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
          this.tone(f, { dur: 0.55, gain: 0.11, delay: i * 0.13 }));
        this.tone(261.6, { type: 'triangle', dur: 1.1, gain: 0.09, delay: 0.1 });
        break;
      case 'click': this.tone(740, { dur: 0.07, gain: 0.06 }); break;
    }
  }
}
