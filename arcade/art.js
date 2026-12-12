// The menu and box covers use the same little pixel brush. Paint at native
// resolution and let the browser do nearest-neighbor scaling.
'use strict';
(() => {
  const ink = '#201c40',
    cream = '#fff6d5';
  function brush(canvas, width, height) {
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const c = canvas.getContext('2d');
    let seed = 2231;
    const rand = (n) => ((seed = (seed * 16807) % 2147483647) / 2147483647) * n;
    function box(x, y, w, h, color) {
      c.fillStyle = color;
      c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }
    function line(x, y, u, v, color, weight = 1) {
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(u - x), Math.abs(v - y))));
      for (let i = 0; i <= steps; i++)
        box(x + ((u - x) * i) / steps, y + ((v - y) * i) / steps, weight, weight, color);
    }
    function oval(x, y, a, b, color) {
      for (let dy = -b; dy <= b; dy++) {
        const r = Math.round(a * Math.sqrt(1 - (dy / (b + 0.15)) ** 2));
        box(x - r, y + dy, 2 * r + 1, 1, color);
      }
    }
    function gradient(y, h, ...colors) {
      const g = c.createLinearGradient(0, y, 0, y + h);
      colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
      box(0, y, width, h, g);
    }
    function glow(x, y, r, color) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, color.slice(0, 7) + '00');
      box(x - r, y - r, r * 2, r * 2, g);
    }
    function star(x, y, r = 2, color = cream) {
      box(x - r, y, 2 * r + 1, 1, color);
      box(x, y - r, 1, 2 * r + 1, color);
      if (r > 2) box(x - 1, y - 1, 3, 3, color);
    }
    function stars(n, h) {
      for (let i = 0; i < n; i++) {
        const x = rand(width),
          y = rand(h);
        if (i % 17 === 0) star(x, y, 1);
        else box(x, y, 1, 1, i % 2 ? '#ffffff92' : '#ffdfb84f');
      }
    }
    function cloud(x, y, size, shade, light, edge) {
      // Uneven clusters with a warm lower rim and wind-sheared edges.
      const lumps = [];
      for (let i = 0; i < 45; i++) {
        const dx = rand(2) - 1,
          r = 1 + Math.floor(rand(0.13 * size) * (1 - Math.abs(dx) * 0.8));
        lumps.push([x + dx * size * 0.55, y - size * (1 - dx * dx) * rand(0.17), r]);
      }
      for (const [col, dy] of [
        [edge, 2],
        [light, 0],
        [shade, -2],
      ]) {
        for (const [cx, cy, r] of lumps) oval(cx, cy + dy, r * 1.65, r, col);
      }
      for (let i = 0; i < 25; i++) {
        const dx = (rand(1.4) - 0.75) * size;
        box(x + dx, y + rand(size * 0.18) - 2, 1 + rand(size * 0.3), 1, i % 4 ? light : edge);
      }
    }
    function mountain(base, amp, color, phase, rough = 1) {
      let noise = 0;
      for (let x = 0; x < width; x++) {
        noise = noise * 0.92 + (rand(2) - 1) * rough;
        const v = x / width;
        const y =
          base +
          amp *
            (Math.sin(v * 10 + phase) * 0.53 +
              Math.sin(v * 24 + phase * 2) * 0.24 +
              Math.sin(v * 48 + phase) * 0.11) +
          noise;
        box(x, y, 1, height, color);
      }
    }
    function pine(x, y, h, color) {
      box(x, y - h, 1, h, color);
      for (let i = 1; i < h * 0.94; i++) {
        const r = i * (0.12 + rand(0.11));
        box(x - r, y - h + i, r * 2, 1, color);
        if (i % 3 === 0) box(x - r - 1, y - h + i + 1, r * 2 + 2, 1, color);
      }
    }
    function wires(x, y, h, color) {
      box(x, y, 3, h, color);
      box(x, y, 1, h, '#ffffff20');
      for (let j = 0; j < 2; j++) {
        const row = y + 5 + j * 8;
        box(x - 9, row, 21, 2, color);
        for (const d of [-7, 1, 9]) box(x + d, row - 3, 2, 4, color);
        line(x - 6, row + 1, x + 1, row + 6, color);
        line(x + 8, row + 1, x + 2, row + 6, color);
      }
      box(x + 3, y + 19, 4, 9, color);
      box(x - 3, y + 24, 8, 1, color);
      for (const [dx, dy, slope] of [
        [-7, 2, 0.21],
        [8, 2, 0.24],
        [8, 10, 0.27],
      ]) {
        for (let i = 0; i < width; i++) {
          const d = i - x - dx;
          if (d > 104) break;
          const curve = d < 0 ? d * (slope + 0.18) : d * (slope + 0.23) - d * d * 0.0014;
          box(i, y + dy + curve, 1, 1, color);
        }
      }
    }
    function gull(x, y, col) {
      line(x - 4, y - 2, x, y, col);
      line(x, y, x + 3, y - 2, col);
      box(x + 3, y - 2, 2, 1, col);
    }
    function lamp(x, y, base, r) {
      box(x - 12, y + 3, 2, base - y, ink);
      line(x - 12, y + 4, x - 7, y - 1, ink, 2);
      box(x - 8, y - 1, 13, 2, ink);
      box(x - 4, y - 3, 8, 3, ink);
      glow(x, y + 3, r, '#ffa03a');
      glow(x, y + 3, r * 0.52, '#ffda69');
      box(x - 4, y + 1, 9, 2, '#fffad8');
      box(x - 2, y + 3, 5, 1, '#ffdc75');
    }
    function car(x, y) {
      const red = '#ed4a3e',
        high = '#ff925a',
        dark = '#ab3040';
      const rect = (u, v, w, h, col) => box(x + u, y + v, w, h, col);
      rect(1, 19, 47, 2, ink);
      rect(3, 9, 41, 10, ink);
      rect(6, 2, 24, 8, ink);
      for (let j = 0; j < 8; j++) rect(5 - Math.floor(j / 3), 2 + j, 26 + j * 1.55, 1, ink);
      rect(6, 3, 24, 1, cream);
      rect(5, 4, 27, 2, '#f9b17c');
      for (let j = 0; j < 6; j++) {
        rect(7 - Math.floor(j / 3), 5 + j, 23 + j * 1.6, 1, '#413561');
        rect(9 - Math.floor(j / 3), 5 + j, 20 + j * 1.6, 1, j < 2 ? '#fa8a64' : '#855077');
      }
      rect(16, 5, 2, 6, ink);
      rect(28, 5, 2, 6, ink);
      rect(7, 5, 1, 5, ink);
      rect(11, 8, 4, 3, ink);
      rect(21, 7, 4, 4, ink);
      rect(2, 10, 43, 8, ink);
      rect(1, 13, 46, 6, ink);
      rect(3, 11, 41, 6, red);
      rect(3, 11, 40, 1, high);
      rect(4, 15, 40, 2, dark);
      rect(1, 16, 5, 2, '#bd91a4');
      rect(42, 16, 6, 2, '#dfc1b8');
      rect(42, 12, 4, 3, '#fffba2');
      rect(2, 12, 3, 2, '#ffb546');
      rect(18, 13, 3, 1, ink);
      rect(29, 12, 1, 5, dark);
      for (const i of [11, 36]) {
        oval(x + i, y + 18, 4, 4, ink);
        oval(x + i, y + 18, 2, 2, '#957590');
        rect(i - 1, 17, 2, 2, cream);
      }
      rect(7, 0, 22, 2, ink);
      rect(10, -6, 12, 6, ink);
      rect(11, -5, 10, 4, '#faaa46');
      rect(14, -5, 2, 4, dark);
      rect(21, -4, 6, 4, ink);
      rect(22, -3, 4, 3, '#64c4bb');
    }
    return {
      box,
      line,
      oval,
      gradient,
      glow,
      star,
      stars,
      cloud,
      mountain,
      pine,
      wires,
      gull,
      lamp,
      car,
      rand,
    };
  }

  function scenery() {
    const w = Math.min(800, Math.max(150, Math.round((300 * innerWidth) / innerHeight)));
    const { box, oval, gradient, glow, stars, cloud, mountain, pine, wires, gull, rand } = brush(
      document.querySelector('#sky'),
      w,
      300,
    );
    gradient(0, 160, '#494489', '#8062b0', '#dc81aa', '#ffa377', '#ffde91');
    stars(w * 0.32, 92);
    const sx = Math.round(w * 0.84);
    glow(sx, 106, 98, '#ffb141');
    oval(sx, 106, 21, 21, '#fff5ad');
    for (let i = 0; i < 8; i++) box(sx - 25, 110 + i * 3, 50, 1, '#ffac7190');
    for (const [x, y, r] of [
      [0.05, 61, 80],
      [0.04, 88, 118],
      [0.27, 101, 47],
      [0.94, 67, 62],
      [1, 88, 119],
      [0.71, 108, 74],
      [0.11, 125, 125],
      [0.96, 130, 155],
    ]) {
      const low = y > 95;
      cloud(
        x * w,
        y,
        r,
        low ? '#ff9d80' : '#d978a1',
        low ? '#ffc180' : '#fa909a',
        low ? '#ffdc90' : '#ffc08a',
      );
    }
    for (let i = 0; i < 95; i++) box(rand(w), 70 + rand(84), rand(28) + 1, 1, '#ffc49b4f');
    for (const [x, y] of [
      [0.77, 78],
      [0.79, 73],
      [0.815, 79],
      [0.175, 94],
      [0.198, 99],
    ])
      gull(x * w, y, '#5b3e71');
    mountain(139, 18, '#db7890', 5);
    mountain(155, 27, '#a35d91', 3);
    mountain(170, 30, '#674d87', 4);
    gradient(181, 76, '#fc9b80', '#b16a99', '#55487e');
    for (let i = 0; i < w * 2; i++) {
      const x = rand(w);
      box(x, 182 + rand(66), rand(13) + 1, 1, Math.abs(x - sx) < rand(32) ? '#ffda8a' : '#ffd6ad43');
    }
    for (let x = 0; x < w; x++) {
      const y = 207 + 17 * Math.sin((x / w) * 7 - 2) + 5 * Math.sin(x * 0.065);
      box(x, y, 1, 55, '#494075');
      if (rand(1) > 0.3) pine(x, y + 5, 5 + rand(21), '#494075');
    }
    for (let i = 0; i < w / 3; i++) {
      const x = rand(w),
        y = 217 + rand(20),
        h = rand(17) + 4;
      box(x, y - h, rand(10) + 3, h + 18, '#39335f');
      for (let j = 0; j < h - 1; j += 3) if (rand(2) > 1) box(x + 1, y - h + j + 1, rand(3), 1, '#ffae64');
    }
    const pole = Math.floor(w * 0.073);
    // Anchor the transmission lines on a smaller pole in the distance.
    box(pole + 103, 105, 2, 135, '#403158');
    box(pole + 96, 109, 18, 2, '#403158');
    box(pole + 96, 117, 18, 2, '#403158');
    wires(pole, 74, 180, '#322754');
    for (let i = 0; i < w * 0.63; i++) {
      const x = rand(w);
      pine(x, 253, 15 + rand(23) + 65 * Math.pow(Math.abs(x / w - 0.5) * 2, 7), '#27264c');
    }
    box(0, 246, w, 54, ink);
    // Guardrail, road and roadside flowers.
    for (let i = 0; i < w; i += 22) box(i, 238, 3, 12, '#161736');
    box(0, 238, w, 4, '#423258');
    box(0, 238, w, 1, '#d47e80');
    box(0, 243, w, 1, '#75506f');
    box(0, 250, w, 3, '#573755');
    box(0, 253, w, 1, '#ffa061');
    gradient(254, 46, '#38284e', '#221f40', '#181835');
    for (let i = 0; i < w; i += 52) box(i, 268, 30, 2, '#c58177');
    for (let i = 0; i < w; i++) box(rand(w), 255 + rand(43), rand(9), 1, '#a9779024');
    for (let i = 0; i < w * 1.4; i++) {
      const x = rand(w),
        y = 289 + rand(15) - 19 * Math.pow(Math.abs(x / w - 0.5) * 2, 5);
      box(x, y, 2, 24, '#151531');
      if (i % 5 === 0) box(x, y - 1, 2, 2, i % 3 ? '#ed7577' : '#ffbc64');
    }
  }

  function cover(canvas, id, t = 0) {
    const {
      box,
      line,
      oval,
      gradient,
      glow,
      star,
      stars,
      cloud,
      mountain,
      pine,
      wires,
      gull,
      lamp,
      car,
      rand,
    } = brush(canvas, 96, 90);
    const c = canvas.getContext('2d');
    const sway = Math.sin(t * 2.5);
    const blink = t % 4 > 3.78;
    if (id === 'scenery-hop') {
      gradient(0, 90, '#4496cd', '#78d8e6', '#ffefae', '#eeb969');
      cloud(8, 31, 36, '#fff9d9', '#fbdfb7', '#ffe8ba');
      cloud(86, 22, 43, '#fff9d9', '#ffdfb8', '#fff4bb');
      mountain(51, 11, '#67b596', 2, 0.4);
      mountain(58, 9, '#339274', 0, 0.4);
      for (let i = 0; i < 32; i++) pine(rand(96), 72, rand(28) + 12, '#217064');
      for (const x of [4, 66, 87]) {
        box(x, 64, 12, 10, '#fff2bd');
        line(x - 2, 64, x + 5, 58, '#a34336', 3);
        line(x + 5, 58, x + 12, 64, '#a34336', 3);
        box(x + 5, 67, 3, 7, '#833a40');
      }
      mountain(74, 3, '#9dc64e', 0, 0.5);
      for (let i = 0; i < 175; i++)
        box(rand(96), 74 + rand(16), 2, 2, ['#ffe259', '#42935d', '#ff9252', '#37945a'][i % 4]);
      // Sunny scarf, satchel and long ears.
      const dark = '#183b48',
        jade = '#50a77b',
        mint = '#92dc98';
      box(34, 73, 26, 17, ink);
      box(36, 76, 22, 14, '#9d5241');
      box(37, 77, 6, 13, '#e99452');
      box(32, 74, 30, 5, ink);
      box(34, 75, 26, 3, '#ffbd64');
      box(49, 81, 2, 8, '#633949');
      c.save();
      const hop = Math.sin(Math.PI * Math.min(1, (t % 3.5) / 0.92));
      c.translate(0, -Math.round(hop * 11));
      for (let i = 0; i < 18; i++) {
        box(37 - i * 0.44, 36 - i, 10, 5, dark);
        box(48 + i * 0.15, 34 - i, 10, 5, dark);
      }
      for (let i = 0; i < 17; i++) {
        box(39 - i * 0.44, 37 - i, 6, 5, mint);
        box(50 + i * 0.15, 35 - i, 6, 5, mint);
        if (i < 13) {
          box(41 - i * 0.44, 37 - i, 3, 3, '#f89e7c');
          box(52 + i * 0.15, 35 - i, 3, 3, '#f89e7c');
        }
      }
      oval(44, 62, 14, 12, dark);
      oval(44, 62, 12, 10, jade);
      oval(49, 64, 7, 7, cream);
      oval(47, 46, 18, 15, dark);
      oval(47, 46, 16, 13, jade);
      oval(49, 43, 14, 10, mint);
      oval(51, 47, 12, 10, '#ffefc7');
      oval(42, 50, 5, 5, '#ffefc7');
      for (const x of [45, 57]) {
        if (blink) box(x, 46, 3, 1, dark);
        else {
          box(x, 43, 3, 6, dark);
          box(x, 43, 1, 2, 'white');
        }
      }
      box(51, 49, 3, 2, dark);
      box(40, 50, 4, 2, '#f99874');
      box(59, 50, 3, 2, '#f99874');
      box(24, 55, 14, 14, dark);
      box(26, 56, 10, 11, '#e56736');
      box(26, 57, 8, 4, '#ffb84f');
      line(36, 56, 17, 51, '#af3931', 5);
      line(29, 56, 14, 59 + 2 * sway, '#f84b36', 4);
      line(34, 56, 52, 58, '#c14530', 5);
      line(35, 56, 53, 57, '#ff853d', 3);
      box(34, 70, 10, 4, dark);
      box(50, 70, 10, 4, dark);
      c.restore();
      star(71, 34, Math.round(3 + sway));
      star(21, 42);
      star(74, 46, 1);
    } else if (id === 'backseat-beat') {
      gradient(0, 90, '#e3536b', '#ff9057', '#ffda68', '#b04368');
      oval(58, 40, 22, 22, '#fff8a3');
      for (let i = 0; i < 30; i++) box(rand(96), 38 + rand(21), rand(24), 1, '#ffb553ab');
      mountain(56, 9, '#e6584a', 4, 0.4);
      mountain(63, 7, '#8b3e62', 1, 0.4);
      for (let x = 0; x < 96; x += 3) pine(x, 70, rand(14) + 5, '#662851');
      wires(87, 19, 51, '#552349');
      lamp(32, 25, 73, 17);
      box(0, 68, 96, 22, '#482045');
      box(0, 69, 96, 2, '#f97451');
      for (let x = 1 - ((t * 28) % 24); x < 96; x += 24) box(x, 83, 15, 1, '#ffbf6c');
      car(25, 56 + Math.round(Math.sin(t * 5)));
      for (const [x, y] of [
        [43, 36 + sway * 4],
        [62, 22 - sway * 4],
      ]) {
        oval(x, y, 3, 2, '#591f4a');
        box(x + 2, y - 10, 2, 11, '#591f4a');
        line(x + 3, y - 10, x + 7, y - 8, '#591f4a', 2);
      }
      star(71, 49);
      star(12, 46);
      star(52, 12);
    } else if (id === 'one-more-drop') {
      gradient(0, 90, '#233986', '#1986bc', '#44ccec', '#126199');
      for (let i = 0; i < 64; i++) {
        const x = rand(96),
          y = rand(90);
        line(x, y, x - 1, y + rand(13), '#c3ffff38');
      }
      for (const [x, y, r] of [
        [13, 40, 5],
        [77, 18, 7],
        [70, 65, 4],
        [23, 68, 6],
        [87, 45, 3],
        [33, 22, 3],
      ]) {
        oval(x, y, r, r, '#96faff');
        oval(x, y - 1, r - 1, r - 1, '#3481cd');
        box(x - 2, y - 2, 2, 2, 'white');
      }
      c.save();
      c.translate(0, Math.round(3 * sway));
      for (const [r, col] of [
        [22, '#142e6a'],
        [20, '#98ffff'],
        [18, '#1789ec'],
        [16, '#46d9ff'],
      ]) {
        oval(48, 49, r, r, col);
        for (let i = 0; i < r * 1.58; i++) {
          const w = Math.round(r * 0.85 - i * 0.54);
          box(48 - w, 38 + 22 - r - i, 1 + 2 * w, 1, col);
        }
      }
      oval(47, 50, 16, 13, '#5ae2ff');
      oval(39, 39, 3, 4, cream);
      box(43, 31, 2, 5, cream);
      for (const x of [39, 54]) {
        box(x, 48, 4, 6, ink);
        box(x, 48, 2, 2, 'white');
        box(x - 3, 55, 6, 2, '#e88396');
      }
      box(46, 54, 5, 2, ink);
      box(47, 56, 3, 1, ink);
      c.restore();
      star(21, 29, 3);
      star(64, 27);
      star(76, 50, 3);
      star(15, 57);
      for (let i = 0; i < 96; i++) {
        const y = 78 + Math.sin(i * 0.11 + t * 2) * 3;
        box(i, y, 1, 16, '#1557ad');
        box(i, y, 1, 2, '#82f6fe');
      }
      for (let i = 0; i < 32; i++) box(rand(96), 80 + rand(10), 1 + rand(12), 1, '#31a2e8');
    } else if (id === 'rain-lens') {
      gradient(0, 90, '#1b1849', '#513c91', '#c076ac', '#543273');
      stars(70, 42);
      oval(31, 30, 11, 11, '#fff8d9');
      oval(35, 26, 10, 10, '#493781');
      mountain(54, 9, '#523177', 3);
      mountain(65, 12, '#332858', 1);
      for (let i = 0; i < 40; i++) {
        const x = rand(96),
          y = 49 + rand(18);
        box(x, y, rand(9) + 3, 30, '#221e4b');
        for (let j = 0; j < 5; j++) if (rand(2) > 1) box(x + 1, y + j * 3 + 2, 2, 1, '#ffc573');
      }
      gradient(70, 20, '#84578f', '#252052');
      for (let i = 0; i < 110; i++) box(rand(96), 70 + rand(20), rand(11), 1, '#35205e80');
      lamp(15, 52, 73, 14);
      lamp(36, 44, 74, 16);
      lamp(72, 27, 80, 28);
      for (let i = 0; i < 19; i++) box(72 - rand(9), 71 + i, rand(12), 1, '#ffc97a9f');
      for (let i = 0; i < 80; i++) {
        const x = rand(96),
          y = rand(90);
        const dropY = (y + t * 24) % 96;
        line(x, dropY, x - 2, dropY + 5, '#c5ddff40');
      }
      const x = 49,
        y = 52;
      oval(x, y, 16, 16, '#100c39b5');
      oval(x, y, 15, 15, '#756ca29c');
      oval(x, y + 2, 13, 12, '#201b558c');
      glow(x, y + 6, 12, '#ffbd6888');
      line(37, 46, 43, 40, '#e7eaff', 2);
      line(56, 63, 60, 59, '#afcaff', 1);
      star(49, 55, Math.round(4 + sway * 2), '#fff6bb');
      star(72, 29, 4);
      star(42, 20);
    } else {
      gradient(0, 90, '#9c467e', '#ef6d8f', '#ffb680', '#ffeb9e');
      cloud(17, 35, 31, '#f68c98', '#ffbf91', '#ffdb97');
      oval(36, 45, 17, 17, '#fff0a3');
      gull(48, 22, '#903866');
      gull(38, 26, '#903866');
      mountain(58, 7, '#bd5381', 3, 0.3);
      gradient(59, 31, '#ffac7a', '#e35c83', '#703270');
      for (let i = 0; i < 200; i++) {
        const x = rand(96);
        box(x, 60 + rand(30), rand(10), 1, Math.abs(x - 35) < rand(18) ? '#ffde86' : '#fe8a8b99');
      }
      for (let i = 0; i < 68; i++) {
        const beam = 19 + i * (0.09 + 0.19 * sway);
        box(67 - i, beam - i * 0.083, 1, 2 + i * 0.175, '#fffcb53d');
      }
      for (let i = 0; i < 33; i++) {
        const w = 5 + Math.floor(i * 0.12);
        box(68 - w, 25 + i, w * 2, 1, '#54204b');
        box(70 - w, 25 + i, w * 2 - 4, 1, i % 19 < 10 ? '#f64147' : '#ffe7b0');
        box(68 + w - 5, 25 + i, 4, 1, '#94295e8c');
      }
      box(60, 23, 17, 3, ink);
      box(63, 16, 11, 7, ink);
      box(65, 17, 7, 5, '#ffed97');
      for (let i = 0; i < 7; i++) box(68 - i, 10 + i, i * 2 + 1, 1, ink);
      glow(67, 19, 15, '#ffb548ab');
      star(67, 19, 3);
      box(66, 39, 3, 5, ink);
      box(66, 51, 4, 5, ink);
      for (let i = 0; i < 18; i++) box(59 - i * 0.88, 56 + i, 60, 1, '#532259');
      for (let i = 0; i < 50; i++) box(50 + rand(46), 62 + rand(12), rand(9), 2, '#311c4e');
      for (let i = 0; i < 13; i++) box(81 - i * 2, 72 + i, 45, 1, '#311c4e');
      star(31, 69, Math.round(2 + sway));
      star(16, 56);
      star(43, 77);
    }
  }
  // The sixth ticket alternates between a moonlit drive and the trophy shelf.
  function ticket(id) {
    const { box, line, oval, gradient, glow, star, stars, mountain, pine, car, rand } = brush(
      document.querySelector('#' + id + ' canvas'),
      96,
      90,
    );
    gradient(0, 90, '#201c50', '#5058a9', '#ea88aa');
    stars(65, 60);
    if (id === 'drive') {
      glow(68, 26, 34, '#ffe3a0a0');
      oval(68, 26, 14, 14, '#ffefb7');
      oval(62, 21, 13, 13, '#595ca4');
      star(56, 24);
      star(29, 30, 3);
      star(81, 10);
      mountain(49, 6, '#64589a', 1, 0.35);
      mountain(54, 7, '#383769', 1, 0.4);
      for (let i = 0; i < 32; i++) pine(rand(96), 68, rand(22) + 8, ink);
      box(0, 68, 96, 22, '#37345e');
      box(0, 64, 96, 3, '#87739a');
      for (let i = 0; i < 6; i++) box(i * 19, 77, 9, 1, '#eba399');
      for (let i = 0; i < 12; i++) line(63, 60, 95, 54 + i, '#fff49a4d');
      car(20, 49);
    } else {
      const gold = '#ffac35',
        light = '#fff097';
      glow(48, 42, 45, '#ff8d42d1');
      for (const x of [33, 63]) {
        oval(x, 37, 14, 14, gold);
        oval(x, 36, 10, 10, '#674b83');
      }
      box(42, 48, 12, 19, gold);
      box(45, 55, 4, 10, light);
      oval(48, 37, 17, 19, '#f98336');
      box(31, 19, 35, 19, gold);
      oval(46, 36, 15, 16, gold);
      box(28, 17, 41, 5, light);
      box(34, 23, 4, 15, light);
      box(33, 63, 31, 5, light);
      box(30, 68, 37, 7, ink);
      box(38, 69, 21, 4, gold);
      star(51, 35, 7, light);
      for (const [x, y] of [
        [22, 18],
        [77, 52],
        [19, 57],
        [74, 13],
      ])
        star(x, y, 3);
    }
  }
  ticket('drive');
  ticket('records');
  document.querySelectorAll('[data-game]').forEach((b) => cover(b.querySelector('canvas'), b.dataset.game));
  // Only the selected cover moves. Stop painting while the window is open.
  const menu = document.getElementById('menu');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let previous,
    began = 0,
    nextPaint = 0;
  function animate(now) {
    if (!menu.isConnected) return;
    requestAnimationFrame(animate);
    if (menu.hidden || now < nextPaint) return;
    nextPaint = now + 112;
    const active = reduce.matches ? null : menu.querySelector('[data-game].active');
    if (previous !== active) {
      if (previous) cover(previous.querySelector('canvas'), previous.dataset.game);
      previous = active;
      began = now;
    }
    if (active) cover(active.querySelector('canvas'), active.dataset.game, (now - began) / 1000);
  }
  requestAnimationFrame(animate);
  brush(document.querySelector('#wagon'), 52, 32).car(1, 8);
  scenery();
  let resize;
  addEventListener('resize', () => {
    clearTimeout(resize);
    resize = setTimeout(scenery, 100);
  });
})();
