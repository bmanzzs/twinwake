const G = require('../src/sea.js'),
  assert = require('node:assert/strict');
const seed = +(process.argv[2] || 155);
let state = G.voyage(process.argv.includes('calm')),
  total = 0,
  record = {},
  last,
  best;
while (state.index < 24) {
  const g = G.build(state, seed + state.index + (state.tries || 0) * 67),
    times = [];
  let seen = 0,
    previous = 0,
    input,
    delay = process.argv.includes('delayed') ? 11 : 1,
    frame = 0;
  while (!g.done) {
    if (frame++ % delay === 0) input = [G.guide(g, 0), G.guide(g, 1)];
    G.step(g, input);
    g.fx.length = 0;
    if (g.beat !== seen || g.done) {
      let k = g.order[seen];
      let n = Math.round(g.t - previous);
      (record[k] ??= []).push(n);
      times.push(k + n);
      previous = g.t;
      seen = g.beat;
    }
    if (g.frame > 295)
      throw Error(
        'Timeout ' +
          [g.title, g.job, g.n, g.total, JSON.stringify(g.items), JSON.stringify(g.players)].join(' '),
      );
    if (g.t > 700 || !Number.isFinite(g.players[0].x)) throw Error('Simulation failure');
  }
  total += g.t;
  console.log(
    g.run.index + 1,
    g.title,
    g.done,
    Math.round(g.t),
    times.join(' '),
    'HP',
    g.players.map((p) => p.hp).join('/'),
  );
  if (g.done === 'lost') {
    state.tries = (state.tries || 0) + 1;
    state.retries++;
    assert(state.tries < 11);
    continue;
  }
  const choices = [0, 1].map((i) => {
    let opts = G.offers(g, i);
    assert.equal(new Set(opts).size, 3);
    return opts[(seed + g.run.index + i) % 3];
  });
  state = G.advance(g, choices);
}
console.log(
  'Average seconds per objective',
  Object.fromEntries(
    Object.entries(record).map(([k, v]) => [k, Math.round(v.reduce((x, y) => x + y) / v.length)]),
  ),
);
console.log(
  'All six moons restored',
  Math.round((total / 60) * 10) / 10,
  'minutes with',
  state.retries,
  'retries.',
  state.kills,
  'kills.',
  state.waves,
  'tides.',
  state.revives,
  'revivals.',
);
