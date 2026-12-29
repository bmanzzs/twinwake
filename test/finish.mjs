// Accelerate actual gameplay inside a single copy of the release file.
// No debug URL, skipped objectives or extra commands in the shipping build.
import { open, wait } from './chrome.mjs';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
const out = process.env.TWIN_SHOTS || tmpdir();
const a = await open('Finale', { size: '1280x720' });
const state = () => a.ev('wake.state.page');
const click = (id) => a.ev("document.getElementById('" + id + "')?.click()");
const pic = async (name) => {
  await wait(0.65);
  await a.shot(join(out, name + '.jpg'));
};
try {
  await a.go(pathToFileURL(resolve('release/Twinwake.html')).href);
  await wait(1.5);
  await click('local');
  await click('start');
  for (let i = 0; i < 24; i++) {
    let next = await state();
    for (let j = 0; j < 30 && next === 'loot'; j++) {
      await wait(0.115);
      next = await state();
    }
    assert.equal(next, 'chapter');
    if (i === 19) await pic('guardian');
    await click('begin');
    for (let retry = 0; retry < 8; retry++) {
      let p = await a.ev(
        '(()=>{const g=wake.state.g;while(!g.done&&g.t<540){Tide.step(g,[Tide.guide(g,0),Tide.guide(g,1)]);g.fx=[]}return [g.run.index,g.done,g.t,g.title]})()',
      );
      assert.equal(p[0], i);
      await wait(0.16);
      if (p[1] !== 'lost') {
        console.log(p[0] + 1, p[3], Math.round(p[2]));
        break;
      }
      await click('retry');
    }
    if (i === 23) break;
    assert.equal(await state(), 'loot');
    const ok = await a.ev(
      '(()=>{for(let j of [1,5])document.querySelectorAll(".pick")[j].click();return wake.state.chosen.every(x=>x>=0)})()',
    );
    assert.ok(ok);
  }
  assert.equal(await state(), 'end');
  await wait(1.7);
  await pic('ending');
  console.log(
    'Story complete',
    await a.ev('wake.state.run.seconds/60'),
    await a.ev('document.querySelector(".ending").innerText'),
  );
  assert(!a.lines.some((q) => q.includes('EXCEPTION')));
} finally {
  console.log(a.lines.slice(-4));
  await a.close();
}
process.exit(0);
