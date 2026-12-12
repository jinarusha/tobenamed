'use strict';

class HopSound {
  constructor() {
    this.enabled = true;
    this.active = false;
    this.music = new Radio.Player();
  }
  unlock() {
    try {
      if (!this.context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        this.context = new Audio();
        this.master = this.context.createGain();
        this.master.gain.value = 0;
        this.master.connect(this.context.destination);
      }
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
      this.sync();
    } catch {
      /* Audio is optional, including inside embedded previews. */
    }
  }
  sync() {
    if (!this.active || !this.enabled) this.music.stop();
    if (!this.context) return;
    const now = this.context.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.enabled && this.active ? 0.65 : 0, now, 0.045);
  }
  setActive(active) {
    this.active = active;
    this.sync();
  }
  tone(freq, length, volume, delay = 0, endFreq = freq) {
    if (!this.context || !this.enabled || !this.active) return;
    const ctx = this.context,
      at = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator(),
      gain = ctx.createGain();
    freq *= this.music.ratio;
    endFreq *= this.music.ratio;
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(freq, at);
    oscillator.frequency.exponentialRampToValueAtTime(endFreq, at + length);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(at);
    oscillator.stop(at + length + 0.02);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  }
  jump() {
    this.tone(300, 0.18, 0.12, 0, 650);
  }
  land(perfect, hops) {
    const notes = [523.25, 587.33, 659.25, 783.99, 880];
    const n = notes[(hops - 1) % notes.length];
    this.tone(n, 0.65, 0.13);
    this.tone(n / 2, 0.55, 0.075);
    if (perfect) this.tone(n * 1.5, 0.7, 0.08, 0.09);
  }
  miss() {
    this.tone(246.94, 0.3, 0.07, 0, 164.81);
  }
  finish(won) {
    if (won) [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => this.tone(n, 1.0, 0.1, i * 0.12));
  }
}
