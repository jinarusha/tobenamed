'use strict';

const MUSIC_LOOKAHEAD = 0.16;
const midiFrequency = (note) => 440 * 2 ** ((note - 69) / 12);

class RainSound {
  constructor(enabled) {
    this.enabled = enabled;
    this.driving = false;
    this.context = null;
    this.channel = null;
  }

  beginRide(ride, listening) {
    this.ride = ride;
    this.listening = listening;
    this.layers = new Map();
    this.setDriving(true, 0);
  }

  setEnabled(enabled, elapsed) {
    this.enabled = enabled;
    this.sync(elapsed);
  }

  setDriving(driving, elapsed) {
    this.driving = driving;
    this.sync(elapsed);
  }

  sync(elapsed) {
    const audible = this.enabled && this.driving;
    if (audible) this.unlock();
    if (!this.context) return;

    const { context } = this;
    const now = context.currentTime;
    this.output.gain.setTargetAtTime(audible ? 0.64 : 0, now, 0.045);
    this.rainLevel.gain.setTargetAtTime(audible ? this.ride.rainLevel : 0, now, 0.14);

    if (audible && !this.channel) {
      this.channel = context.createGain();
      this.channel.gain.setValueAtTime(0, now);
      this.channel.gain.linearRampToValueAtTime(1, now + 0.18);
      this.channel.connect(this.output);
      this.channel.connect(this.reverb);
      this.nextBar = Math.floor(elapsed / this.ride.measure);
    } else if (!audible && this.channel) {
      const oldChannel = this.channel;
      oldChannel.gain.cancelScheduledValues(now);
      oldChannel.gain.setTargetAtTime(0, now, 0.038);
      setTimeout(() => oldChannel.disconnect(), 150);
      this.channel = null;
    }
  }

  unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!this.context) {
      try {
        const context = new Audio();
        const output = context.createGain();
        output.gain.value = 0;
        output.connect(context.destination);

        const room = context.createBuffer(2, Math.round(context.sampleRate * 1.65), context.sampleRate);
        for (let channel = 0; channel < room.numberOfChannels; channel++) {
          const samples = room.getChannelData(channel);
          let smooth = 0;
          for (let i = 0; i < samples.length; i++) {
            smooth = 0.62 * smooth + 0.38 * (2 * Math.random() - 1);
            samples[i] = smooth * (1 - i / samples.length) ** 3;
          }
        }
        const reverb = context.createConvolver();
        const wet = context.createGain();
        reverb.buffer = room;
        wet.gain.value = 0.24;
        reverb.connect(wet).connect(output);

        const rainBuffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
        const samples = rainBuffer.getChannelData(0);
        let smooth = 0;
        for (let i = 0; i < samples.length; i++) {
          const white = Math.random() * 2 - 1;
          smooth = 0.976 * smooth + 0.024 * white;
          samples[i] = (0.31 * white + 2.7 * smooth) * Math.min(1, i / 512, (samples.length - i - 1) / 512);
        }
        const rain = context.createBufferSource();
        const filter = context.createBiquadFilter();
        const rainLevel = context.createGain();
        rain.buffer = rainBuffer;
        rain.loop = true;
        filter.type = 'lowpass';
        filter.frequency.value = 1260;
        rainLevel.gain.value = 0;
        rain.connect(filter).connect(rainLevel).connect(output);
        rain.start();

        const wave = (harmonics) =>
          context.createPeriodicWave(new Float32Array(harmonics.length), Float32Array.from(harmonics));
        this.waves = {
          pad: wave([0, 1, 0.16, 0.057, 0.025]),
          keys: wave([0, 1, 0.11, 0.23, 0.038]),
          bass: wave([0, 1, 0.28, 0.043]),
        };
        this.context = context;
        this.output = output;
        this.reverb = reverb;
        this.rainLevel = rainLevel;
      } catch {
        // Timing and visual cues work in browsers that can't start Web Audio.
        return;
      }
    }
    if (this.context.state === 'suspended' || this.context.state === 'interrupted') {
      this.context.resume().catch(() => {});
    }
  }

  update(elapsed) {
    if (!this.channel || this.context.state !== 'running') return;
    const { measure, chart } = this.ride;
    this.nextBar = Math.max(this.nextBar, Math.floor(elapsed / measure));
    while (this.nextBar < chart.length && this.nextBar * measure <= elapsed + MUSIC_LOOKAHEAD) {
      const bar = this.nextBar++;
      const lead = bar * measure - elapsed;
      this.playBar(bar, this.context.currentTime + Math.max(0, lead), Math.max(0, -lead));
    }
  }

  playBar(bar, start, skipped) {
    const { beat, measure, chords, id } = this.ride;
    const chord = chords[bar % chords.length];
    const layer = this.listening ? (bar % 4 < 2 ? 1 : 2) : this.layers.get(bar) || 0;
    for (let voice = 0; voice < chord.length; voice++) {
      const length = measure + 0.62 - skipped;
      this.note(
        'pad',
        chord[voice],
        start + voice * 0.06,
        length,
        0.54,
        0.096 / (1 + 0.45 * voice),
        [-0.14, -0.4, 0.38, 0.18][voice],
      );
    }

    const underpass = id === 'underpass';
    const keys =
      this.ride.keys ||
      (id === 'daybreak'
        ? [
            [0, 1],
            [0.75, 2],
            [1.5, 3],
            [2.25, 2],
            [3, 1],
          ]
        : underpass
          ? [
              [0.5, 2],
              [1.5, 3],
              [3, 2],
            ]
          : [
              [0, 2],
              [1.5, 3],
              [2.75, 2],
            ]);
    if (layer & 1) {
      for (const [offset, voice] of keys) {
        const delay = offset * beat - skipped;
        if (delay >= -0.04)
          this.note('keys', chord[voice] + 12, start + Math.max(0, delay), beat * 1.9, 0.046, 0.19, 0.23);
      }
    }
    if (layer & 2) {
      for (const [offset, voice] of [
        [0, 0],
        [underpass ? 2.5 : 2, 1],
      ]) {
        const delay = offset * beat - skipped;
        if (delay >= -0.04)
          this.note('bass', chord[voice] - 12, start + Math.max(0, delay), beat * 2.15, 0.13, 0.22, -0.17);
      }
    }
  }

  note(type, pitch, start, length, attack, level, pan) {
    const { context } = this;
    const voice = context.createOscillator();
    const envelope = context.createGain();
    const end = start + length;
    voice.setPeriodicWave(this.waves[type]);
    voice.frequency.value = midiFrequency(pitch);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(level, start + Math.min(attack, length * 0.35));
    envelope.gain.exponentialRampToValueAtTime(level * 0.62, start + length * 0.53);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    voice.connect(envelope);
    if (context.createStereoPanner) {
      const stereo = context.createStereoPanner();
      stereo.pan.value = pan;
      envelope.connect(stereo).connect(this.channel);
    } else {
      envelope.connect(this.channel);
    }
    voice.start(start);
    voice.stop(end);
  }

  catchDrop(light, charge, spills, elapsed) {
    if (spills) {
      const firstBar = Math.floor((elapsed + MUSIC_LOOKAHEAD) / this.ride.measure) + 1;
      const layer = spills % 2 ? 1 : 2;
      for (let bar = firstBar; bar < firstBar + 2; bar++) {
        this.layers.set(bar, (this.layers.get(bar) || 0) | layer);
      }
    }
    if (!this.channel || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const chord = this.ride.chords[light.bar % this.ride.chords.length];
    this.note('keys', chord[charge + 1] + 12, now, 0.27, 0.014, 0.2, 0.05);

    if (spills) {
      for (let note = 0; note < 3; note++) {
        this.note(
          'keys',
          chord[2 - note] + 12,
          now + SPILL_DELAY + note * 0.087,
          0.57,
          0.041,
          0.15 - 0.018 * note,
          0.1 - note * 0.1,
        );
      }
    }
  }

  loop() {
    this.nextBar = 0;
  }
}
