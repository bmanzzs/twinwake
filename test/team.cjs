// Short regression tests for cooperation, independent of rendering or networking.
const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  T = require('../src/sea.js');
function pond() {
  let g = T.build(T.voyage(), 42);
  g.spawn = g.warning = g.special = Infinity;
  return g;
}
test('a fallen koi can be rescued only by staying close', () => {
  const g = pond(),
    [a, b] = g.players;
  b.hp = 0;
  b.dead = 1;
  for (let i = 0; i < 70; i++) T.step(g, [{}, {}]);
  assert.equal(b.hp, 0);
  a.x = b.x - 70;
  for (let i = 0; i < 60; i++) T.step(g, [{}, {}]);
  assert.equal(g.run.revives, 1);
  assert(b.hp > 0 && a.inv > 0);
  a.hp = b.hp = 0;
  T.step(g, [{}, {}]);
  assert.equal(g.done, 'lost');
});
test('healing tide needs full charge and a reunion', () => {
  const g = pond(),
    [a, b] = g.players;
  g.charge = 100;
  a.hp = 2;
  b.hp = 3;
  T.step(g, [{}, {}]);
  assert.equal(g.charge, 100);
  b.x = a.x + 70;
  T.step(g, [{}, {}]);
  assert.deepEqual([a.hp, b.hp, g.charge, g.run.waves], [3, 4, 0, 1]);
});
test('a pointed thorn passes through regular silk but a linked dash catches it', () => {
  const g = pond();
  g.shots.push({ id: 301, x: 640, y: 410, vx: 0, vy: 0, t: 0, k: 1, who: -1, left: 3 });
  T.step(g, [{}, {}]);
  assert.equal(g.shots.length, 1);
  T.step(g, [{ d: true, x: -1 }, {}]);
  assert.equal(g.shots.length, 1);
  T.step(g, [{}, { d: true, x: 1 }]);
  assert.equal(g.shots.length, 0);
  assert.equal(g.run.links, 1);
  assert(g.sync > 0);
});
test('the two koi cannot deliver a flame without a handoff', () => {
  const run = T.voyage();
  run.index = 10;
  const g = T.build(run, 762),
    [a, b] = g.players,
    [fire, goal] = g.items;
  assert.equal(g.job, 'P');
  a.x = fire.x;
  a.y = fire.y;
  b.x = goal.x;
  b.y = goal.y;
  T.step(g, [{}, {}]);
  assert.equal(fire.n, 1);
  assert.equal(g.n, 0);
  b.x = a.x;
  b.y = a.y;
  T.step(g, [{}, {}]);
  assert.equal(fire.n, 2);
  b.x = goal.x;
  b.y = goal.y;
  T.step(g, [{}, {}]);
  assert.equal(g.n, 1);
  assert.equal(run.seconds, 0);
});
test('identical input, seed and save yield the same result', () => {
  let a = T.build(T.voyage(), 117),
    b = T.build(T.voyage(), 117);
  for (let i = 0; i < 450; i++) {
    const input = [T.guide(a, 0), T.guide(a, 1)];
    T.step(a, input);
    T.step(b, input);
  }
  assert.deepEqual(a, b);
});
