(function () {
  'use strict';
  class Sound {
    constructor() {
      this.enabled = true;
      this.music = new Radio.Player();
      this.ctx = null;
      this.active = false;
    }
    unlock() {
      if (!this.enabled) return;
      try {
        if (!this.ctx) {
          const Audio = window.AudioContext || window.webkitAudioContext;
          if (!Audio) return;
          this.ctx = new Audio();
          this.master = this.ctx.createGain();
          this.master.gain.value = 0.65;
          this.master.connect(this.ctx.destination);
        }
        this.ctx.resume().catch(() => {});
        this.setActive(this.active);
      } catch (_) {
        /* Sound is optional, including in restricted embeds. */
      }
    }
    setActive(active) {
      this.active = active;
      if (!this.ctx) return;
      if (!active || !this.enabled) this.music.stop();
    }
    setEnabled(enabled) {
      this.enabled = enabled;
      if (enabled) this.unlock();
      else this.music.stop();
      if (this.ctx) this.master.gain.setTargetAtTime(enabled ? 0.65 : 0, this.ctx.currentTime, 0.04);
    }
    tone(freq, duration, gain = 0.18, type = 'sine', delay = 0) {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime + delay,
        o = this.ctx.createOscillator(),
        g = this.ctx.createGain();
      o.type = type;
      freq *= this.music.ratio;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + duration + 0.02);
      o.onended = () => {
        o.disconnect();
        g.disconnect();
      };
    }
    beat(elapsed, multiplier, period) {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      this.music.update(this.ctx, this.master, elapsed);
      // Schedule against the same transport as the lamps, never a free-running timer.
      this.nextBeat = Math.max(this.nextBeat, Math.floor(elapsed / period));
      while (this.nextBeat * period <= elapsed + 0.08) {
        const i = this.nextBeat++,
          delay = i * period - elapsed;
        if (delay < -0.08) continue;
        const bass = 440 * 2 ** ((this.music.harmony[Math.floor(i / 4) % 8][0] - 69) / 12);
        this.tone(i % 2 ? 392 : 78, 0.13, i % 2 ? 0.028 : 0.12, 'triangle', Math.max(0, delay));
        if (i % 2 === 0 || multiplier >= 2) this.tone(bass, 0.52, 0.11, 'sine', Math.max(0, delay));
        if (multiplier >= 3) this.tone(bass * 3, 0.26, 0.048, 'triangle', delay + period / 2);
      }
    }
    hit(index, perfect) {
      const notes = [523.25, 659.25, 783.99, 880, 783.99, 659.25, 587.33, 659.25];
      const note = notes[index % notes.length];
      this.tone(note, 0.65, 0.17);
      if (perfect) this.tone(note * 2, 0.36, 0.045, 'sine', 0.015);
    }
    miss() {
      this.tone(146.83, 0.18, 0.08, 'triangle');
    }
    finish() {
      [523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, 0.9, 0.09, 'sine', i * 0.12));
    }
  }
  window.BeatSound = Sound;
})();
