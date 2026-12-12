'use strict';
class HopArtist {
  constructor(ctx, reduced) {
    this.ctx = ctx;
    this.reduced = reduced;
    this.time = 0;
    this.landTime = -10;
  }
  path(points, color, close = true) {
    const c = this.ctx;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    if (close) c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  round(x, y, w, h, r, color) {
    const c = this.ctx;
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  platform(p, x, y, scale, active = false, faded = false) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    if (faded) c.globalAlpha = 0.45;
    const w = p.width;
    // Tall portrait windows can reveal the bottoms of posts and houses.
    const depth = Math.max(365, c.canvas.height / c.getTransform().d - y / scale + 8);
    if (p.type === 'blossom' || p.type === 'pine') {
      const snow = p.type === 'pine';
      this.round(-8, 32, 16, depth, 4, '#70503e');
      if (snow) {
        for (let i = 2; i >= 0; i--) {
          const y = i * 35,
            r = 35 + i * 11;
          this.path(
            [
              [-18, y],
              [18, y],
              [r, y + 56],
              [-r, y + 56],
            ],
            i % 2 ? '#357c71' : '#23586a',
          );
          this.path(
            [
              [-18, y],
              [18, y],
              [r * 0.78, y + 26],
              [0, y + 19],
              [-r * 0.78, y + 29],
            ],
            '#e9f7fb',
          );
        }
      } else {
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4;
          c.fillStyle = i < 5 ? '#c26271' : '#ee8b95';
          c.beginPath();
          c.arc(Math.sin(a) * 34, 42 + Math.cos(a) * 19, 22, 0, Math.PI * 2);
          c.fill();
        }
        this.round(-42, 1, 84, 22, 11, '#ffbdba');
        for (let i = 0; i < 26; i++)
          this.round(Math.sin(i * 11) * 44, 7 + ((i * 37) % 52), 5, 4, 2, '#ffdbbf');
      }
    } else if (p.type === 'buoy') {
      this.round(-5, 50, 10, depth, 4, '#295363');
      this.round(-23, 0, 46, 75, 14, '#bf4e36');
      this.round(-23, 15, 46, 20, 2, '#fff0c6');
      this.round(-w / 2, 44, w, 25, 11, '#ec7044');
      this.round(-31, 61, 62, 8, 4, '#963d36');
      this.round(-19, 0, 38, 9, 4, '#ffe098');
    } else if (p.type === 'tram') {
      this.round(-63, 85, 126, 24, 12, '#344753');
      this.round(-70, 3, 140, 88, 9, '#19736b');
      this.round(-72, 0, 144, 11, 5, '#364a45');
      this.round(-70, 55, 140, 8, 1, '#ffca67');
      for (let i = 0; i < 5; i++) this.round(-62 + 26 * i, 19, 19, 28, 3, '#ffdf99');
      this.round(-84, 104, 168, 9, 2, '#63493e');
      this.round(-49, 113, 10, depth, 1, '#63493e');
      this.round(39, 113, 10, depth, 1, '#63493e');
    } else if (p.type === 'roof') {
      this.round(-w * 0.44, 39, w * 0.88, depth, 1, '#b46d50');
      c.fillStyle = '#a45c46';
      c.fillRect(w * 0.18, 39, w * 0.26, depth);
      this.path(
        [
          [-w * 0.56, 47],
          [-w * 0.28, 0],
          [w * 0.28, 0],
          [w * 0.56, 47],
        ],
        '#5c6b58',
      );
      this.path(
        [
          [-w * 0.28, 0],
          [w * 0.28, 0],
          [w * 0.49, 35],
          [-w * 0.49, 35],
        ],
        '#6b7860',
      );
      c.strokeStyle = '#879079';
      c.lineWidth = 1.5;
      for (let i = -3; i <= 3; i++) {
        c.beginPath();
        c.moveTo(i * 13, 4);
        c.lineTo(i * 23, 34);
        c.stroke();
      }
      this.round(-w * 0.53, 35, w * 1.06, 8, 2, '#455b4f');
      this.round(-w * 0.3, 76, 32, 38, 2, '#f0c88b');
      this.round(w * 0.08, 76, 32, 38, 2, '#e5b777');
      c.fillStyle = '#985944';
      c.fillRect(-w * 0.3 + 14, 76, 4, 38);
      c.fillRect(-w * 0.3, 94, 32, 3);
      c.fillRect(w * 0.08 + 14, 76, 4, 38);
      c.fillRect(w * 0.08, 94, 32, 3);
      c.fillStyle = '#874d3e';
      c.fillRect(-15, 145, 30, depth);
    } else if (p.type === 'sign') {
      this.round(-5, 13, 10, depth, 2, '#5a6955');
      c.fillStyle = '#849177';
      c.fillRect(-4, 58, 3, depth);
      this.round(-w / 2, 0, w, 59, 5, '#d6a85f');
      this.round(-w / 2 + 5, 5, w - 10, 49, 3, '#a96d42');
      this.round(-w / 2 + 7, 7, w - 14, 45, 2, '#dfb872');
      c.textAlign = 'center';
      c.fillStyle = '#735b3e';
      c.font = '600 10px sans-serif';
      c.fillText('THE LONG WAY', 0, 25);
      c.font = '600 14px Georgia';
      c.fillText('home', 0, 43);
      c.fillStyle = '#8a784e';
      c.beginPath();
      c.arc(-w / 2 + 10, 30, 2, 0, Math.PI * 2);
      c.arc(w / 2 - 10, 30, 2, 0, Math.PI * 2);
      c.fill();
    } else if (p.type === 'tank') {
      c.strokeStyle = '#65715e';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(-32, 55);
      c.lineTo(-32 - (depth - 55) * 0.09, depth);
      c.moveTo(32, 55);
      c.lineTo(32 + (depth - 55) * 0.09, depth);
      c.stroke();
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-37, 100);
      c.lineTo(46, 216);
      c.moveTo(37, 100);
      c.lineTo(-46, 216);
      c.moveTo(-47, 216);
      c.lineTo(47, 216);
      c.stroke();
      this.round(-w / 2 + 8, 5, w - 16, 68, 12, '#8a9b7c');
      c.fillStyle = '#77896c';
      c.fillRect(10, 10, 36, 55);
      c.strokeStyle = '#657a63';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-46, 22);
      c.lineTo(46, 22);
      c.moveTo(-46, 58);
      c.lineTo(46, 58);
      c.stroke();
      this.path(
        [
          [-w / 2, 9],
          [-w * 0.27, -2],
          [w * 0.27, -2],
          [w / 2, 9],
        ],
        '#486658',
      );
      c.fillStyle = '#c9ceb0';
      c.beginPath();
      c.arc(0, 39, 9, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#73886e';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, 34);
      c.lineTo(-4, 42);
      c.lineTo(4, 42);
      c.closePath();
      c.stroke();
    } else {
      const rail = '#69705a';
      this.round(-w / 2, 6, w, depth, 4, '#7b7353');
      this.round(-w / 2, 1, w, 15, 4, '#a6976c');
      c.fillStyle = '#615f48';
      c.fillRect(w * 0.2, 16, w * 0.3, depth);
      for (const y of [62, 124, 186]) {
        this.round(-115, y, 230, 13, 2, rail);
        c.fillStyle = '#95916b';
        c.fillRect(-115, y, 230, 2);
      }
      c.strokeStyle = '#5a614b';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-w * 0.2, 30);
      c.lineTo(-w * 0.15, 260);
      c.moveTo(w * 0.06, 44);
      c.lineTo(0, 170);
      c.stroke();
      c.fillStyle = '#b5a87d';
      for (const y of [69, 131, 193]) {
        c.beginPath();
        c.arc(0, y, 3, 0, Math.PI * 2);
        c.fill();
      }
    }
    if (active) {
      c.strokeStyle = '#f5e5b6';
      c.lineWidth = 3;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-Math.min(w * 0.27, 38), 0);
      c.lineTo(Math.min(w * 0.27, 38), 0);
      c.stroke();
    }
    c.restore();
  }
  character(x, y, scale, angle = 0, airborne = false) {
    const c = this.ctx;
    const t = this.time;
    const bounce = !this.reduced && !airborne ? Math.sin(t * 3) * 1.1 : 0;
    const landed = !this.reduced ? Math.max(0, 1 - (t - this.landTime) / 0.22) : 0;
    c.save();
    c.translate(x, y + bounce);
    c.rotate(angle);
    c.scale(scale * (1 + landed * 0.2), scale * (1 - landed * 0.17));
    c.fillStyle = '#284d3a26';
    c.beginPath();
    c.ellipse(0, 1, 23, 4, 0, 0, Math.PI * 2);
    c.fill();
    // A soft little travelling companion, with a scarf and an orange satchel.
    c.save();
    c.rotate(-0.1 + (airborne ? -0.2 : Math.sin(t * 2) * 0.025));
    c.fillStyle = '#71927b';
    c.beginPath();
    c.ellipse(-9, -47, 6, 20, -0.27, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#92ae91';
    c.beginPath();
    c.ellipse(7, -49, 6, 21, 0.15, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#c2c8a1';
    c.beginPath();
    c.ellipse(-9, -49, 2.5, 12, -0.27, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(7, -51, 2.5, 12, 0.15, 0, Math.PI * 2);
    c.fill();
    c.restore();
    this.round(-27, -30, 15, 24, 6, '#b16643');
    this.round(-26, -29, 11, 6, 3, '#d38a54');
    c.fillStyle = '#7c9b80';
    c.beginPath();
    c.ellipse(0, -23, 21, 26, -0.07, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#a8ba96';
    c.beginPath();
    c.ellipse(5, -18, 14, 17, 0.1, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#c4cc9f';
    c.beginPath();
    c.ellipse(3, -33, 12, 10, 0, 0, Math.PI * 2);
    c.fill();
    const blink = !this.reduced && Math.sin(t * 0.9) > 0.995;
    c.fillStyle = '#253f34';
    for (const px of [-2, 11]) {
      c.beginPath();
      c.ellipse(px, -33, 2.3, blink ? 0.8 : 3.4, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#bf9872';
    c.beginPath();
    c.ellipse(15, -27, 3, 1.8, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#3e5940';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(6, -27, 2.2, 0, Math.PI);
    c.stroke();
    this.path(
      [
        [-17, -23],
        [-31, -21 + Math.sin(t * 7) * 2],
        [-26, -15],
        [-35, -13],
        [-16, -16],
      ],
      '#f0cc87',
    );
    c.strokeStyle = '#f3d798';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-17, -23);
    c.quadraticCurveTo(-3, -17, 17, -23);
    c.stroke();
    this.round(-14, -5, 12, 6, 3, '#4d7058');
    this.round(6, -4, 14, 5, 3, '#4d7058');
    c.restore();
  }
}
