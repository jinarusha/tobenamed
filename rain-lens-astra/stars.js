'use strict';

// Each drawing is one continuous path. The first eight indices also identify
// pictures in existing photo albums, so new designs go at the end.
const StarChart = (() => {
  // prettier-ignore
  const drawings = [
    ['Sailboat', [[-5,1],[-3,3],[3,3],[5,1],[-5,1],[0,1],[0,-4],[-4,0],[0,0],[4,0],[1,-3],[1,1]]],
    ['Whale', [[-5,0],[-4,-1.5],[-2,-2],[0,-1.5],[2,0.5],[4,0.5],[5,-2],[6,0],[5,1],[6,2],[4,1.5],[1,2.2],[-2,2],[-4,1.4],[-5,0]]],
    ['Paper plane', [[-5,-1],[5,-3],[1,2],[-1,1],[-2,3],[-2,0],[5,-3],[-1,1],[-2,3],[-3,0.5],[-5,-1]]],
    ['Rabbit', [[-4,1],[-4,-0.6],[-2.5,-2],[-1,-1.5],[0,0],[1,-1],[0.4,-3.5],[1,-4],[2,-1.5],[3,-4],[4,-3.5],[3,-1],[4,0.4],[3,1.6],[2,2],[2,3],[-4,3],[-4,1],[-5,0],[-5,1],[-4,1]]],
    ['Butterfly', [[0,0],[-2,-3],[-5,-3.6],[-4.6,-0.6],[-2.5,0.4],[-4,2],[-3,3.5],[-1,3],[0,0],[2,-3],[5,-3.6],[4.6,-0.6],[2.5,0.4],[4,2],[3,3.5],[1,3],[0,0],[0,-2]]],
    ['Fish', [[-5,0],[-2,-2],[1,-2.3],[4,0],[6,-2.2],[5,0],[6,2],[4,0],[1,2.1],[-2,2],[-5,0],[-3,-0.25]]],
    ['Balloon', [[-1.2,1],[-3,-1],[-2.75,-3],[-1.5,-4],[1.5,-4],[2.75,-3],[3,-1],[1.2,1],[-1.2,1],[-0.9,2.1],[0.9,2.1],[1.2,1],[0.9,2.1],[0.7,3.3],[-0.7,3.3],[-0.9,2.1]]],
    ['Swallow', [[-5,3],[-1,0],[-2,-1],[-4,-1.6],[-5,-4],[-1.2,-2.2],[1,-0.85],[3,-1.2],[5,-0.5],[3,0],[2,1],[3,3.7],[0.6,2.7],[-0.4,1.25],[-3,1.2],[-5,3]]],
    ['Moon', [[1.8,-3.8],[-0.5,-3.8],[-2.6,-2.5],[-3.5,-0.3],[-3,1.8],[-1.5,3.2],[0.6,3.6],[2.7,2.8],[3.9,1],[2.2,1.6],[0.5,1.2],[-0.5,-0.1],[-0.5,-1.8],[0.4,-3],[1.8,-3.8]]],
    ['Kite', [[1,1.5],[-1.7,-2],[1.5,-4],[4.5,-2],[1,1.5],[1.5,-4],[-1.7,-2],[4.5,-2],[1,1.5],[-0.3,2.8],[-2.1,2.4],[-3.6,2.5],[-4.9,3.7]]],
    ['Turtle', [[-4,0],[-3,-1.9],[-1,-2.9],[1,-2.9],[3,-1.8],[3.7,-0.2],[4.5,-1],[5.6,-0.6],[5.6,0.5],[4.3,1.1],[2.5,1.1],[3.2,2.9],[1.7,2.7],[0.5,1.4],[-1.5,1.4],[-3,2.8],[-3.9,2.7],[-3.3,1],[-5,0.3],[-4,0],[3.7,-0.2]]],
    ['Lighthouse', [[-4.8,3.5],[-2,2.9],[-1.2,-1.3],[-2,-1.3],[-1.3,-2.9],[0,-4],[1.3,-2.9],[2,-1.3],[1.2,-1.3],[2,2.9],[4.8,3.5],[-4.8,3.5],[-2,2.9],[1.7,1],[-1.5,0.4],[1.2,-1.3],[-1.2,-1.3]]],
    ['Kitten', [[-3.8,0],[-4,-3.8],[-1.7,-2.2],[0,-2.5],[1.7,-2.2],[4,-3.8],[3.8,0],[4.4,1.3],[3,2.7],[1,3.4],[-1,3.4],[-3,2.7],[-4.4,1.3],[-3.8,0]]],
    ['Jellyfish', [[-3.6,0],[-3.2,-2],[-1.9,-3.2],[0,-3.7],[1.9,-3.2],[3.2,-2],[3.6,0],[2.1,1],[2.8,2.4],[2.3,3.6],[2.8,2.4],[2.1,1],[1,-0.2],[0,1],[0.5,2.4],[-0.3,3.8],[0.5,2.4],[0,1],[-1,-0.2],[-2.1,1],[-1.6,2.4],[-2.3,3.6],[-1.6,2.4],[-2.1,1],[-3.6,0]]],
    ['Tulip', [[0,0],[-1.9,-0.9],[-2.6,-3.8],[-0.9,-2.6],[0,-4],[0.9,-2.6],[2.6,-3.8],[1.9,-0.9],[0,0],[0,3.6],[-2.6,2.6],[-3.7,0.6],[-1.6,1.3],[0,3.6],[1.6,1.3],[3.7,0.6],[2.6,2.6],[0,3.6]]],
    ['Heart', [[0,3.8],[-3.8,0.6],[-4.6,-1.4],[-4,-2.8],[-2.5,-3.5],[-1.1,-3],[0,-1.7],[1.1,-3],[2.5,-3.5],[4,-2.8],[4.6,-1.4],[3.8,0.6],[0,3.8]]],
    ['Umbrella', [[-4.7,0],[-3.6,-2],[-1.9,-3.1],[0,-3.5],[1.9,-3.1],[3.6,-2],[4.7,0],[3.2,-0.5],[1.5,0.4],[0,-0.3],[-1.5,0.4],[-3.2,-0.5],[-4.7,0],[-1.5,0.4],[0,-3.5],[1.5,0.4],[0,-0.3],[0,2.6],[-0.8,3.4],[-1.9,3.2],[-2.4,2.3]]],
    ['Peaks', [[-5.5,3],[-3.1,-1.5],[-1,0.6],[1.6,-3.8],[5.5,3],[-5.5,3],[-3.1,-1.5],[-2,-0.4],[-3,-0.1],[-3.8,-0.2],[-5.5,3],[-2.5,3],[-1,0.6],[0.3,-1.6],[1.2,-0.9],[2,-1.8],[3.2,-1.1]]],
    ['Planet', [[-3.3,0],[-2.5,-2.2],[-0.6,-3.3],[1.4,-3],[3,-1.5],[5.6,-1.6],[4.7,-0.6],[2.3,0.5],[-1,1.5],[-4.4,2],[-5.6,1.6],[-3.3,0],[-2.7,2],[-1,3.2],[1,3.2],[2.8,1.7],[3.3,0],[3,-1.5]]],
    ['Cherries', [[-3,0],[-4.3,0.9],[-4.5,2.5],[-3.3,3.6],[-1.6,3.4],[-0.8,2],[-1.5,0.5],[-3,0],[-1.6,-2],[0.4,-3.5],[2.5,-3.7],[4.6,-2],[2.4,-1.9],[0.4,-3.5],[1.9,-1.3],[2.5,0],[1,0.8],[0.8,2.4],[2,3.5],[3.7,3.3],[4.5,1.9],[3.9,0.5],[2.5,0]]],
    ['Owl', [[-3,-3.8],[-1.2,-2.6],[1.2,-2.6],[3,-3.8],[2.8,-0.8],[3.8,2.5],[2.2,1.8],[1.3,3.4],[-1.3,3.4],[-2.2,1.8],[-3.8,2.5],[-2.8,-0.8],[-3,-3.8],[-1.2,-2.6],[0,-1.3],[1.2,-2.6]]],
    ['Music', [[-1.8,1],[-3.3,0.9],[-4.5,1.8],[-4.2,3.2],[-2.7,3.5],[-1.8,2.6],[-1.8,-2.7],[3.8,-4],[3.8,-2.6],[-1.8,-1.3],[3.8,-2.6],[3.8,0],[2.3,-0.1],[1.1,0.8],[1.4,2.2],[2.9,2.5],[3.8,1.6],[3.8,0]]],
    ['Fir tree', [[0,-4],[-2.6,-1.5],[-1.2,-1.5],[-3.3,0.6],[-1.6,0.6],[-4,2.6],[-0.8,2.6],[-0.8,3.8],[0.8,3.8],[0.8,2.6],[4,2.6],[1.6,0.6],[3.3,0.6],[1.2,-1.5],[2.6,-1.5],[0,-4]]],
    ['Shooting star', [[-5.5,3.4],[-2,0],[0,-1.5],[1.5,-1.9],[2.4,-4],[3.4,-2],[5.6,-1.8],[4,-0.2],[4.4,2],[2.4,1],[0.4,2],[0.8,-0.2],[0,-1.5],[1.5,-1.9],[2.4,-4],[-1,-2.7],[-3.6,-0.2],[-5.5,3.4],[0.4,2]]],
  ];

  const pictures = drawings.map(([, points]) => points);
  const names = drawings.map(([name]) => name);
  // Interleave familiar and new pictures on the drive and in the chart.
  const order = [0, 1, 8, 9, 10, 3, 11, 12, 13, 4, 14, 15, 5, 16, 17, 2, 18, 19, 20, 6, 21, 22, 7, 23];
  const next = (id) => order[(order.indexOf(id) + 1) % order.length];
  // A trail can continue past a closed silhouette (the kite string, for
  // example). Filling the open part would paint a triangle across the sky.
  const loops = pictures.map((points) =>
    points.findLastIndex(([x, y]) => x === points[0][0] && y === points[0][1]),
  );
  function fill(c, id, xy) {
    const shape = new Path2D();
    for (let i = 0; i <= loops[id]; i++) shape.lineTo(...xy[i]);
    c.fill(shape);
  }
  const key = 'backseat-stars-v1';
  const counts = pictures.map(() => 0);
  const finished = new Set();
  let current;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (order.includes(saved?.current)) current = saved.current;
    for (const i of order) {
      const count = saved?.counts?.[i];
      if (Number.isInteger(count) && count > 0 && count < pictures[i].length) counts[i] = count;
      if (saved?.finished?.includes(i)) finished.add(i);
    }
  } catch {}
  function remember(id, count) {
    const complete = count === pictures[id].length;
    if (complete) finished.add(id);
    current = complete ? next(id) : id;
    counts[id] = complete ? 0 : count;
    try {
      localStorage.setItem(key, JSON.stringify({ current, counts, finished: [...finished] }));
    } catch {}
  }

  // The little details appear only when the figure lights up. The chart uses
  // the same drawings at rest, with no motion or game state to keep alive.
  function details(c, id, at, unit, time) {
    c.save();
    c.lineCap = 'round';
    c.lineWidth = Math.max(1, unit * 0.055);
    c.strokeStyle = '#fff5cd';
    const dot = (x, y, r, color = '#fff3bd') => Road.disc(c, ...at(x, y), r * unit, color);
    const line = (...points) => {
      c.beginPath();
      for (const p of points) c.lineTo(...at(...p));
      c.stroke();
    };
    const star = (x, y, r) => Road.star(c, ...at(x, y), r * unit, '#ffe799');
    const twinkle = 0.8 + 0.2 * Math.cos(3 * time);
    switch (names[id]) {
      case 'Whale':
        dot(-3.4, -0.35, 0.2);
        break;
      case 'Rabbit':
        dot(2.8, 0.1, 0.16);
        break;
      case 'Peaks':
        star(-2, -3.2, 0.55 * twinkle);
        star(-4, -2.7, 0.34);
        break;
      case 'Moon':
        star(2.1, -1.6, twinkle);
        star(4, -2.9, 0.37);
        break;
      case 'Turtle':
        dot(5, -0.1, 0.16);
        line([-2.6, 0], [-1, -1.5], [1, -1.5], [2.6, 0]);
        line([-1, -1.5], [-1, -2.9]);
        line([1, -1.5], [1, -2.9]);
        break;
      case 'Kitten':
        for (const side of [-1, 1]) {
          dot(side * 1.9, 0, 0.26);
          line([side * 2.5, 1.1], [side * 5.3, 0.6]);
          line([side * 2.5, 1.6], [side * 5, 2.3]);
          line([0, 1], [0, 1.5], [side * 0.5, 1.8], [side * 0.95, 1.5]);
        }
        dot(0, 1, 0.22, '#ffa9b5');
        break;
      case 'Jellyfish':
        for (const side of [-1, 1]) dot(side, -1.6, 0.21);
        break;
      case 'Owl':
        for (const side of [-1, 1]) {
          const p = at(side * 1.35, -0.85);
          c.beginPath();
          c.arc(...p, unit * 0.95, 0, Road.tau);
          c.stroke();
          dot(side * 1.35 + 0.14 * Math.sin(time * 2), -0.85, 0.32);
        }
        line([-0.45, 0.2], [0, 0.85], [0.45, 0.2]);
        break;
      case 'Lighthouse': {
        const [x, y] = at(0, -2.15);
        const dx = 6 * unit * Math.cos(time * 1.75);
        const light = c.createLinearGradient(x, y, x + dx, y);
        light.addColorStop(0, '#fff4aacc');
        light.addColorStop(1, '#ffe7b000');
        c.fillStyle = light;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + dx, y - 1.4 * unit);
        c.lineTo(x + dx, y + 1.4 * unit);
        c.fill();
        star(0, -2.15, 0.7);
        break;
      }
      case 'Umbrella':
        for (let i = -4; i <= 4; i++) {
          const y = -4 + ((time * 1.8 + (i + 5) * 1.7) % 1) * 0.73 * Math.abs(i);
          if (i) line([i, y], [i - 0.1, y + 0.42]);
        }
        break;
      case 'Cherries':
        for (const x of [-3.3, 1.9]) line([x, 1], [x - 0.35, 1.5]);
        break;
      case 'Fir tree':
        star(0, -3.8, twinkle * 0.88);
        for (let i = 0; i < 7; i++)
          dot(
            Math.sin(i * 2.4) * (0.4 + i * 0.31),
            -2.4 + i * 0.7,
            0.14,
            ['#ffc77a', '#ffadb5', '#8ffded'][i % 3],
          );
        break;
    }
    c.restore();
  }

  function thumbnail(canvas, id) {
    const c = canvas.getContext('2d');
    const scale = 14;
    const at = (x, y) => [canvas.width / 2 + x * scale, canvas.height / 2 + y * scale];
    const points = pictures[id];
    c.lineJoin = 'round';
    c.lineWidth = 2.2;
    c.strokeStyle = '#fff1c7';
    c.fillStyle = '#a7e5ff28';
    c.shadowColor = '#8ad3ff';
    c.shadowBlur = 6;
    c.beginPath();
    const xy = points.map((p) => at(...p));
    for (const p of xy) c.lineTo(...p);
    fill(c, id, xy);
    c.stroke();
    details(c, id, at, scale, 0);
    for (const p of points) Road.star(c, ...at(...p), 5.2);
    if (counts[id]) {
      c.beginPath();
      for (const p of points.slice(0, counts[id])) c.lineTo(...at(...p));
      c.strokeStyle = '#ffb647';
      c.lineWidth = 3.8;
      c.stroke();
      Road.star(c, ...at(...points[counts[id]]), 11, '#ffd76b');
    }
  }

  function show(list, selected, choose) {
    list.replaceChildren();
    for (const id of order) {
      const button = document.createElement('button');
      const canvas = document.createElement('canvas');
      canvas.width = 192;
      canvas.height = 128;
      canvas.setAttribute('aria-hidden', 'true');
      thumbnail(canvas, id);
      button.append(canvas, names[id]);
      button.setAttribute('aria-pressed', String(id === selected));
      if (finished.has(id)) button.className = 'lit';
      const status = counts[id] ? 'Resume' : finished.has(id) ? 'Draw again' : 'Draw';
      button.setAttribute('aria-label', status + ' ' + names[id]);
      button.onclick = () => choose(id);
      list.append(button);
    }
    list.querySelector('[aria-pressed=true]').focus();
  }
  return {
    pictures,
    names,
    next,
    counts,
    remember,
    fill,
    details,
    show,
    get current() {
      return current;
    },
  };
})();
