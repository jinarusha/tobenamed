'use strict';

class Atmosphere {
  constructor() {
    this.enabled = true;
    this.score = new Radio.Player();
    this.context = null;
    this.playing = false;
  }

  init() {
    if (this.context) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      this.context = new Audio();
      this.master = this.context.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.context.destination);
      const buffer = this.context.createBuffer(1, this.context.sampleRate * 4, this.context.sampleRate);
      const data = buffer.getChannelData(0);
      let previous = 0;
      for (let i = 0; i < data.length; i++) {
        previous = 0.94 * previous + 0.06 * (Math.random() * 2 - 1);
        data[i] = previous;
      }
      const noise = this.context.createBufferSource();
      const rain = this.context.createGain();
      noise.buffer = buffer;
      noise.loop = true;
      rain.gain.value = 0.18;
      noise.connect(rain).connect(this.master);
      noise.start();
    } catch {
      this.context = null;
    }
  }

  setPlaying(playing) {
    this.playing = playing;
    this.sync();
  }

  sync() {
    if (this.playing && this.enabled) this.init();
    else this.score.stop();
    if (!this.context) return;
    this.context.resume().catch(() => {});
    this.master.gain.setTargetAtTime(
      this.playing && this.enabled ? 0.43 : 0,
      this.context.currentTime,
      this.enabled ? 0.2 : 0.035,
    );
  }

  chime(count, spill) {
    if (!this.context || !this.enabled) return;
    const notes = [60, 64, 67, 69, 74];
    const root = this.score.ratio * 440 * 2 ** ((notes[(count - 1) % notes.length] - 69) / 12);
    const now = this.context.currentTime;
    for (const harmonic of [1, 2.001]) {
      const voice = this.context.createOscillator();
      const envelope = this.context.createGain();
      const at = now + 0.015;
      voice.frequency.setValueAtTime(root * harmonic * 1.04, at);
      voice.frequency.exponentialRampToValueAtTime(root * harmonic, at + 0.08);
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(0.17 / harmonic ** 2, at + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, at + (spill ? 1.2 : 0.65));
      voice.connect(envelope).connect(this.master);
      voice.start(at);
      voice.stop(at + 1.25);
    }
  }
}
