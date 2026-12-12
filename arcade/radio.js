'use strict';

// A continuous, quiet bed of wheels on the road. Each scene has its own
// harmony. New voices fade up while the old track is still ringing out.
class CarRadio {
  constructor(enabled, levels) {
    this.enabled = enabled;
    this.levels = levels;
    this.player = new Radio.Player();
    this.lastNotes = [];
  }
  select(route, automatic = false) {
    this.route = route;
    this.history = [];
    const bpm = route.bpm ?? Radio.songs[route.song][0];
    this.tempo = Math.min(86, bpm * 0.94);
    this.player.start(route.chords ? route : route.song, this.tempo / bpm, automatic ? 0.8 : 0.38);
    this.lastNotes.length = 0;
    this.elapsed = 0;
    this.mix();
  }
  unlock() {
    if (!this.enabled) return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')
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
      for (const bus of ['song', 'road', 'play']) {
        this[bus] = c.createGain();
        this[bus].connect(this.master);
      }
      // Two independent filtered bands keep rain airy and road noise low.
      const noise = c.createBuffer(1, c.sampleRate * 8, c.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const band = (hz, q, gain, rate, depth) => {
        const src = c.createBufferSource(),
          filter = c.createBiquadFilter(),
          volume = c.createGain();
        src.buffer = noise;
        src.loop = true;
        filter.type = 'bandpass';
        filter.frequency.value = hz;
        filter.Q.value = q;
        volume.gain.value = gain;
        src.connect(filter).connect(volume).connect(this.road);
        src.start(0, Math.random() * 5);
        const lfo = c.createOscillator(),
          pulse = c.createGain();
        lfo.frequency.value = rate;
        pulse.gain.value = depth;
        lfo.connect(pulse).connect(volume.gain);
        lfo.start();
        return volume;
      };
      band(105, 0.64, 0.32, 0.121, 0.048);
      band(310, 0.8, 0.13, 0.078, 0.032);
      this.rain = band(1840, 0.72, 0.01, 0.19, 0.01);
      this.mix();
    } catch {
      this.ctx?.close().catch(() => {});
      this.ctx = null;
    }
  }
  mix() {
    const c = this.ctx;
    if (!c || !this.rain) return;
    const set = (node, value, time = 0.14) => node.gain.setTargetAtTime(value, c.currentTime, time);
    set(this.master, this.enabled && !this.paused ? 0.68 : 0, 0.045);
    set(this.song, this.levels.song / 100);
    set(this.road, this.levels.road / 100);
    set(this.play, this.levels.play / 100);
    set(this.rain, this.route?.weather === 'rain' ? 0.19 : this.route?.sea ? 0.064 : 0.014, 0.68);
  }
  pause(paused) {
    this.paused = paused;
    if (paused) this.player.stop();
    else this.unlock();
    this.mix();
  }
  update(elapsed) {
    this.elapsed = elapsed;
    if (this.enabled && !this.paused) this.player.update(this.ctx, this.song, elapsed);
  }
  // Build an ascending set of bells from this bar, even when the top of
  // the chord is more than an octave above the bass.
  note(index = 0, strength = 0.8, pan = 0.5, delay = 0) {
    const p = this.player;
    if (this.paused || !p.step) return;
    const at = this.elapsed + delay;
    const voice = this.route.Game.polyphonic ? index : 0;
    if (!delay && at - (this.lastNotes[voice] ?? -1) < 0.068) return;
    if (!delay) this.lastNotes[voice] = at;
    const bar = Math.floor(at / (p.step * 8));
    const chord = p.harmony[bar % p.harmony.length];
    const tones = [...new Set(chord.flatMap((n) => [n, n + 12]))].sort((a, b) => a - b);
    const pitch = tones[index % tones.length] + p.pitch + 12;
    const hit = { at, pitch, strength, pan: Road.clamp(pan, 0, 1) };
    this.history.push(hit);
    while (this.history.length > 120 || this.history[0].at < this.elapsed - 9) this.history.shift();
    this.playNote(hit, delay);
  }
  playNote({ pitch, strength, pan }, delay = 0) {
    const c = this.ctx;
    if (!this.enabled || this.paused || !c || c.state !== 'running') return;
    const at = c.currentTime + delay;
    const hz = 440 * 2 ** ((pitch - 69) / 12);
    const timbre = this.route.Game.instrument;
    const panNode = c.createStereoPanner?.();
    if (panNode) {
      panNode.pan.value = (pan - 0.5) * 0.88;
      panNode.connect(this.play);
    }
    const tone = (ratio, gain, attack, decay, bend = 1) => {
      const osc = c.createOscillator(),
        env = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz * ratio * bend, at);
      if (bend !== 1) osc.frequency.exponentialRampToValueAtTime(hz * ratio, at + 0.082);
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(gain * strength, at + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      osc.connect(env).connect(panNode || this.play);
      osc.start(at);
      osc.stop(at + decay + 0.02);
    };
    if (timbre === 'water') {
      tone(1, 0.115, 0.018, 1.04, 0.78);
      tone(2, 0.026, 0.013, 0.33, 0.88);
    } else if (timbre === 'bells') {
      tone(1, 0.121, 0.014, 2);
      tone(2.007, 0.035, 0.009, 0.85);
      tone(3.01, 0.012, 0.01, 0.36);
    } else if (timbre === 'wind') {
      tone(1, 0.117, 0.12, 2.75);
      tone(1.006, 0.042, 0.2, 2.4);
    } else {
      tone(1, 0.115, 0.02, 1.6);
      tone(2, 0.029, 0.02, 0.65);
    }
  }
  close() {
    this.pause(true);
    const c = this.ctx;
    if (c) setTimeout(() => c.close().catch(() => {}), 250);
  }
}
