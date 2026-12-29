// Twinwake. Fixed-step simulation, shared by the host and headless campaign tests.
const Tide = (() => {
  const { abs, sin, cos, hypot, atan2, min, max, floor, PI } = Math,
    TAU = PI * 2,
    dt = 1 / 60;
  const clamp = (x, a, b) => min(b, max(a, x)),
    dist = (a, b) => hypot(a.x - b.x, a.y - b.y),
    angle = (a, b) => atan2(b.y - a.y, b.x - a.x),
    mid = { x: 640, y: 360 };
  function thread(a, b, o) {
    const x = b.x - a.x,
      y = b.y - a.y,
      k = clamp(((o.x - a.x) * x + (o.y - a.y) * y) / (x * x + y * y || 1), 0, 1);
    return hypot(a.x + x * k - o.x, a.y + y * k - o.y);
  }
  const books = [
    [
      'Lotus Mere',
      'The Pearl Widow',
      'One night the moon fell in pieces. In the dark, two brothers woke with scales and a single golden thread.',
      'First Light',
      'Silken Path',
      'Dancing Reeds',
      'HLSR LSCH BSGE',
    ],
    [
      'Festival of Embers',
      'Admiral Claw',
      'The lanterns still carried wishes downriver. One read “Let my brother see this too.”',
      'Scarlet Wishes',
      'Bridge of Sparks',
      'The Last Firework',
      'LHBW GCRP BWEH',
    ],
    [
      'Sea of Glass',
      'The Frostwing',
      'Beneath the ice they saw a thousand moons. Only one reflection moved when they swam.',
      'Split Ice',
      'Pines in Snow',
      'Northern Lights',
      'SGRL CEHW PLGB',
    ],
    [
      'The Sunken Court',
      'The Crown of Noon',
      'A king had weighed the moon against his gold. His scales sank first. His palace followed.',
      'Coins for the Ferryman',
      'Treasury of Tides',
      'A King’s Ransom',
      'CBLG WHES RBPW',
    ],
    [
      'Violet Hollow',
      'Lady Wisteria',
      'A voice offered each brother wings, if only he would let go of the thread. Neither answered.',
      'The Listening Dark',
      'Spirits Adrift',
      'Silence in Bloom',
      'WGRS EBLH CPEW',
    ],
    [
      'The Inkfall',
      'The Night Eater',
      'Five shards shone through their scales. Inside the mouth of night, they heard the sixth calling them home.',
      'Black Rain',
      'The Shattered Sky',
      'Edge of Dawn',
      'RLEB GWSH BPGRE',
    ],
  ];
  // Each crossing has its own sequence of objectives. The fourth crossing is a guardian.
  const jobs = {
    H: ['Clear the shoal', 'Sweep your thread through the swarm. Your koi fire on their own.'],
    L: ['Light the lanterns', 'Keep your thread across a lantern until the flame catches.'],
    S: ['Gather starlight', 'Swim over the loose gold stars. Split up to cover more water.'],
    R: ['Ride the storm', 'Dodge the warning lines. Your thread catches pink pearls.'],
    G: ['Open the twin gates', 'One koi in each ring. Hold both at once until the gates open.'],
    P: ['Pass the flame', 'Pick up the flame, swim together to pass it, then deliver it.'],
    C: ['Crack the seals', 'Dash through the red seals or cut them with your thread.'],
    B: ['Rout the captains', 'Hunt the large masked spirits with golden crowns.'],
    W: ['Guide the moon boat', 'Swim beside the paper boat. Both of you together make it sail faster.'],
    E: ['Turn the tide', 'Catch pink pearls on the thread. Gold-tipped thorns pierce it.'],
    X: ['Defeat the guardian', 'Cut its shell with your thread. Dash through the gold-tipped thorns.'],
  };
  const charms = [
    ['Firefly', 'Faster volleys', 'Each rank adds 18% firing speed.', 5],
    ['Twin tails', 'Split shot', 'An extra dart joins every volley.', 3],
    ['Silkworm', 'Wider thread', 'Your link cuts harder in a wider band.', 4],
    ['Wind bell', 'Quick dash', 'Dash sooner and swim 5% faster.', 4],
    ['Red plum', 'More life', 'Gain one permanent heart.', 4],
    ['Eclipse', 'Piercing darts', 'Shots pierce one more foe and hit 14% harder.', 3],
    ['Thunder', 'Dash nova', 'Every dash deals damage in a ring.', 4],
    ['Jade', 'Orbiting blade', 'A jade blade circles you and cuts nearby spirits.', 3],
    ['Kintsugi', 'Stronger tide', 'Charge faster and amplify your shared wave.', 3],
    ['Moth', 'Seeking darts', 'Darts turn toward prey and strike 20% harder.', 2],
    ['Lotus', 'Life bloom', 'Regrow a heart after every 28, then 20, then 14 kills.', 3],
    ['Mirage', 'Dash decoy', 'Leave a lure that draws enemies, then bursts.', 2],
  ];
  const blank = () => Array(charms.length).fill(0);
  function voyage(calm = false) {
    return {
      index: 0,
      calm,
      traits: [blank(), blank()],
      kills: 0,
      revives: 0,
      waves: 0,
      score: 0,
      seconds: 0,
      retries: 0,
      best: 0,
    };
  }
  function build(data, seed = Date.now()) {
    const run = JSON.parse(JSON.stringify(data)),
      index = run.index,
      c = floor(index / 4),
      s = index % 4;
    const g = {
      seed: seed >>> 0 || 43,
      id: 0,
      c,
      s,
      run,
      book: books[c],
      order: s === 3 ? 'X' : books[c][6].split(' ')[s],
      title: s === 3 ? books[c][1] : books[c][s + 3],
      players: [],
      enemies: [],
      shots: [],
      haz: [],
      items: [],
      fx: [],
      t: 0,
      beat: -1,
      chain: 0,
      hold: 0,
      charge: 0,
      sync: 0,
      syncCD: 0,
      surge: 0,
      done: '',
      aid: min(3, run.tries || 0),
    };
    for (let i = 0; i < 2; i++) {
      const z = run.traits[i],
        hp = (run.calm ? 9 : 6) + z[4] + g.aid;
      g.players.push({
        id: i,
        x: i ? 812 : 468,
        y: 410,
        vx: 0,
        vy: 0,
        a: i ? -2.6 : -0.54,
        hp,
        max: hp,
        fire: 0,
        cd: 0,
        dash: 0,
        inv: 1,
        dead: 0,
        rev: 0,
        z,
        kills: 0,
      });
    }
    next(g);
    return g;
  }
  function rand(g) {
    let x = g.seed;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    g.seed = x >>> 0;
    return g.seed / 4294967296;
  }
  const choose = (g, list) => list[floor(rand(g) * list.length)];
  function fx(g, type, o, i = 0) {
    if (g.fx.length < 180) g.fx.push([type, Math.round(o.x), Math.round(o.y), i]);
  }
  function spot(g, margin = 125) {
    return { x: margin + rand(g) * (1280 - 2 * margin), y: margin + rand(g) * (720 - 2 * margin) };
  }
  function item(g, k, x, y, v = 0) {
    let p = { id: ++g.id, k, x, y, bx: x, by: y, a: rand(g) * TAU, v, n: 0, t: 0 };
    g.items.push(p);
    return p;
  }
  function objective(g) {
    const p = spot(g);
    if (g.job === 'P') {
      let start = 160 + rand(g) * 232;
      if (g.n % 2) start = 1280 - start;
      item(g, 'flame', start, p.y, g.n % 2);
      item(g, 'shrine', 1280 - start, 720 - p.y, 1 - (g.n % 2));
      return;
    }
    if (g.job === 'G') {
      p.x = 145 + rand(g) * 410;
      item(g, 'gate', p.x, p.y);
      item(g, 'gate', 1280 - p.x, 720 - p.y, 1);
      return;
    }
    for (let i = 0; i < 8 && g.items.some((o) => dist(o, p) < 155); i++) Object.assign(p, spot(g));
    const o = item(g, { L: 'lamp', S: 'star', C: 'seal', W: 'boat' }[g.job], p.x, p.y);
    if (g.job === 'W') {
      o.x = 190;
      o.y = 360;
    }
  }
  function next(g) {
    const m = (g.job = g.order[++g.beat]),
      level = g.c * 3 + g.s;
    g.frame = 0;
    g.n = 0;
    g.total = {
      H: 37 + 2 * level,
      L: 7 + floor(level / 5),
      S: 23 + floor(level / 2),
      R: 35 + floor(level / 3),
      G: 5 + floor(level / 6),
      C: 12 + floor(level / 3),
      B: 4 + floor(level / 7),
      W: 36,
      E: 43 + level * 2,
      P: 7 + floor(level / 6),
      X: 1,
    }[m];
    g.items = [];
    g.haz = [];
    g.shots = [];
    g.pending = [];
    g.spawn = 1;
    g.warning = 3;
    g.special = 1;
    g.wait = 0;
    g.guard = 0;
    g.streak = 0;
    if (g.beat > 0) {
      g.enemies = [];
      g.players.forEach((p) => {
        if (p.hp) {
          p.hp = min(p.max, p.hp + 1);
          p.inv = 1;
        }
      });
      fx(g, 'change', mid);
    }
    if ('LSGCWP'.includes(m))
      for (let j = 0; j < { L: 2, S: 4, G: 1, C: 3, W: 1, P: 1 }[m]; j++) objective(g);
    if (m === 'X') {
      const o = spawn(g, 7, 640, 235);
      o.max = o.hp =
        [6250, 9400, 13900, 18600, 24000, 32700][g.c] * (g.run.calm ? 0.82 : 1) * (1 - 0.09 * g.aid);
      o.r = 60;
      o.fire = 2.1;
      o.phase = 0;
      o.warn = 3.7;
      o.seq = 0;
      o.ap = 0;
    }
  }
  function spawn(g, k, x, y, elite = false) {
    const hard = 1 + 0.17 * g.c + 0.033 * g.s;
    const hp = [14, 42, 22, 32, 26, 54, 39, 0][k] * hard * (elite ? 5.6 : 1);
    const e = {
      id: ++g.id,
      k,
      x,
      y,
      t: 0,
      r: [15, 24, 17, 20, 18, 22, 22, 65][k] * (elite ? 1.42 : 1),
      hp,
      max: hp,
      a: angle({ x, y }, mid),
      fire: 1.1 + rand(g) * 1.25,
      elite,
      hit: 0,
      mark: 0,
      dart: 0,
      drift: rand(g) > 0.5 ? 1 : -1,
      skill: 2.5 + rand(g) * 1.6,
    };
    g.enemies.push(e);
    return e;
  }
  function pack(g, kind, num, elite = false) {
    const a = rand(g) * TAU;
    for (let i = 0; i < num; i++) {
      const b = a + (i - (num - 1) / 2) * 0.15,
        x = cos(b),
        y = sin(b),
        d = min(665 / abs(x), 385 / abs(y));
      spawn(g, kind, 640 + d * x, 360 + d * y, elite);
    }
  }
  function ring(g, o, n, speed, offset, k = 0) {
    for (let i = 0; i < n; i++) shot(g, o, offset + (i * TAU) / n, speed, k);
  }
  function shot(g, o, a, v, k = 0, who = -1, power = 0) {
    if (g.shots.length >= 255 || (who < 0 && g.shots.length > 175)) return;
    const s = {
      id: ++g.id,
      x: o.x,
      y: o.y,
      vx: cos(a) * v,
      vy: sin(a) * v,
      k,
      who,
      power,
      t: 0,
      left: who < 0 ? 8 : 1.65,
      pierce: who < 0 ? 0 : g.players[who].z[5],
    };
    g.shots.push(s);
    return s;
  }
  function warn(g, k, x, y, a, w, t = 1.42) {
    g.haz.push({ id: ++g.id, k, x, y, a, w, t, life: t });
  }
  function storm(g, boss = false) {
    const a = rand(g) * PI,
      p = choose(g, g.players),
      n = 2 + floor(g.c / 2) + (boss ? 1 : 0);
    if ((g.c === 0 && g.s === 0 && !boss) || rand(g) < 0.45) {
      for (let i = 0; i < n; i++) {
        let o = i ? spot(g, 80) : p;
        warn(g, 1, o.x, o.y, 0, 74 + rand(g) * 36);
      }
    } else {
      const spin = rand(g) > 0.55;
      for (let i = 0; i < n; i++) {
        const d = spin ? 0 : (i - floor(n / 2)) * 174;
        warn(g, 0, p.x - d * sin(a), p.y + d * cos(a), a + (spin ? (i * PI) / n : 0), 27, 1.65);
      }
    }
  }
  function director(g) {
    const j = g.job,
      b = g.c,
      t = g.frame;
    if (j === 'X') return;
    const crowd = g.enemies.length;
    if ((g.spawn -= dt) <= 0) {
      const pool = [0, 0, 1, 2, 3, 4, 5, 6].slice(0, min(8, 3 + b + g.s + floor(g.beat / 2)));
      let k = j === 'E' ? choose(g, [1, 3, 3]) : choose(g, pool);
      const burst = j === 'H',
        count = burst ? (k === 0 ? 6 : 4) : k === 0 ? 4 : k === 2 ? 3 : 2;
      if (crowd < (burst ? 22 : j === 'E' ? 6 : 12 + b)) pack(g, k, count);
      g.spawn =
        (burst ? 3.6 / (1 + 0.16 * b) : j === 'R' ? 4.3 : 3.3 - 0.2 * b) *
        (0.88 + rand(g) * 0.24) *
        (g.run.calm ? 1.14 : 1);
    }
    if ((g.special -= dt) <= 0) {
      if (j === 'B') {
        if (!g.enemies.some((e) => e.elite)) pack(g, choose(g, [1, 2, 3, 5, 6].slice(0, 3 + b)), 1, true);
        g.special = 6.75;
      } else if (j === 'E' || j === 'R') {
        const a = rand(g) * TAU,
          from = { x: 640 + 630 * cos(a), y: 360 + 335 * sin(a) },
          b = angle(from, mid);
        for (let i = -4; i <= 4; i++)
          shot(g, from, b + i * 0.115, 163 + g.c * 8, j === 'R' && i % 3 === 0 ? 1 : 0);
        g.special = j === 'E' ? 2.1 : 3.4;
      } else if (j === 'W') {
        const boat = g.items.find((i) => i.k === 'boat');
        if (boat) ring(g, boat, 8, 200, g.t, 2, 0, 15 + g.c * 4);
        g.special = 3;
      }
    }
    if ((g.warning -= dt) <= 0) {
      if (j === 'R' || (b > 0 && j !== 'E' && g.beat > 0) || (g.s === 2 && g.beat > 1)) storm(g);
      g.warning = j === 'R' ? 3.5 - b * 0.19 : 10 - b * 0.83;
    }
  }
  function nearest(list, o, ok = () => true) {
    let best,
      d = Infinity;
    for (const e of list)
      if (ok(e)) {
        let r = (o.x - e.x) ** 2 + (o.y - e.y) ** 2;
        if (r < d) {
          best = e;
          d = r;
        }
      }
    return best;
  }
  function charge(g, n) {
    if (g.charge >= 100) return;
    g.charge = min(100, g.charge + 0.88 * n * (1 + 0.14 * (g.players[0].z[8] + g.players[1].z[8])));
    if (g.charge === 100) fx(g, 'ready', mid);
  }
  function hurt(g, p) {
    if (!p.hp || p.inv > 0 || p.dash > 0 || g.surge > 0.6) return;
    p.hp--;
    p.inv = g.run.calm ? 2.2 : 1.27;
    g.chain = 0;
    fx(g, 'ouch', p, p.id);
    if (!p.hp) {
      p.vx = p.vy = p.dash = p.rev = 0;
      p.dead = 1;
      fx(g, 'down', p, p.id);
    }
  }
  function hit(g, e, n, i = 0, threaded = false) {
    if (e.hp <= 0) return;
    if (e.k === 7 && g.guard > 0) {
      if (!threaded) return;
      g.guard = max(0, g.guard - n);
      if (g.guard === 0) fx(g, 'burst', e);
      return;
    }
    e.hp -= n;
    e.hit = 0.082;
    if (e.hp > 0) return;
    const p = g.players[i],
      r = g.run;
    if (e.elite && g.job === 'B') g.n++;
    if (g.job === 'H' || (g.job === 'X' && e.k === 7)) g.n++;
    if (e.k === 7) {
      fx(g, 'burst', e);
      return;
    }
    fx(g, e.elite ? 'burst' : 'pop', e, e.k);
    r.kills++;
    g.chain++;
    r.best = max(g.chain, r.best);
    g.hold = 3.25;
    r.score += (e.elite ? 600 : 50) * (1 + min(5, floor(g.chain / 5)));
    charge(g, e.elite ? 12 : 1.75);
    for (const h of g.players)
      if (h.hp && h.z[10] && ++h.kills >= [0, 28, 20, 14][h.z[10]]) {
        h.hp = min(h.max, h.hp + 1);
        h.kills = 0;
        fx(g, 'heal', h);
      }
    if (e.elite || (rand(g) < 0.031 && g.players.some((q) => q.hp < q.max)))
      item(g, 'heart', clamp(e.x, 55, 1225), clamp(e.y, 85, 625));
  }
  function splash(g, p, r, n) {
    fx(g, 'blast', p, p.id);
    for (const e of g.enemies) if (dist(p, e) < r + e.r) hit(g, e, n, p.id, true);
    for (const s of g.shots) if (s.who < 0 && dist(p, s) < r) s.left = 0;
  }
  function swim(g, p, u) {
    const z = p.z;
    p.inv -= dt;
    p.cd -= dt;
    p.fire -= dt;
    p.dash = max(0, p.dash - dt);
    if (!p.hp) return;
    let x = u.x || 0,
      y = u.y || 0,
      v = hypot(x, y);
    if (v > 1) {
      x /= v;
      y /= v;
    }
    if (u.d && p.cd <= 0) {
      p.lastDash = g.t;
      const a = v > 0.1 ? atan2(y, x) : p.a;
      p.vx = cos(a) * 875;
      p.vy = sin(a) * 875;
      p.dash = 0.175;
      p.inv = max(0.36, p.inv);
      p.cd = 1.62 - z[3] * 0.17;
      fx(g, 'dash', p, p.id);
      if (z[6]) splash(g, p, 112 + z[6] * 15, 29 * z[6]);
      if (z[11]) item(g, 'lure', p.x, p.y, p.id);
    }
    if (p.dash <= 0) {
      const speed = 252 + z[3] * 13;
      p.vx += (x * speed - p.vx) * 0.22;
      p.vy += (y * speed - p.vy) * 0.22;
    }
    p.x = clamp(p.x + p.vx * dt, 32, 1248);
    p.y = clamp(p.y + p.vy * dt, 82, 648);
    if (hypot(p.vx, p.vy) > 15) {
      let a = atan2(p.vy, p.vx) - p.a;
      p.a += atan2(sin(a), cos(a)) * 0.32;
    }
    if (p.fire <= 0) {
      const e = nearest(g.enemies, p, (e) => e.hp > 0 && dist(e, p) < 640);
      if (e) {
        const a = angle(p, e),
          n = z[1] + 1;
        for (let i = 0; i < n; i++)
          shot(
            g,
            p,
            a + (i - (n - 1) / 2) * 0.175,
            680,
            2,
            p.id,
            8.4 * (1 + 0.14 * z[5] + 0.2 * z[9]) * (i ? 0.69 : 1),
          );
        p.fire = 0.38 / (1 + 0.18 * z[0]);
        fx(g, 'fire', p, p.id);
      }
    }
  }
  function bond(g) {
    const [a, b] = g.players,
      r = dist(a, b);
    g.sync = max(0, g.sync - dt);
    g.syncCD = max(0, g.syncCD - dt);
    if (!a.hp && !b.hp) {
      g.done = 'lost';
      return;
    }
    if (!a.hp || !b.hp) {
      const p = a.hp ? b : a,
        q = a.hp ? a : b;
      p.rev = clamp(p.rev + (r < 110 ? dt * 1.1 : -0.16 * dt), 0, 1);
      if (p.rev >= 1) {
        p.rev = p.dead = 0;
        p.hp = Math.ceil(p.max * 0.56);
        p.inv = q.inv = 2.2;
        g.run.revives++;
        splash(g, p, 140, 46);
        fx(g, 'heal', p);
      }
      return;
    }
    if (!g.syncCD && g.t - a.lastDash < 0.36 && g.t - b.lastDash < 0.36) {
      g.sync = 0.92;
      g.syncCD = 4.2;
      g.run.links = (g.run.links || 0) + 1;
      fx(g, 'link', a);
      fx(g, 'blast', b, 1);
    }
    if (g.charge >= 100 && r < 100) {
      g.charge = 0;
      g.surge = 1.36;
      g.run.waves++;
      g.haz = [];
      g.shots = [];
      for (const e of g.enemies) hit(g, e, (150 + 30 * g.c) * (1 + 0.23 * (a.z[8] + b.z[8])), 0, true);
      for (const p of g.players) p.hp = min(p.max, p.hp + 1);
      fx(g, 'wave', a);
    }
  }
  function blade(p, i, t) {
    let a = t * 3.2 + (i * TAU) / p.z[7];
    return { x: p.x + cos(a) * 72, y: p.y + sin(a) * 72 };
  }

  function guardian(g, e, p) {
    const c = g.c,
      ph = e.hp < e.max * 0.32 ? 2 : e.hp < e.max * 0.68 ? 1 : 0,
      t = e.t * (0.54 + ph * 0.087);
    if (e.phase !== ph) {
      e.phase = ph;
      g.guard = 110 + g.c * 31;
      g.shots = g.shots.filter((s) => s.who >= 0);
      e.warn = 2.45;
      fx(g, 'armor', e);
      e.fire = 1.65;
      item(g, 'heart', 325, 360);
      item(g, 'heart', 955, 360);
    }
    const dx = [310 * sin(t), 330 * cos(t), 410 * sin(t * 1.5), 205 * sin(t), 330 * cos(t), 385 * sin(t)][c],
      dy = [
        126 * sin(2 * t),
        148 * cos(t * 2),
        174 * cos(t * 1.5),
        115 * cos(t),
        172 * sin(t),
        170 * sin(2 * t),
      ][c];
    e.x += (640 + dx - e.x) * 0.039;
    e.y += (332 + dy - e.y) * 0.039;
    e.a += sin(angle(e, p) - e.a) * 0.036;
    if ((e.fire -= dt) <= 0) {
      let s = ++e.seq,
        a = angle(e, p),
        v = (g.run.calm ? 121 : 147) + ph * 14;
      const fan = (w, n, v, k = 0, from = e) => {
        for (let i = -n; i <= n; i++) shot(g, from, w + i * 0.19, v, k);
      };
      switch (c) {
        case 0: // pearl necklace, followed by a targeted fan
          if (s % 3 === 0) fan(a, 2 + ph, v * 1.4, ph === 2 ? 1 : 0);
          else ring(g, e, 12 + ph * 4, v * 0.95, e.t * 0.39);
          e.fire = 1.84 - 0.23 * ph;
          break;
        case 1: // two claws fire in a crossfire
          for (const i of [-1, 1]) {
            const from = { x: e.x + 87 * i, y: e.y + 38 };
            fan(angle(from, p) + 0.16 * i, 2 + ph, v * 1.2, s % 4 === 0 ? 1 : 0, from);
          }
          e.fire = 1.53 - 0.17 * ph;
          break;
        case 2: // wingbeats
          for (let i = -5; i <= 5; i++) {
            const o = { x: e.x + i * 19, y: e.y + sin(e.t + i * 0.5) * 30 };
            shot(g, o, a + i * 0.115, v * 1.25, (s + i) % 5 === 0 ? 1 : 0);
          }
          e.fire = 1.39 - ph * 0.14;
          break;
        case 3: // revolving solar wheel
          ring(g, e, 7, v, s * 0.25, s % 6 === 0 ? 1 : 0);
          e.fire = 0.68 - 0.08 * ph;
          break;
        case 4: // counter-rotating tendrils
          for (let i = 0; i < 3; i++) {
            const w = s * 0.23 + (i * TAU) / 3;
            shot(g, e, w, v, 0);
            shot(g, e, -w, v * 0.84, s % 4 === 0 ? 1 : 0);
          }
          e.fire = 0.43 - 0.043 * ph;
          break;
        case 5:
          if (s % 6 === 0) ring(g, e, 12, v * 0.86, s * 0.83, 1);
          else if (s % 3 === 0) for (let h of g.players) fan(angle(e, h), 3, v * 1.22);
          else ring(g, e, 9 + ph * 3, v * 0.8, s * 0.37);
          e.fire = 0.96 - 0.09 * ph;
          break;
      }
      if (g.run.calm) e.fire *= 1.18;
    }
    if ((e.warn -= dt) <= 0) {
      if (c === 0 || c === 4) for (let o of g.players) warn(g, 1, o.x, o.y, 0, 100 + ph * 11);
      else if (c === 1 || c === 2) {
        for (let i = -2; i <= 2; i++)
          warn(
            g,
            0,
            c === 1 ? 640 + i * 220 : 640,
            c === 1 ? 360 : p.y + i * 156,
            c === 1 ? PI / 2 : 0,
            33 + ph * 5,
          );
      } else storm(g, true);
      if (ph > 0 && g.enemies.length < 5) pack(g, [0, 1, 2, 5, 3, 4][c], ph + 1);
      e.warn = 7 - 0.94 * ph;
    }
  }
  function enemy(g, e) {
    e.t += dt;
    e.hit -= dt;
    e.mark -= dt;
    const [a, b] = g.players,
      p = nearest(g.items, e, (i) => i.k === 'lure') || nearest(g.players, e, (h) => h.hp) || a;
    if (e.k === 7) guardian(g, e, p);
    else {
      const k = e.k,
        t = e.t,
        r = dist(e, p),
        w = angle(e, p),
        chase = r > 345 || e.x < 14 || e.x > 1266 || e.y < 60 || e.y > 665;
      let v = ([106, 54, 102, 70, 141, 49, 112][k] + g.c * 6) * (g.run.calm ? 0.87 : 1),
        dir = w + sin(3 * t + e.id) * 0.23;
      if (!chase && (k === 1 || k === 3 || k === 5)) dir = w + e.drift * (r < 190 ? 2.08 : 1.15);
      if (k === 4 || k === 6) dir = w + e.drift * 0.92 * sin(t * 2.3);
      if (k === 2 || k === 6) {
        e.skill -= dt;
        if (e.skill < 0) {
          e.lock = w;
          e.skill = 3.6;
          e.dart = 0.92;
        }
        if (e.dart > 0) {
          e.dart -= dt;
          v = e.dart > 0.43 ? 0 : 550;
          dir = e.lock;
        }
      }
      if ((e.fire -= dt) < 0 && r < 650 && e.x > 0 && e.x < 1280 && e.y > 0 && e.y < 720) {
        const speed = (169 + g.c * 9) * (g.run.calm ? 0.87 : 1);
        if (k === 1 || k === 3 || e.elite)
          for (let j = -1; j <= 1; j++)
            shot(g, e, w + j * 0.3, speed, k === 3 && g.job !== 'E' && j === 0 ? 1 : 0);
        if (k === 5 || e.elite) ring(g, e, 10, speed * 0.76, t * 0.65);
        if (k === 6) shot(g, e, w, speed * 1.31, 1);
        e.fire = e.elite ? 1.87 : 2.95 + rand(g) * 0.98;
      }
      e.a = dir;
      e.x = clamp(e.x + cos(dir) * v * dt, -40, 1320);
      e.y = clamp(e.y + sin(dir) * v * dt, -40, 760);
    }
    const width = a.z[2] + b.z[2] + (g.sync ? 6 : 0),
      cut = a.hp && b.hp && thread(a, b, e) < e.r + 7 + width * 3;
    if (cut) {
      hit(g, e, dt * (65 + width * 13) * (a.dash || b.dash ? 2.8 : 1), 0, true);
      charge(g, dt * 1.9);
      if (rand(g) < 0.12) fx(g, 'cut', e);
    }
    for (let h of g.players)
      if (h.hp) {
        let d = dist(e, h);
        if (h.dash && d < e.r + 24 && e.mark <= 0) {
          hit(g, e, 56 + g.c * 10, h.id, true);
          e.mark = 0.35;
          fx(g, 'cut', e);
        }
        if (d < e.r + 9 && e.hp > 0) hurt(g, h);
        if (d < e.r + 92)
          for (let i = 0; i < h.z[7]; i++)
            if (dist(e, blade(h, i, g.t)) < e.r + 16) hit(g, e, dt * 88, h.id, true);
      }
  }
  function projectiles(g) {
    const [a, b] = g.players;
    for (let s of g.shots) {
      if (s.left <= 0) continue;
      s.t += dt;
      s.left -= dt;
      if (s.who >= 0 && g.players[s.who].z[9]) {
        let e = nearest(g.enemies, s, (q) => q.hp > 0 && !s.past?.includes(q.id));
        if (e) {
          let w = angle(s, e);
          s.vx += (cos(w) * 680 - s.vx) * 0.13;
          s.vy += (sin(w) * 680 - s.vy) * 0.13;
        }
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < -50 || s.x > 1330 || s.y < -50 || s.y > 770) {
        s.left = 0;
        continue;
      }
      if (s.who < 0) {
        if (
          (!s.k || g.sync) &&
          a.hp &&
          b.hp &&
          thread(a, b, s) < 14 + (a.z[2] + b.z[2]) * 3 + (g.sync ? 21 : 0)
        ) {
          s.left = 0;
          charge(g, 0.86);
          fx(g, 'catch', s);
          g.run.score += 10;
          if (g.job === 'E' && !s.k) g.n++;
          if (g.sync) {
            let e = nearest(g.enemies, s, (q) => q.hp > 0);
            if (e) shot(g, s, angle(s, e), 820, 2, dist(s, a) < dist(s, b) ? 0 : 1, 23 + g.c * 4);
          }
          continue;
        }
        for (let p of g.players)
          if (p.hp && dist(s, p) < 18) {
            hurt(g, p);
            s.left = 0;
            break;
          }
      } else
        for (let e of g.enemies)
          if (e.hp > 0 && dist(e, s) < e.r + 7 && !s.past?.includes(e.id)) {
            hit(g, e, s.power, s.who);
            fx(g, 'spark', s, s.who);
            if (s.pierce-- <= 0) {
              s.left = 0;
              break;
            }
            (s.past ??= []).push(e.id);
          }
    }
    g.shots = g.shots.filter((s) => s.left > 0);
    for (let h of g.haz) {
      h.t -= dt;
      if (h.t <= 0 && h.t > -0.23)
        for (let p of g.players) {
          const d = h.k ? dist(p, h) : abs((p.x - h.x) * sin(h.a) - (p.y - h.y) * cos(h.a));
          if (d < h.w + 7) hurt(g, p);
        }
    }
    g.haz = g.haz.filter((h) => h.t > -0.3);
  }
  function tasks(g) {
    const [a, b] = g.players,
      live = a.hp && b.hp,
      active = g.items.filter((o) => !['heart', 'lure'].includes(o.k));
    if (g.job === 'P' && active.length === 2) {
      const [fire, goal] = active,
        first = g.players[fire.v],
        last = g.players[goal.v];
      if (!fire.n && first.hp && dist(first, fire) < 55) {
        fire.n = 1;
        fx(g, 'point', fire);
      }
      if (fire.n === 1 && live && dist(a, b) < 107) {
        fire.n = 2;
        fx(g, 'point', last);
      }
      if (fire.n) {
        const h = fire.n === 2 ? last : first;
        fire.x = h.x;
        fire.y = h.y - 36;
      }
      if (fire.n === 2 && last.hp && dist(last, goal) < 70) {
        g.n++;
        g.run.score += 330;
        charge(g, 9);
        fx(g, 'burst', goal);
        fire.gone = goal.gone = 1;
        g.pending.push(g.frame + 1.2);
      }
    }
    if (g.job === 'R') g.n = min(g.total, g.frame);
    for (let o of g.items) {
      o.t += dt;
      const k = o.k,
        p = nearest(g.players, o, (h) => h.hp) || a,
        r = dist(o, p);
      if (k === 'shrine' || k === 'flame') continue;
      if (k === 'lure') {
        if (o.t > 1.75) {
          splash(g, { ...o, id: o.v }, 140, 55 * g.players[o.v].z[11]);
          o.gone = 1;
        }
        continue;
      }
      if (k === 'heart') {
        if (o.t > 15) o.gone = 1;
        if (r < 41 && p.hp < p.max && p.hp) {
          o.gone = 1;
          p.hp++;
          fx(g, 'heal', p);
        }
        continue;
      }
      if (k === 'lamp' || k === 'star') {
        o.x = o.bx + 35 * sin(o.t * 0.71 + o.a);
        o.y = o.by + 29 * cos(o.t * 0.94 + o.a);
      }
      if (k === 'lamp') o.n = clamp(o.n + (live && thread(a, b, o) < 53 ? 0.59 : -0.032) * dt, 0, 1);
      if (k === 'star' && r < 42) o.n = 1;
      if (k === 'seal') {
        if (live && thread(a, b, o) < 40) o.n += dt * 1.23;
        if (p.dash && r < 60) o.n = 1;
        if (!o.fired || o.t > o.fired + 3.8) {
          ring(g, o, 6, 107, o.t);
          o.fired = o.t;
        }
      }
      if (k === 'boat') {
        const n = g.players.filter((h) => h.hp && dist(h, o) < 155).length;
        g.n += dt * [0, 0.75, 1.1][n];
        o.n = g.n / g.total;
        o.x = 190 + 900 * o.n;
        o.y = 360 + 150 * sin(o.n * TAU * 1.5);
        continue;
      }
      if (k === 'gate') {
        o.glow = r < 78;
        if (o.v === 1) {
          const both = live && o.glow && active[0].glow;
          o.n = active[0].n = clamp(o.n + (both ? 0.56 : -0.12) * dt, 0, 1);
          if (o.n >= 1) {
            active[0].gone = 1;
            fx(g, 'point', active[0]);
          }
        }
      }
      if (o.n >= 1) {
        o.gone = 1;
        fx(g, 'point', o);
        g.n++;
        g.run.score += 120;
        charge(g, k === 'star' ? 3 : 7);
        if (g.n + active.filter((j) => !j.gone).length < g.total)
          g.pending.push(g.frame + { gate: 1.35, lamp: 2.3, star: 3.3, seal: 3.2 }[k]);
      }
    }
    g.items = g.items.filter((o) => !o.gone);
    if (g.pending.length && g.pending[0] <= g.frame) {
      g.pending.shift();
      if (g.n + g.items.filter((o) => o.k !== 'heart' && o.k !== 'lure').length < g.total) objective(g);
    }
  }
  function step(g, inputs) {
    if (g.done) return;
    g.t += dt;
    g.run.seconds += dt;
    g.frame += dt;
    g.surge = max(0, g.surge - dt);
    if ((g.hold -= dt) <= 0) g.chain = 0;
    if (g.wait > 0) {
      if ((g.wait -= dt) <= 0) {
        if (g.beat === g.order.length - 1) g.done = 'won';
        else next(g);
      }
      return;
    }
    for (let p of g.players) swim(g, p, inputs[p.id] || {});
    bond(g);
    if (g.done) return;
    director(g);
    for (const e of g.enemies) if (e.hp > 0) enemy(g, e);
    projectiles(g);
    tasks(g);
    g.enemies = g.enemies.filter((e) => e.hp > 0);
    if (g.n >= g.total) {
      g.wait = g.job === 'X' ? 2.4 : 1.95;
      g.shots = [];
      g.haz = [];
      g.items = [];
      g.run.score += g.job === 'X' ? 5000 : 1000;
      for (let e of g.enemies) fx(g, 'pop', e);
      g.enemies = [];
      fx(g, 'cleared', mid);
    }
  }

  // An optional second koi. Steering uses the same inputs as a human.
  function guide(g, i, solo = false) {
    const p = g.players[i],
      q = g.players[1 - i],
      j = g.job,
      t = g.t;
    if (!p.hp) return {};
    const toward = (o, r = 0) => {
      let a = angle(q, o);
      return { x: clamp(o.x + r * cos(a), 45, 1235), y: clamp(o.y + r * sin(a), 95, 630) };
    };
    let o,
      go = false,
      hunt = nearest(g.enemies, p, (e) => e.elite || e.k === 7) || nearest(g.enemies, p);
    const goals = g.items.filter((o) => o.k !== 'heart' && o.k !== 'lure');
    if (!q.hp) o = q;
    else if (g.charge >= 100 && (solo || t % 9 < 4))
      o = solo ? q : { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    else if (j === 'G' && goals.length === 2) {
      o = solo ? goals[dist(q, goals[0]) < dist(q, goals[1]) ? 1 : 0] : goals[i];
    } else if (j === 'P' && goals.length === 2) {
      const [fire, goal] = goals;
      if (!fire.n) o = i === fire.v ? fire : mid;
      else if (fire.n === 1) o = q;
      else o = i === goal.v ? goal : mid;
    } else if (j === 'S' && goals.length) {
      o = nearest(goals, p);
    } else if ((j === 'C' || j === 'L') && goals.length) {
      o = toward(goals[0], j === 'C' ? 53 : 83);
      go = j === 'C' && dist(p, o) > 120 && dist(p, o) < 240;
    } else if (j === 'W' && goals.length) {
      o = { x: goals[0].x + (i ? 1 : -1) * 105, y: goals[0].y + sin(t * 2) * 44 };
    } else if (j === 'E') o = { x: i ? 1140 : 140, y: 340 + sin(t * 0.83 + i * 3.14) * 180 };
    else if (hunt && j !== 'R') {
      if (j === 'X' && !solo) {
        let a = t * 0.77 + i * PI;
        o = { x: hunt.x + cos(a) * 191, y: hunt.y + sin(a) * 191 };
      } else o = toward(hunt, j === 'X' ? 174 : 83);
      go = dist(hunt, p) < 102 && dist(hunt, p) > 44 && dist(p, o) > 112;
    } else o = { x: 640 + 480 * sin(t * 1.1 + i * PI), y: 355 + 245 * cos(t * 1.7 + i * PI) };
    const hp = nearest(g.items, p, (o) => o.k === 'heart');
    if (hp && p.hp < p.max - 1 && dist(p, hp) < 175 && q.hp) o = hp;
    let x = o.x - p.x,
      y = o.y - p.y,
      d = hypot(x, y) || 1;
    x /= max(36, d);
    y /= max(36, d);
    if (p.inv <= 0) {
      for (const e of g.enemies)
        if (dist(e, p) < e.r + 45) {
          go = true;
          if (d < 45 && q.hp && j !== 'G') {
            x += (p.x - e.x) * 0.025;
            y += (p.y - e.y) * 0.025;
          }
        }
      for (const s of g.shots) if (s.who < 0 && dist(s, p) < 53) go = true;
      for (let h of g.haz)
        if (
          h.t < 0.23 &&
          h.t > -0.2 &&
          (h.k ? dist(p, h) : abs((p.x - h.x) * sin(h.a) - (p.y - h.y) * cos(h.a))) < h.w + 13
        )
          go = true;
    }
    if (
      solo &&
      p.cd <= 0 &&
      j !== 'G' &&
      j !== 'W' &&
      j !== 'P' &&
      g.t - q.lastDash < 0.26 &&
      q.hp &&
      d > 110
    )
      go = true;
    return { x, y, d: go };
  }
  function offers(g, i) {
    const z = g.run.traits[i],
      options = [];
    for (let j in charms) if (z[j] < charms[j][3]) options.push(+j);
    return Array.from({ length: 3 }, () => options.splice(floor(rand(g) * options.length), 1)[0]);
  }
  function advance(g, choices) {
    const r = JSON.parse(JSON.stringify(g.run));
    r.index++;
    r.tries = 0;
    if (choices) choices.forEach((id, i) => r.traits[i][id]++);
    return r;
  }
  return {
    build,
    step,
    guide,
    offers,
    advance,
    voyage,
    books,
    jobs,
    charms,
    dt,
    thread,
    blade,
    dist,
    clamp,
    angle,
  };
})();
if (typeof module !== 'undefined') module.exports = Tide;
