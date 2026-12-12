'use strict';

// Times are in seconds on the first coast. Later rides use beats in their
// respective scores. Gold trails are keyed by the one-based lamp number.
const SPRINTS = [
  {
    name: 'Sunset Coast',
    song: 'Beachcomber',
    duration: 20,
    speed: 0.2,
    window: 0.2,
    chart: [1.8, 3.5, 5.2, 6.85, 8.45, 10, 11.5, 13, 14.45, 15.9, 17.35, 18.8],
    holds: { 3: 0.64, 6: 0.64, 9: 0.64, 12: 0.64 },
  },
  {
    name: 'Beacon Point',
    song: 'Fog Bell',
    tile: 2,
    focus: 0.84,
    duration: 22,
    speed: 0.215,
    window: 0.21,
    bpm: 80,
    chart: [2, 4, 6, 8, 10.5, 12, 14, 16, 18, 20.5, 22, 24, 26, 28],
    holds: { 2: 0.48, 5: 0.62, 9: 0.75, 13: 0.86 },
  },
  {
    name: 'Harbor Lights',
    song: 'Breakwater',
    tile: 1,
    focus: 0.53,
    duration: 24,
    speed: 0.235,
    window: 0.19,
    bpm: 90,
    chart: [3, 5, 7, 9, 11, 13.5, 15.5, 17.5, 19.5, 21, 23, 25, 27, 29.5, 31.5, 33.5],
    holds: { 4: 0.8, 7: 0.45, 11: 0.8, 15: 0.65 },
  },
  {
    name: 'Aurora Sound',
    song: 'Northern Lights',
    tile: 3,
    focus: 0.6,
    duration: 26,
    speed: 0.265,
    window: 0.17,
    bpm: 96,
    chart: [3, 5, 7.5, 9.5, 11.5, 13.5, 15.5, 17.5, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40],
    holds: { 3: 0.68, 8: 0.92, 14: 0.55, 18: 0.82 },
  },
].map((route) => ({
  ...route,
  lights: route.chart.map((n, i) => {
    const time = route.bpm ? (n * 60) / route.bpm : n;
    const hold = route.holds[i + 1] || 0;
    return { time, distance: time * route.speed, hold, gold: hold > 0 };
  }),
}));
if (typeof module !== 'undefined') module.exports = SPRINTS;
