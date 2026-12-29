import { open, wait } from './chrome.mjs';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
const out = process.env.TWIN_SHOTS || tmpdir(),
  file = process.env.TWIN_URL || pathToFileURL(resolve('release/Twinwake.html')).href;
const view = async (b, name) => {
  await wait(0.58);
  await b.shot(join(out, name + '.jpg'));
};
const tap = (b, id) => b.ev("document.getElementById('" + id + "')?.click()");
async function until(b, test, ms = 6000) {
  for (let n = 0; n < ms; n += 160) {
    if ((await b.ev(test)) === true) return;
    await wait(0.16);
  }
  throw Error(
    test +
      ' ' +
      JSON.stringify(
        await b.ev('[wake.state.page,Net.st,Net.ways,Net.info(),document.body.innerText.slice(0,400)]'),
      ),
  );
}
const page = (b, p, ms) => until(b, "wake.state.page==='" + p + "'", ms);
const a = await open('Ember', { size: '1280x720' });
let b;
try {
  await a.go(file);
  await wait(0.75);
  await page(a, 'front', 20000);
  await view(a, 'title');
  if (process.argv.includes('online')) {
    b = await open('Mist', { size: '1280x720' });
    await tap(a, 'host');
    await page(a, 'wait');
    const code = await a.ev('Net.code');
    await view(a, 'room');
    if (process.argv.includes('invite')) {
      // Capture the exact copied URL without replacing the user's clipboard.
      await a.ev('navigator.clipboard.writeText=async s=>{window.testInvite=s}');
      await tap(a, 'invite');
      const url = await a.ev('window.testInvite');
      assert.equal(url, new URL('#join=' + code, file).href);
      await b.go(url);
      await page(b, 'join', 20000);
      await view(b, 'invitation');
      assert.equal(await b.ev('document.getElementById("connect").textContent'), 'Join room');
    } else {
      await b.go(file);
      await page(b, 'front', 20000);
      await tap(b, 'join');
      await b.ev("document.getElementById('code').value='" + code + "'");
    }
    if (process.argv.includes('relay'))
      for (const t of [a, b]) await t.ev('Link.prototype.wire=function(){this.icF=1}');
    await tap(b, 'connect');
    await page(b, 'ready', 45000);
    console.log('Two peers joined', await a.ev('Net.info()'), await b.ev('Net.info()'));
    if (process.argv.includes('relay')) assert.equal(await a.ev('Net.relay'), true);
    await tap(a, 'start');
    await page(b, 'chapter');
    await tap(a, 'begin');
    await page(b, 'play');
    await wait(0.5);
    await b.key('KeyD', 'd', 68, 720);
    await wait(0.36);
    const pos = await a.ev('wake.state.g.players[1].x'),
      rep = await b.ev('wake.state.g.players[1].x');
    console.log('Moved guest on both', pos, rep, await a.ev('Net.info()'));
    assert(pos > 935 && Math.abs(pos - rep) < 31);
    await view(b, 'guest');
    await b.key('Escape', 'Escape', 27);
    await page(a, 'pause');
    await page(b, 'pause');
    await tap(a, 'resume');
    await page(b, 'play');
    await a.ev('wake.state.g.done="won"');
    await page(b, 'loot');
    await b.ev('document.querySelectorAll(".pick")[4].click()');
    await wait(0.46);
    await a.ev('document.querySelectorAll(".pick")[0].click()');
    await page(b, 'chapter');
    for (let t of [a, b])
      assert.deepEqual(await t.ev('wake.state.run.traits.map(z=>z.reduce((x,y)=>x+y))'), [1, 1]);
    await tap(a, 'begin');
    await page(b, 'play');
    await b.ev('Net.links[0].lost()');
    await page(a, 'rejoin', 15000);
    await page(b, 'pause', 42000);
    await tap(b, 'resume');
    await page(a, 'play');
    console.log('Reconnected to next crossing');
  } else {
    await tap(a, 'guide');
    await view(a, 'guide');
    await tap(a, 'back');
    await tap(a, 'local');
    await view(a, 'lobby');
    await tap(a, 'start');
    await page(a, 'chapter');
    await view(a, 'chapter');
    await tap(a, 'begin');
    await a.key('KeyW', 'w', 87, 600);
    await a.key('ArrowRight', 'ArrowRight', 39, 625);
    console.log('positions', await a.ev('wake.state.g.players.map(o=>[o.x,o.y])'));
    await view(a, 'playing');
    await wait(3.5);
    await view(a, 'shots');
    await tap(a, 'pause');
    await view(a, 'pause');
    await tap(a, 'resume');
    await a.ev('wake.state.g.done="won"');
    await page(a, 'loot');
    await view(a, 'cards');
    await a.key('Digit2', '2', 50);
    await a.key('Digit9', '9', 57);
    await page(a, 'chapter');
    await tap(a, 'begin');
    await view(a, 'lamps');
    await a.ev('wake.state.g.done="lost"');
    await page(a, 'defeat');
    await tap(a, 'retry');
    await page(a, 'play');
    await tap(a, 'pause');
    await tap(a, 'back');
    await tap(a, 'solo');
    await tap(a, 'continue');
    await page(a, 'chapter');
    assert.equal(await a.ev('wake.state.run.index'), 1);
    console.log('Saved after crossing, retried and resumed.');
    await tap(a, 'begin');
    await page(a, 'play');
    await wait(0.3);
    for (let i = 0; i < 6; i++) {
      const result = await a.ev(
        '(()=>{const run=Tide.voyage();run.index=' +
          (i * 4 + 3) +
          ';let g=Tide.build(run);for(let i=0;i<350;i++){Tide.step(g,[Tide.guide(g,0),Tide.guide(g,1)]);g.fx=[]}Object.assign(wake.state.g,g);return g.title})()',
      );
      console.log(result);
      await view(a, 'boss' + i);
    }
  }
  assert(![...a.lines, ...(b?.lines || [])].some((s) => s.includes('EXCEPTION')));
} finally {
  for (let t of [a, b]) if (t) console.log(t.name, t.lines.slice(-8));
  await Promise.all([a.close(), b?.close()]);
}
console.log('OK');
process.exit(0);
