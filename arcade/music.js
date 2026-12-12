'use strict';

// Original eight-bar miniatures. Each melody is written in eighth notes,
// using pitches relative to middle C. A negative number is a rest.
const Radio = (() => {
  const chords = {
    C: [48, 55, 59, 64],
    Dm: [50, 57, 60, 65],
    Em: [52, 59, 62, 67],
    F: [41, 53, 60, 64],
    G: [43, 55, 59, 62],
    Am: [45, 52, 60, 64],
    Sus: [43, 50, 57, 60],
    Six: [48, 55, 57, 64],
    Nine: [41, 48, 55, 57],
  };
  const voices = {
    felt: [0, 1, 0.24, 0.095, 0.05, 0.02],
    harp: [0, 1, 0.36, 0.15, 0.07, 0.02, 0.045],
    glass: [0, 1, 0.06, 0.016, 0.27, 0.012, 0.04],
    reed: [0, 1, 0.02, 0.19, 0.008, 0.035],
    velvet: [0, 1, 0.12, 0.03, 0.012],
  };
  // Tempo, tonic offset, voice, chord sequence, two-bar motif.
  const songs = {
    'Paper Wings': [
      76,
      0,
      'felt',
      'C F Am Sus Six Dm F G',
      [7, -1, 12, 9, -1, -1, 4, -1, 5, -1, -1, 7, 4, -1, -1, -1],
    ],
    'Petal Waltz': [
      72,
      2,
      'harp',
      'F C Dm G Em Am Nine Sus',
      [9, -1, 12, 16, -1, 14, 12, -1, 7, -1, 9, 12, -1, -1, 7, -1],
    ],
    'Sea Glass': [
      84,
      -2,
      'glass',
      'Six G Dm Am Nine C F G',
      [4, -1, -1, 7, 9, -1, 12, -1, 14, -1, 9, -1, 7, -1, -1, -1],
    ],
    'Copper Rails': [
      90,
      -3,
      'reed',
      'Am Em F G C Em Dm Sus',
      [0, 4, 7, -1, 9, -1, -1, -1, 7, -1, 4, 2, 4, -1, -1, -1],
    ],
    'First Snow': [
      70,
      4,
      'glass',
      'Nine Six F C Am G F Six',
      [16, -1, -1, -1, 12, -1, 9, -1, 7, -1, -1, 4, -1, -1, -1, -1],
    ],

    Honeycomb: [
      100,
      0,
      'felt',
      'C Am F G Six Am Dm Sus',
      [4, -1, 7, -1, 9, -1, 7, -1, 4, -1, 0, -1, -1, -1, 2, -1],
    ],
    'Salt Air': [
      110,
      2,
      'harp',
      'Dm G Six F Am F Dm G',
      [2, -1, 5, 9, -1, -1, 12, -1, 7, -1, 2, -1, -1, 7, -1, -1],
    ],
    'Night Bus': [
      120,
      -3,
      'velvet',
      'Am F Em Dm Am C F G',
      [9, -1, -1, 7, -1, 4, -1, -1, 5, -1, 7, -1, 4, -1, -1, -1],
    ],
    'Slow Sunrise': [
      84,
      -2,
      'reed',
      'Six Nine C F Am Dm F G',
      [0, -1, -1, -1, 4, -1, 7, -1, 9, -1, -1, -1, 7, -1, -1, -1],
    ],
    'Dust & Sky': [
      96,
      -5,
      'harp',
      'Am Em Am G F C Dm Sus',
      [4, 7, -1, 9, -1, 12, -1, -1, 7, 4, -1, 2, -1, -1, 0, -1],
    ],
    'Lilac Haze': [
      108,
      3,
      'glass',
      'F G Em Am Nine Sus Six C',
      [9, -1, 12, -1, -1, 7, -1, 4, 2, -1, 7, -1, -1, -1, 9, -1],
    ],
    Carousel: [
      114,
      5,
      'felt',
      'C Em F Dm Am G Nine Six',
      [0, -1, 4, 7, -1, 4, 9, -1, 7, -1, 4, -1, 2, -1, 4, -1],
    ],

    Ripple: [
      66,
      0,
      'glass',
      'Six Am Nine Sus F G Em C',
      [7, -1, -1, -1, 4, -1, 2, -1, 0, -1, 4, -1, -1, -1, -1, -1],
    ],
    'Fern Song': [
      70,
      2,
      'reed',
      'F Six G Am C Nine Dm G',
      [5, -1, 9, -1, 7, -1, -1, -1, 4, -1, -1, 7, 9, -1, -1, -1],
    ],
    'Tidal Pool': [
      74,
      -2,
      'felt',
      'C G F C Am F Dm G',
      [12, -1, 7, -1, 4, -1, -1, 2, 7, -1, 9, -1, -1, -1, 7, -1],
    ],
    'Side Streets': [
      81,
      3,
      'harp',
      'Dm Em F Am Nine Sus Am G',
      [2, 5, -1, 9, -1, -1, 7, -1, 4, -1, -1, 2, 0, -1, -1, -1],
    ],
    'Polar Drift': [
      64,
      5,
      'velvet',
      'Em F C Sus Dm Am F Six',
      [7, -1, -1, 4, -1, -1, 2, -1, 5, -1, -1, -1, 9, -1, -1, -1],
    ],

    Beachcomber: [
      72,
      0,
      'velvet',
      'Sus C Nine Am F C G Six',
      [2, -1, -1, -1, 7, -1, -1, 9, 12, -1, -1, -1, 4, -1, -1, -1],
    ],
    'Fog Bell': [
      80,
      -2,
      'felt',
      'F Am Six Sus C G Dm Nine',
      [9, -1, -1, 7, 5, -1, 4, -1, 0, -1, 4, -1, 7, -1, -1, -1],
    ],
    Breakwater: [
      90,
      2,
      'harp',
      'Dm G Am Em F C Sus Six',
      [2, -1, 5, 9, -1, 12, 9, -1, 7, -1, 2, 4, -1, -1, -1, -1],
    ],
    'Northern Lights': [
      96,
      -3,
      'glass',
      'Em Am Nine Dm Am Sus C F',
      [7, -1, 14, -1, -1, 16, -1, 12, 9, -1, 4, -1, -1, 7, -1, -1],
    ],
  };
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  class Player {
    start(song, rate = 1, fade = 0.035) {
      this.fadeIn = this.mix ? fade : 0;
      this.stop(fade);
      // Rain Lens supplies its own voicings and a chord-relative melody.
      const [bpm, transpose, voice, sequence, motif] =
        typeof song === 'string' ? songs[song] : [song.bpm, 0, 'felt', song.chords, null];
      this.step = 30 / (bpm * rate);
      this.pitch = transpose;
      this.voice = voice;
      this.harmony = Array.isArray(sequence) ? sequence : sequence.split(' ').map((name) => chords[name]);
      this.motif = motif;
    }
    get ratio() {
      return 2 ** ((this.pitch || 0) / 12);
    }
    connect(ctx, master) {
      this.ctx = ctx;
      this.mix = ctx.createGain();
      if (this.fadeIn) {
        this.mix.gain.value = 0;
        this.mix.gain.setTargetAtTime(0.72, ctx.currentTime, this.fadeIn);
        this.fadeIn = 0;
      } else this.mix.gain.value = 0.72;
      this.mix.connect(master);
      const delay = ctx.createDelay(1),
        echo = ctx.createGain();
      delay.delayTime.value = this.step * 0.75;
      echo.gain.value = 0.18;
      delay.connect(echo).connect(this.mix);
      this.send = delay;
      this.waves = {};
      for (const name of ['velvet', this.voice]) {
        const coefficients = Float32Array.from(voices[name]);
        this.waves[name] = ctx.createPeriodicWave(new Float32Array(coefficients.length), coefficients);
      }
    }
    note(name, pitch, time, duration, attack, volume, pan) {
      const ctx = this.ctx,
        osc = ctx.createOscillator(),
        env = ctx.createGain();
      osc.setPeriodicWave(this.waves[name]);
      osc.frequency.value = hz(pitch + this.pitch);
      env.gain.setValueAtTime(0, time);
      env.gain.linearRampToValueAtTime(volume, time + attack);
      env.gain.exponentialRampToValueAtTime(volume * 0.38, time + duration * 0.56);
      env.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      osc.connect(env);
      const stereo = ctx.createStereoPanner?.();
      if (stereo) {
        stereo.pan.value = pan;
        env.connect(stereo).connect(this.mix);
      } else env.connect(this.mix);
      if (name !== 'velvet') env.connect(this.send);
      osc.start(time);
      osc.stop(time + duration + 0.02);
    }
    // Schedule against game time so a pause, muted start or slow frame never
    // queues a backlog of notes. The pad can re-enter halfway through a bar.
    update(ctx, master, elapsed) {
      if (!ctx || ctx.state !== 'running' || !this.step) return;
      if (!this.mix) {
        this.connect(ctx, master);
        this.next = Math.floor(elapsed / this.step);
        this.bar = -1;
      }
      this.next = Math.max(this.next, Math.floor(elapsed / this.step));
      while (this.next * this.step < elapsed + 0.12) {
        const n = this.next++,
          bar = Math.floor(n / 8),
          position = n % 8;
        const delta = n * this.step - elapsed;
        const time = ctx.currentTime + Math.max(0, delta);
        const chord = this.harmony[bar % this.harmony.length];
        if (this.bar !== bar) {
          this.bar = bar;
          chord.forEach((pitch, i) =>
            this.note(
              'velvet',
              pitch,
              time + i * 0.022,
              (11 - position) * this.step,
              0.33,
              0.078 / (1 + i * 0.28),
              (i - 1.5) * 0.21,
            ),
          );
        }
        if (delta < -0.06) continue;
        const pitch = this.motif
          ? this.motif[n % 16]
          : position === 0 || position === 5
            ? chord[position === 0 ? 2 : 3] - 48
            : -1;
        if (pitch >= 0) {
          const answer = bar % 8 >= 4 && position >= 4;
          const midi = answer ? chord[2 + (bar % 2)] + (position % 3 === 0 ? 12 : 0) : 60 + pitch;
          const sustain = this.voice === 'reed' || this.voice === 'velvet';
          this.note(
            this.voice,
            midi,
            time,
            this.step * (sustain ? 5 : 3),
            sustain ? 0.18 : 0.022,
            0.09 + (position === 0 ? 0.025 : 0),
            0.25 * Math.sin(n),
          );
        }
        if (bar % 4 >= 2 && position % 4 === 2)
          this.note(
            'felt' in this.waves ? 'felt' : 'velvet',
            chord[1],
            time,
            this.step * 3,
            0.06,
            0.061,
            -0.35,
          );
      }
    }
    stop(fade = 0.035) {
      if (!this.mix) return;
      const old = this.mix;
      old.gain.setTargetAtTime(0, this.ctx.currentTime, fade);
      setTimeout(() => old.disconnect(), fade * 6200);
      this.mix = null;
    }
  }
  return { Player, songs };
})();
