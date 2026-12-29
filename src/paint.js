// Coordinates use a fixed 1280 x 720 playfield on every peer.
const Art = (() => {
  const { sin, cos, PI, atan2, abs, min, max, floor, random, hypot } = Math,
    tau = PI * 2;
  const { dist, clamp } = Tide,
    canvas = document.querySelector('#water'),
    ctx = canvas.getContext('2d', { alpha: false });
  let clock = 0,
    scale = 1,
    shake = 0,
    flame = 0,
    quiet = false;
  const ink = '#071425',
    iv = '#fff8dc',
    gold = '#f3c66f',
    peach = '#ff9561',
    cyan = '#69f6ff',
    red = '#ff406b',
    players = [peach, cyan];
  const images = ['cover', ...Array.from({ length: 6 }, (_, i) => 'water' + i), 'dawn'].map((k) => {
    let im = new Image();
    im.src = asset[k];
    return im;
  });
  const alpha = (x) => (ctx.globalAlpha = clamp(x, 0, 1));
  function save(x = 0, y = 0, a = 0, s = 1, h = s) {
    ctx.save();
    ctx.translate(x, y);
    if (a) ctx.rotate(a);
    if (s !== 1 || h !== 1) ctx.scale(s, h);
  }
  function end() {
    ctx.restore();
  }
  const cache = new Map();
  function path(str, f, s, w = 1) {
    let p = cache.get(str);
    if (!p) {
      p = new Path2D(str);
      cache.set(str, p);
    }
    if (f) {
      ctx.fillStyle = f;
      ctx.fill(p);
    }
    if (s) {
      ctx.strokeStyle = s;
      ctx.lineWidth = w;
      ctx.stroke(p);
    }
  }
  function seg(x, y, u, v, c, w = 1) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  function disk(x, y, r, c, s, w = 1, h = r) {
    ctx.beginPath();
    ctx.ellipse(x, y, r, h, 0, 0, tau);
    if (c) {
      ctx.fillStyle = c;
      ctx.fill();
    }
    if (s) {
      ctx.strokeStyle = s;
      ctx.lineWidth = w;
      ctx.stroke();
    }
  }
  function arc(x, y, r, n, c, w = 2, start = -PI / 2) {
    if (n <= 0) return;
    ctx.beginPath();
    ctx.arc(x, y, r, start, start + tau * min(n, 1));
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  function grad(x, y, u, v, ...stops) {
    let g = ctx.createLinearGradient(x, y, u, v);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    return g;
  }
  function box(x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  }
  function type(s, x, y, size, c = iv, align = 'center', serif = false, tracking = 0) {
    ctx.font = serif ? '500 ' + size + 'px Georgia,serif' : '650 ' + size + 'px "Segoe UI",sans-serif';
    ctx.letterSpacing = tracking + 'px';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = c;
    ctx.fillText(s, x, y);
  }
  const glows = new Map();
  function light(x, y, r, c, p = 1) {
    if (!glows.has(c)) {
      let im = document.createElement('canvas');
      im.width = im.height = 160;
      let q = im.getContext('2d');
      let g = q.createRadialGradient(80, 80, 0, 80, 80, 80);
      for (const [k, u] of [
        [0, 'f8'],
        [0.13, 'ac'],
        [0.38, '50'],
        [0.7, '15'],
        [1, '00'],
      ])
        g.addColorStop(k, c + u);
      q.fillStyle = g;
      q.fillRect(0, 0, 160, 160);
      glows.set(c, im);
    }
    const old = ctx.globalAlpha;
    ctx.globalAlpha *= min(p, 1);
    ctx.drawImage(glows.get(c), x - r, y - r, r * 2, r * 2);
    alpha(old);
  }
  function jewel(x, y, r, c, fill = ink) {
    save(x, y, PI / 4);
    box(-r, -r, r * 2, r * 2, c);
    if (r > 2) box(1 - r, 1 - r, r * 2 - 2, r * 2 - 2, fill);
    end();
  }
  function star(x, y, r, c) {
    save(x, y, 0, r);
    path('M-1 0Q0 -.07 0 -1.5Q.04 -.07 1 0Q0 .04 0 1.5Q-.07 .04 -1 0', c);
    end();
  }
  const motes = Array.from({ length: 170 }, () => [
    random() * 1380,
    random() * 810,
    random() * tau,
    1 + random() * 2,
  ]);
  function setting(n, t) {
    const img = images[n + 1] || images[0],
      main = n === -1 || n === 6;
    if (img.complete && img.naturalWidth) ctx.drawImage(img, 0, 0, 1280, 720);
    else box(0, 0, 1280, 720, ink);
    if (!main) {
      box(0, 0, 1280, 720, '#00101d35');
      for (let i = 0; i < 18; i++) {
        const [x, y, s] = motes[i],
          q = (s * 3 + t * 0.26) % 1;
        const fade = sin(q * PI);
        disk(x, y, 6 + q * 50, null, 'rgba(118,225,255,' + fade * 0.14 + ')', 1, 5 + q * 34);
      }
    }
    let shade = [gold, '#ff8d46', '#c2fdff', gold, '#ddabff', '#ff6b45'][n] || gold;
    for (let j = 0; j < (main ? 170 : 92); j++) {
      let [x, y, s, r] = motes[j],
        f = 0.57 + 0.38 * sin(t * 1.47 + s),
        z = t * r;
      x = ((x + z * 4 + sin(t + s) * 14) % 1380) - 50;
      y = ((((y + (main ? 810 : 0) + z * (n === 2 ? 14 : -7)) % 810) + 810) % 810) - 45;
      save(x, y, s + z * 0.37);
      if (!main && j < 13) {
        alpha(0.42);
        save(0, 0, 0, r * 0.64);
        path('M-4 0Q-1 -5 5 -1Q1 3 -4 0', ['#ffb1bd', '#ff5627', iv, '#ffc054', '#da9bef', '#ff4545'][n]);
        end();
      } else {
        alpha(f * (main ? 0.9 : 0.55));
        light(0, 0, r * 6, shade, 0.48);
        disk(0, 0, r * 0.44, shade);
        if (j % 12 === 0) star(0, 0, r * 2, iv);
      }
      end();
    }
  }
  // A koi is articulated at its tail stock, pelvic fins and forked caudal fin.
  function koi(p, t, icon = false) {
    const i = p.id,
      c = players[i],
      a = i ? '#03d9ee' : '#ff6127',
      d = i ? '#036baa' : '#d22b16',
      l = i ? '#ccffff' : '#fff6cb',
      f = i ? '#3ceff8c9' : '#ffb15dda',
      rim = i ? '#93ffff' : '#ffd590',
      s = sin(t * 7 + i * 3),
      u = sin(t * 7 + i * 3 - 0.84);
    save(p.x, p.y, p.a, icon ? 0.85 : 1.18);
    if (!icon) {
      disk(-5, 4, 34, '#00091789', null, 0, 15);
      light(0, 0, p.dash ? 79 : 54, c, p.dash ? 0.92 : 0.51);
      if (!p.hp) alpha(0.4);
      else if (p.inv > 0 && !p.dash) alpha(0.72 + 0.25 * cos(t * 26));
    }
    if (p.dash) path('M17 0 Q-18 -20 -94 0 Q-21 20 17 0', grad(-94, 0, 17, 0, c + '00', c, iv));
    // Filaments and butterfly tail.
    save(-10, 0, 0.21 * s);
    save(-15, 0, 0.46 * u);
    for (let j of [-1, 1]) {
      save(0, 0, 0.13 * s, 1, j);
      path(
        'M5 1 C-5 -13 -17 -7 -31 -19 Q-25 -7 -16 -5 Q-26 -5 -33 -12 C-26 -2 -18 4 5 1',
        grad(-28, -13, -3, 3, l, f, a),
        rim,
        0.8,
      );
      path('M3 1 Q-14 0 -26 -11M0 0 Q-12 -2 -18 -7M-2 1Q-19 5 -36 -9', null, l, 0.68);
      end();
    }
    end();
    path('M7 -11 C-1 -11 -7 -5 -18 -4 L-18 4C-11 4 -3 10 7 11Z', grad(-16, -3, 0, 2, l, a, d), rim, 0.8);
    path('M-7 -6Q-3 -1 -9 6L-14 4Q-11 0 -13 -5', l);
    end();
    for (let j of [-1, 1]) {
      save(1, -7 * j, 0.19 * s * j, 1, j);
      path('M7 0 Q1 -17 -23 -16 Q-14 -12 -17 -10 Q-5 -3 7 0', grad(0, 1, -13, -13, d, f, l), l, 0.9);
      path('M4 -1Q-5 -6 -16 -13M4 -2Q-3 -10 -12 -13', null, l, 0.7);
      end();
    }
    path(
      'M-20 0Q-7 -16 8 -13 Q25 -11 26 0 Q25 11 8 13 Q-7 16 -20 0',
      grad(0, -14, 0, 15, l, a, d, a, l),
      l,
      1.2,
    );
    path('M-6 -11Q-2 -5 -5 -2 Q-12 5 -5 10 Q4 16 6 8 Q1 4 6 -1 Q11 -8 3 -13Z', l);
    path('M11 -12Q20 -9 25 -4Q28 1 24 5 Q22 9 15 10 Q18 6 14 4 Q21 0 15 -5Z', l);
    path('M-16 0Q-9 -4 5 0Q-4 6 -16 0', f, rim, 0.72);
    for (let j of [-1, 1]) {
      save(0, 0, 0, 1, j);
      for (let k = 0; k < 4; k++) {
        save(-9 + k * 4, -5 - (k % 2) * 1.5);
        path('M0 -2Q-3 0 0 2', null, '#ffefbaaf', 0.76);
        end();
      }
      path('M11 -10Q6 -8 9 -2M23 -3 Q33 -8 22 -15', null, l, 1.05);
      disk(16, -7.6, 3.2, ink, gold, 0.95);
      disk(17, -8.25, 1.07, iv);
      end();
    }
    disk(11, 0, 2, gold);
    star(11, 0, 3, iv);
    end();
    if (icon) return;
    if (p.inv > 0 && p.hp) arc(p.x, p.y, 32, 0.99, iv + '9c', 1.2);
    if (!p.hp) {
      disk(p.x, p.y, 52, '#ffffff10', c, 1.8);
      arc(p.x, p.y, 52, p.rev, iv, 6);
      type('RESCUE', p.x, p.y - 62, 14, iv, 'center', false, 2);
    }
    for (let j = 0; j < p.z[7]; j++) {
      let o = Tide.blade(p, j, t);
      save(o.x, o.y, t * 3.2 + (j * tau) / p.z[7]);
      light(0, 0, 23, '#48ffc8');
      path('M0 -13Q10 1 0 15 Q3 1 -5 -6Z', '#92ffdd', iv);
      end();
    }
  }
  function silk(g, t) {
    const [a, b] = g.players,
      l = dist(a, b),
      full = g.charge >= 100;
    save(a.x, a.y, Tide.angle(a, b));
    if (!a.hp || !b.hp) {
      ctx.setLineDash([7, 6]);
      seg(0, 0, l, 0, '#ffffff99', 1.6);
      end();
      return;
    }
    const w = (a.z[2] + b.z[2]) * 1.6;
    if (g.sync) {
      seg(0, 0, l, 0, '#7efcff39', 56);
      seg(0, 0, l, 0, '#f7f9ff5c', 21);
      for (let i of [-1, 1]) seg(0, i * 16, l, i * 16, iv, 1.6);
      for (let i = 0; i < l / 37; i++) {
        let x = (t * 371 + i * 39) % l;
        star(x, sin(x * 0.05 + t * 6) * 16, 7, iv);
      }
    }
    seg(0, 0, l, 0, '#ffb22514', 18 + w);
    seg(0, 0, l, 0, '#ffab253c', 8 + w);
    seg(0, 0, l, 0, full ? '#fff7b5' : gold, 3 + w * 0.4);
    seg(0, 0, l, 0, iv, 1.5);
    for (let i of [-1, 1]) {
      ctx.beginPath();
      for (let x = 0; x < l; x += 6) {
        let y = sin(x * 0.042 + t * 5) * i * (full ? 9 : 4);
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = (full ? iv : gold) + 'a9';
      ctx.lineWidth = 1.04;
      ctx.stroke();
    }
    for (let i = 0; i < l / 74; i++) {
      let x = (t * 129 + i * 108) % max(1, l);
      light(x, 0, 20, gold, 0.85);
      star(x, 0, full ? 6 : 3.2, iv);
    }
    end();
  }

  const guardians = Array.from({ length: 6 }, (_, i) => {
    const im = new Image();
    im.src = asset['guardian' + i];
    return im;
  });
  function guardian(e, g, t) {
    const c = g.c,
      im = guardians[c],
      tint = ['#ff539a', '#ff5338', '#5aeaff', '#ffa138', '#c971ff', '#ff274f'][c],
      shell = g.guard > 0;
    const phases = 1 + (e.hp < e.max * 0.68) + (e.hp < e.max * 0.32),
      angle = sin(t * 0.85) * 0.1;
    save(e.x, e.y);
    light(0, 0, 168, tint, 0.62);
    // A moving sigil marks the actual core, even on guardians with a wide wingspan.
    save(0, 0, t * 0.2);
    for (let i = 0; i < 18; i++) {
      ctx.rotate(tau / 18);
      const y = 85 + sin(t * 3 + 3 * i) * 4;
      seg(0, y, 0, y + (c === 3 ? 37 : 13), tint + '88', 1.5);
      arc(0, 0, y, 0.046, gold + '96', 1.2, 0);
      if (i % 3 === 0) jewel(0, y + 12, 4, gold, tint);
    }
    end();
    if (c === 5) {
      for (let i = 17; i >= 1; i--) {
        let x = sin(2.1 * t - i * 0.24) * i * 4,
          y = -i * 10,
          r = 46 - i * 2.1;
        save(x, y, 0.31 * cos(t * 2.1 - i * 0.26));
        disk(0, 0, r, grad(-r, 0, r, 0, tint, '#440d33', '#0e1831', '#501027'), gold, 0.94, r * 0.84);
        path('M-11 4L0 -17L11 4L0 -1Z', ink, gold, 1);
        jewel(0, 0, 4, red);
        end();
      }
    }
    if (c === 0 || c === 4) {
      for (let i = -3; i < 4; i++) {
        save(i * 12, 24, i * -0.22);
        let x = 0,
          y = 0;
        for (let j = 1; j < 15; j++) {
          const r = sin(t * 4 + i + j * 0.39) * 0.62,
            dx = sin(r) * 8,
            dy = cos(r) * 8;
          seg(x, y, x + dx, y + dy, c === 4 ? '#643781' : '#ef73a3b8', c === 4 ? 19 - j : 2);
          seg(x - 2, y, x + dx - 2, y + dy, tint, 1.8);
          if (c === 0 || j % 3 === 0) disk(x, y, c === 4 ? 3 : 3.7, c === 4 ? '#e898ff' : iv, gold, 0.85);
          x += dx;
          y += dy;
        }
        star(x, y, 6, iv);
        end();
      }
    }
    if (c === 2 || c === 1)
      for (let h of [-1, 1]) {
        for (let i = 0; i < 12; i++) {
          let q = (i / 12 + t * 0.65) % 1,
            dx = h * (89 + q * 47 + sin(q * 10 + t) * 10);
          light(dx, -89 * q, 13, tint, 0.62);
          star(dx, -89 * q, 4 * (1 - q), iv);
        }
      }
    const w = [174, 257, 218, 204, 216, 218][c],
      height = (w * im.naturalHeight) / im.naturalWidth;
    if (im.complete && im.naturalWidth) {
      save(0, 0, angle);
      ctx.drawImage(im, -w / 2, -height * [0.445, 0.54, 0.58, 0.49, 0.46, 0.46][c], w, height);
      end();
    }
    if (e.hit > 0) {
      light(0, 0, 75, iv, 0.21);
      let a = t * 14;
      star(cos(a) * 42, sin(a) * 40, 7, iv);
    }
    disk(0, 0, e.r, null, iv + '62', 1.1);
    if (shell) {
      disk(0, 0, 91, '#d8a44547', gold, 3.6);
      arc(0, 0, 98, g.guard / (110 + c * 31), iv, 5);
      for (let i = 0; i < 10; i++)
        jewel(90 * cos(t + (i * tau) / 10), 90 * sin(t + (i * tau) / 10), 6, iv, gold);
    } else {
      for (let i = 0; i < phases; i++) {
        const a = t * 2 + (tau * i) / phases;
        arc(0, 0, e.r, 0.084, iv, 1.65, a);
        star(cos(a) * e.r, sin(a) * e.r, 5, gold);
      }
    }
    end();
  }

  function foe(e, g, t) {
    if (e.k === 7) return guardian(e, g, t);
    const k = e.k,
      c = ['#e24d85', '#ff794c', '#ff4340', '#d855e5', '#9671fc', '#f0904c', '#ba59ef'][k],
      trim = e.elite ? gold : c;
    const h = e.r / 23,
      bob = sin(4 * t + e.id),
      blink = e.hit > 0,
      mask = blink ? '#ffdfa5' : '#242038',
      dir = e.a - PI / 2;
    save(e.x, e.y);
    light(0, 0, e.r * 2.25, c, 0.38);
    if (e.dart > 0.43) {
      save(0, 0, e.a);
      seg(0, 0, 260, 0, '#ff6d8d55', 12);
      seg(0, 0, 260, 0, red, 1);
      end();
    }
    if (e.elite) {
      save(0, 0, t * 0.28, h);
      disk(0, 0, 30, null, trim, 0.5);
      disk(0, 0, 32, null, trim + '72', 0.42);
      for (let i = 0; i < 12; i++) {
        ctx.rotate(tau / 12);
        jewel(0, 31, 1.55, trim, red);
      }
      end();
    }

    save(0, 0, dir, h, h * (1 + 0.034 * bob));
    const body = grad(0, -26, 0, 25, c, mask, ink),
      edge = grad(-17, -20, 13, 22, trim, iv, c);

    if (k === 5) {
      save(0, 0, t * 1);
      for (let i = 0; i < 8; i++) {
        ctx.rotate(tau / 8);
        path('M-6 -16L-3 -26L0 -36L5 -24L7 -13Z', body, edge, 1.25);
        disk(0, -26, 1.6, iv);
      }
      end();
    }
    if (k === 3 || k === 4) {
      for (let i = -2; i <= 2; i++) {
        save(i * 7, -7, 0.2 * sin(t * 4 + i) - i * 0.23, 1, (i % 2 === 0 ? 1.06 : 1.36) * 1);
        path('M-4 1C-7 -11 8 -16 0 -35Q10 -24 4 -14Q1 -8 4 1Z', body, trim, 0.88);
        disk(0, -35, 1.5, c);
        end();
      }
    }
    for (let j of [-1, 1]) {
      save(0, 0, 0, j, 1);
      if (k === 6 || k === 0) {
        save(9, 0, -bob * 0.24, 1, 1);
        path(
          k === 6
            ? 'M-2 13Q20 14 45 -23Q24 -17 16 -26Q2 -20 -3 -10Z'
            : 'M-4 7Q21 18 29 -14Q10 -20 4 -12L-3 -7Z',
          body,
          edge,
          1.45,
        );
        path('M1 2Q13 -6 22 -11L13 -1L15 3Q7 4 1 9', c);
        disk(11, -6, 3, ink, trim);
        end();
      }
      if (k === 1 || k === 2) {
        for (let i = 0; i < 3; i++) {
          save(10, -14 + i * 7, 0.14 * bob + 0.16 * i);
          path('M0 0L14 -7L21 1L15 -2L7 5Z', mask, edge, 1.27);
          end();
        }
        if (k === 2) {
          save(14, 6, -0.16 + 0.18 * bob);
          path('M-1 0L15 -9L24 1L19 18L15 9L10 21L7 10L9 2Z', body, trim, 1.45);
          path('M18 -3L21 0L19 6L16 2L12 6Z', c);
          end();
        }
      }
      if (k === 4) {
        save(12, -4, bob * 0.08);
        path('M-2 1 Q14 -3 19 -27Q13 -17 3 -19L3 -14L-7 -20Z', body, trim, 1.25);
        path('M1 -1L10 -11L5 -9L9 -17', null, iv, 0.85);
        end();
      }
      end();
    }
    path('M0 -24 Q17 -23 21 -6L17 9L8 18L0 23L-8 18L-17 9L-21 -6Q-17 -23 0 -24Z', body, edge, 1.5);
    path('M0 -17L14 -8L12 10L0 20L-12 10L-14 -8Z', mask, trim, 0.8);
    for (let i of [-1, 1]) {
      save(0, 0, 0, i, 1);
      path('M2 4Q8 -5 17 -4Q14 7 2 4Z', red, iv, 0.85);
      disk(8, 1, 2, iv);
      path('M4 9L7 14L10 8L8 18L4 14', iv);
      if (e.elite) path('M3 -6L11 -17L16 -11L9 -11L8 -7L16 -6L11 -4', trim);
      end();
    }
    jewel(0, -10, 3.7, iv, c);
    disk(0, -10, 1, iv);
    if (k === 3) path('M-20 -5Q-13 -25 0 -26Q13 -25 20 -5L14 -9L6 -6L0 -13L-6 -6L-14 -9Z', body, edge, 1.25);
    end();
    if (e.elite) {
      save(0, -e.r * 1.43, 0, 1);
      path('M-14 -9L-7 -4L0 -14L7 -4L14 -9L10 2L-10 2Z', gold, iv);
      jewel(0, -5, 3.5, iv, red);
      end();
    }
    if (e.hp < e.max && e.hp > 0) {
      let w = e.r * 1.9;
      box(-w / 2, e.r + 9, w, 3, ink);
      box(-w / 2, e.r + 9, (w * e.hp) / e.max, 3, trim);
    }
    end();
  }
  function bullet(s) {
    save(s.x, s.y, atan2(s.vy, s.vx));
    if (s.who >= 0) {
      let c = players[s.who];
      light(0, 0, 17, c, 0.68);
      path('M6 0Q4 -6 -7 -3L-28 0L-7 3Q4 6 6 0', grad(-28, 0, 4, 0, c + '00', c, iv));
      disk(1, 0, 3.2, iv);
    } else if (s.k === 1) {
      light(0, 0, 21, red, 0.93);
      path('M12 0L-6 -7L-12 0L-6 7Z', red, gold, 2);
      path('M12 0L-2 -3L-5 0L-2 3Z', iv);
    } else {
      light(0, 0, 18, '#ff1745', 0.72);
      disk(0, 0, 6.7, '#ff2158', '#ffccd6', 1.3);
      disk(1, -1, 2.45, iv);
    }
    end();
  }
  function warning(o) {
    let k = clamp(1 - o.t / o.life, 0, 1),
      strike = o.t <= 0,
      w = o.w;
    save(o.x, o.y, o.a);
    if (o.k) {
      disk(0, 0, w, strike ? '#ff4869db' : '#ff356830', red, 2);
      disk(0, 0, w * k, strike ? iv : '#ff4c672c', iv, 1);
      if (!strike) type('!', 0, 0, 23, iv);
    } else {
      box(-1500, -w, 3000, w * 2, strike ? red : '#ff316a40');
      for (let i of [-1, 1]) {
        seg(-1500, w * i, 1500, w * i, red, 2);
        seg(-1500, w * i * (1 - k), 1500, w * i * (1 - k), iv, 1.1);
      }
      if (strike) box(-1500, -w * 0.66, 3000, w * 1.32, iv);
    }
    end();
  }
  function objective(o, t) {
    const k = o.k,
      b = sin(t * 3 + o.id);
    save(o.x, o.y);
    if (k === 'flame') {
      const c = players[o.n === 2 ? 1 - o.v : o.v];
      if (!o.n) {
        disk(0, 0, 43 + b * 2, ink + '77', c, 2.3);
        arc(0, 0, 48, 0.28, iv, 2, t * 2);
      }
      save(0, b * 4, 0.12 * b, o.n ? 0.73 : 1.25);
      light(0, 0, 58, c);
      path('M0 15Q-21 9 -9 -9L-6 -3Q2 -14 0 -24Q15 -11 14 1Q12 13 0 15', c, iv, 1.5);
      star(2, 2, 8, iv);
      end();
    } else if (k === 'shrine') {
      const c = players[o.v];
      disk(0, 0, 64, c + '21', c, 2.5);
      arc(0, 0, 58, 0.4, iv, 1.5, -t);
      light(0, 0, 58, c, 0.66);
      path(
        'M-36 -29Q0 -22 36 -29L31 -21L-31 -21ZM-18 -20L-25 26L-15 26L-12 -20ZM18 -20L25 26L15 26L12 -20ZM-27 -14H27V-10H-27Z',
        c,
        iv,
        1.5,
      );
      jewel(0, 8, 6, gold, iv);
    } else if (k === 'heart' || k === 'lure') {
      const c = k === 'heart' ? '#6bffc2' : players[o.v];
      light(0, 0, 39, c);
      disk(0, 0, 14, ink, c, 1.9);
      seg(-7, 0, 7, 0, c, 4);
      seg(0, -7, 0, 7, c, 4);
    } else if (k === 'gate' || k === 'boat') {
      const r = k === 'boat' ? 155 : 78,
        c = o.glow ? '#8bffcb' : gold;
      disk(0, 0, r, c + '16', c, 2);
      arc(0, 0, r - 5, o.n, iv, 5);
      save(0, 0, t * 0.31);
      for (let j = 0; j < 8; j++) {
        ctx.rotate(PI / 4);
        jewel(r, 0, 4, c);
      }
      end();
      light(0, 0, 59, gold, 0.68);
      if (k === 'boat') {
        save(0, b * 3, 0.07 * b);
        path('M-39 -5L-20 16L22 14L38 -4L8 0L0 -28L-12 0Z', iv, gold, 1.6);
        path('M-39 -5L4 4L22 14L-18 12ZM0 -28L-1 2L8 0Z', '#de7335');
        end();
      } else {
        jewel(0, 0, 20, gold, '#10203498');
        jewel(0, 0, 9, iv, gold);
      }
    } else if (k === 'star') {
      light(0, 0, 45, gold, 0.95);
      disk(0, 0, 16 + b * 2, '#e494264f', gold, 1.35);
      star(0, 0, 13, gold);
      star(0, 0, 8.5, iv);
    } else {
      const c = k === 'lamp' ? gold : '#ff7156';
      light(0, 0, 56, c, 0.77);
      disk(0, 0, 33 + b, null, c, 1.6);
      arc(0, 0, 36, o.n, iv, 5);
      if (k === 'lamp') {
        save(0, b * 2, 0.12 * b);
        box(-13, -18, 26, 36, '#af3f12');
        box(-10, -12, 20, 24, grad(0, 12, 0, -12, '#ff8231', iv, gold));
        for (let i of [-1, 1]) {
          box(-15, i * 15 - 2, 30, 4, ink);
          box(-15, i * 15 - 1, 30, 1, gold);
        }
        star(0, 0, 6, iv);
        end();
      } else {
        jewel(0, 0, 19, gold, '#bd2137');
        path('M-9 -8L9 8M-9 8L9 -8', null, iv, 3);
      }
    }
    end();
  }

  const parts = [],
    trails = [[], []];
  function effects(events) {
    for (const [k, x, y, id] of events) {
      if (k === 'fire' || k === 'change' || k === 'ready' || k === 'cleared') continue;
      let burst = k === 'wave' || k === 'burst',
        big = burst || ['point', 'down', 'ouch', 'blast', 'heal', 'armor'].includes(k),
        c =
          {
            pop: '#ff7192',
            burst: '#ffad58',
            dash: players[id],
            spark: players[id],
            blast: players[id],
            heal: '#70ffd3',
            ouch: '#ff2554',
            down: red,
            catch: '#ffc566',
          }[k] || gold;
      if (k === 'ouch') {
        flame = 0.38;
        shake = 5;
      }
      if (burst) shake = 8;
      if (k === 'pop' || big || k === 'dash')
        parts.push({
          x,
          y,
          ring: true,
          c,
          t: 0,
          l: burst ? 0.97 : 0.47,
          r: k === 'wave' ? 1200 : burst ? 328 : k === 'blast' ? 140 : 58,
        });
      for (
        let i = 0;
        i < (burst ? 55 : big ? 21 : k === 'pop' || k === 'dash' ? 11 : 3) && parts.length < 620;
        i++
      ) {
        let a = random() * tau,
          v = 48 + random() * (burst ? 411 : big ? 223 : 105);
        parts.push({
          x,
          y,
          vx: cos(a) * v,
          vy: sin(a) * v,
          c,
          t: 0,
          l: (0.24 + random() * 0.39) * (burst ? 1.9 : 1),
          r: 1.8 + random() * (big ? 6 : 3),
        });
      }
    }
  }
  function particles(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      let o = parts[i];
      o.t += dt;
      const q = o.t / o.l;
      if (q >= 1) {
        parts.splice(i, 1);
        continue;
      }
      alpha(1 - q);
      if (o.ring) {
        let r = 1 + o.r * (1 - (1 - q) ** 2);
        disk(o.x, o.y, r, o.c + '21', o.c, o.r > 150 ? 6 : 2);
        disk(o.x, o.y, r * 0.89, null, iv, 1);
      } else {
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.vx *= 1 - 1.7 * dt;
        o.vy *= 1 - 1.7 * dt;
        light(o.x, o.y, o.r * 2.5, o.c, 0.54);
        star(o.x, o.y, o.r * (1 - q * 0.78), o.c);
      }
    }
    alpha(1);
  }
  function wakes(p, dt) {
    let l = trails[p.id],
      c = players[p.id];
    if (dt && p.hp) l.push({ x: p.x, y: p.y, a: p.a, t: 0, d: p.dash > 0 });
    while (l.length > 55 || (l.length && l[0].t > 0.62)) l.shift();
    for (let j = 0; j < l.length; j++) {
      let o = l[j];
      o.t += dt;
      let q = o.t / 0.62;
      if (q > 1) continue;
      if (j % 3 === 0) {
        alpha((1 - q) * (o.d ? 0.72 : 0.34));
        save(o.x, o.y, o.a);
        for (let h of [-1, 1]) {
          let y = h * (16 + q * 24);
          seg(-8, y, -20, y + h * 4, iv, 1.4);
          disk(-6, y + 3, 1.6, c);
        }
        end();
      }
      if (j) {
        let a = l[j - 1];
        alpha((1 - q) * (o.d ? 0.84 : 0.25));
        seg(a.x, a.y, o.x, o.y, c, (1 - q) * 17 + 2);
        seg(a.x, a.y, o.x, o.y, iv, (1 - q) * 4 + 0.6);
      }
    }
    alpha(1);
  }
  function plaque(x, y, w, h) {
    save(x, y);
    ctx.beginPath();
    for (let [a, b] of [
      [-w / 2 - 12, 0],
      [-w / 2, -h / 2],
      [w / 2, -h / 2],
      [w / 2 + 12, 0],
      [w / 2, h / 2],
      [-w / 2, h / 2],
    ])
      ctx.lineTo(a, b);
    ctx.closePath();
    ctx.fillStyle = '#061728eb';
    ctx.fill();
    ctx.strokeStyle = '#d8b46e99';
    ctx.lineWidth = 1.15;
    ctx.stroke();
    end();
  }
  function hud(g) {
    const [a, b] = g.players,
      boss = g.enemies.find((e) => e.k === 7),
      j = g.job,
      t = g.t;
    box(0, 0, 1280, 104, grad(0, 0, 0, 104, '#020f20da', '#03162800'));
    box(0, 638, 1280, 82, grad(0, 638, 0, 715, '#020f2000', '#020e20e8'));
    for (const p of g.players) {
      let i = p.id,
        w = i ? -1 : 1,
        x = i ? 1222 : 58,
        c = players[i],
        align = i ? 'right' : 'left';
      disk(x, 43, 27, ink, c, 1.5);
      koi({ ...p, x: x + 5 * w, y: 43, a: i ? PI : 0 }, t, true);
      type(i ? 'MIST' : 'EMBER', x + 42 * w, 22, 14, c, align, false, 2.4);
      const step = min(19, 217 / p.max);
      for (let m = 0; m < p.max; m++) {
        let pos = x + (49 + m * step) * w;
        jewel(pos, 44, min(6, step * 0.31), p.hp > m ? iv : c, p.hp > m ? c : ink);
      }
      const r = clamp(1 - p.cd / (1.62 - 0.17 * p.z[3]), 0, 1);
      box(x + 41 * w, 60, 110 * w, 3, '#ffffff4f');
      box(x + 41 * w, 60, 110 * r * w, 3, c);
      type(!p.hp ? 'FALLEN' : r >= 1 ? 'DASH' : '', x + 161 * w, 61, 10, iv, align, false, 1.2);
    }
    if (j === 'X') {
      type(g.title.toUpperCase(), 640, 23, 21, iv, 'center', true, 2);
      box(430, 44, 420, 9, ink);
      box(
        432,
        46,
        416 * max(0, (boss?.hp || 0) / (boss?.max || 1)),
        5,
        grad(430, 0, 850, 0, red, peach, gold),
      );
      for (let h of [0, 0.32, 0.68, 1]) jewel(430 + h * 420, 48, 4, iv, gold);
    } else {
      type(
        g.title.toUpperCase() + '   /   ' + (g.beat + 1) + ' OF ' + g.order.length,
        640,
        18,
        12,
        gold,
        'center',
        false,
        2.7,
      );
      let n = j === 'R' ? Math.ceil(g.total - g.n) + 's' : floor(g.n) + ' / ' + g.total;
      type(Tide.jobs[j][0] + '    ' + n, 640, 45, 24, iv, 'center', true);
      box(502, 65, 276, 2, '#fff3cb4a');
      box(502, 65, 276 * min(1, g.n / g.total), 2, gold);
    }
    const r = g.charge / 100,
      full = r >= 1;
    if (full) light(640, 702, 164, gold, 0.35);
    type(
      full ? 'SWIM TOGETHER   ·   RELEASE THE TIDE' : 'TWIN TIDE     ' + floor(g.charge) + '%',
      640,
      674,
      14,
      full ? iv : gold,
      'center',
      false,
      2.2,
    );
    box(485, 692, 310, 4, '#b89d7366');
    box(485, 692, 310 * r, 4, gold);
    jewel(480, 694, 4, gold, iv);
    jewel(800, 694, 4, gold, iv);
    star(485 + 310 * r, 694, 7, iv);
    type(String(g.run.score).padStart(7, '0'), 35, 684, 25, iv, 'left', true, 2);
    if (g.chain >= 3) type(g.chain + '  CHAIN', 172, 684, 13, gold, 'left', false, 1.5);
    type(
      'MOON  ' + (g.c + 1) + '   /   ' + (g.s === 3 ? 'GUARDIAN' : 'CROSSING  ' + (g.s + 1)),
      1198,
      686,
      12,
      gold,
      'right',
      false,
      1.4,
    );
    let msg;
    if (g.wait > 0) msg = j === 'X' ? 'Moon shard restored' : 'Current cleared';
    else if (!a.hp || !b.hp) msg = 'Swim beside your partner to revive them';
    else if (g.guard > 0) msg = 'Shield up   ·   Cut the guardian with your thread';
    else if (j === 'P') {
      const f = g.items.find((o) => o.k === 'flame');
      if (f)
        msg = [
          (f.v ? 'Mist' : 'Ember') + '   ·   Pick up the flame',
          'Swim together to pass the flame',
          (f.v ? 'Ember' : 'Mist') + '   ·   Bring the flame to the gate',
        ][f.n];
    } else if (g.sync > 0) msg = 'Linked dash   ·   Reflecting thorns';
    else if (!g.run.index && g.beat === 0 && g.frame > 11 && g.frame < 16)
      msg = 'Dash at the same time to reflect thorns and supercharge the thread';
    else if (g.frame < 5.8 || (j !== 'R' && j !== 'H' && j !== 'X' && g.frame % 21 < 3.2))
      msg = Tide.jobs[j][1];
    if (msg) {
      const y = g.wait ? 340 : g.players.some((p) => p.y < 160 && p.x > 335 && p.x < 945) ? 610 : 103;
      plaque(640, y, g.wait ? 355 : msg.length * 8.35 + 49, g.wait ? 67 : 36);
      type(msg, 640, y, g.wait ? 29 : 16, g.wait ? gold : iv, 'center', !!g.wait);
    }
  }
  function draw(g, dt, n = -1, reduce = false) {
    clock += dt;
    quiet = reduce;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.lineJoin = ctx.lineCap = 'round';
    save();
    if (shake > 0.25 && !quiet) ctx.translate((random() - 0.5) * shake, (random() - 0.5) * shake);
    shake *= Math.pow(0.002, dt);
    flame = max(0, flame - dt);
    setting(g ? g.c : n, clock);
    if (g) {
      for (let h of g.haz) warning(h);
      for (let p of g.players) wakes(p, dt);
      for (let o of g.items) objective(o, g.t);
      silk(g, g.t);
      for (let e of g.enemies) foe(e, g, g.t);
      for (let s of g.shots) bullet(s);
      particles(dt);
      for (let p of g.players) koi(p, g.t);
      if (flame && !quiet) {
        alpha(flame);
        box(0, 0, 1280, 720, '#ff143758');
        alpha(1);
      }
      hud(g);
    }
    end();
  }
  function resize() {
    const bounds = canvas.getBoundingClientRect();
    scale = min(1.65, max(0.75, (devicePixelRatio * bounds.width) / 1280));
    canvas.width = Math.round(1280 * scale);
    canvas.height = Math.round(720 * scale);
  }
  function reset() {
    parts.length = trails[0].length = trails[1].length = 0;
    shake = flame = 0;
  }
  addEventListener('resize', resize);
  resize();
  return { draw, effects, reset, images, resize };
})();
