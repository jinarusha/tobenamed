'use strict';
class DropSound {
  constructor() {
    this.music = new Radio.Player();
    this.enabled = true;
    this.active = false;
    this.ctx = null;
  }
  init() {
    if (this.ctx) {
      this.ctx.resume().catch(() => {});
      return;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      const c = (this.ctx = new Audio());
      this.master = c.createGain();
      this.master.gain.value = 0;
      this.master.connect(c.destination);
      const buffer = c.createBuffer(1, c.sampleRate * 3, c.sampleRate),
        data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        last = (last + Math.random() * 0.035 - 0.0175) / 1.018;
        data[i] = last * 3;
      }
      const rain = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        gain = c.createGain();
      rain.buffer = buffer;
      rain.loop = true;
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      gain.gain.value = 0.22;
      rain.connect(filter).connect(gain).connect(this.master);
      rain.start();
    } catch {
      this.ctx = null;
    }
  }
  sync(active) {
    this.active = active;
    if (!active || !this.enabled) this.music.stop();
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(this.enabled && active ? 0.48 : 0, this.ctx.currentTime, 0.15);
  }
  tone(frequency, at, duration, volume, slide = 1) {
    if (!this.ctx || !this.enabled) return;
    const c = this.ctx,
      voice = c.createOscillator(),
      envelope = c.createGain(),
      t = c.currentTime + at;
    frequency *= this.music.ratio;
    voice.type = 'sine';
    voice.frequency.setValueAtTime(frequency, t);
    voice.frequency.exponentialRampToValueAtTime(frequency * slide, t + 0.07);
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(volume, t + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    voice.connect(envelope).connect(this.master);
    voice.start(t);
    voice.stop(t + duration + 0.02);
  }
  merge(chain, gold) {
    const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    this.tone(notes[(chain - 1) % notes.length], 0, 0.28, 0.16, 0.82);
    if (gold) this.tone(1318.5, 0.07, 0.5, 0.08);
  }
  hit() {
    this.tone(165, 0, 0.18, 0.16, 0.55);
  }
  finish(won) {
    (won ? [523.25, 659.25, 783.99, 1046.5] : [392, 329.63]).forEach((n, i) =>
      this.tone(n, i * 0.12, 0.65, 0.14),
    );
  }
}
