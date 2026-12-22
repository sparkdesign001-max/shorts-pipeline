import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { timeline, loadKit, listKits } from '../src/animal.js';
import { parseAnyPlan } from '../src/plans.js';

test('every animal kit has a scene with the timeline hook and a script ending on "You just built"', async () => {
  const kits = await listKits();
  assert.ok(kits.includes('gecko') && kits.includes('giraffe'));
  for (const a of kits) {
    const kit = await loadKit(a);
    const html = await readFile(new URL(`../animate/animal-design/${a}/scene.html`, import.meta.url), 'utf8');
    assert.ok(html.includes('/*TL*/null'), `${a}: scene needs the /*TL*/null hook`);
    assert.match(kit.lines.at(-1)!, /^You just built a/);
    assert.ok(!kit.lines.some((l) => /God did/i.test(l)), `${a}: no "God did" line`);
    for (const [i] of kit.cuts) assert.ok(i < kit.lines.length);
  }
});

test('timeline spaces lines, adds pauses and makes the last word big', async () => {
  const kit = await loadKit('gecko');
  const durs = kit.lines.map(() => 2);
  const tl = timeline(kit, kit.lines, durs);
  assert.equal(tl.starts.length, kit.lines.length);
  assert.equal(tl.starts[0], 0.35);
  assert.equal(+(tl.starts[2] - tl.starts[1]).toFixed(3), 2.22 + 0.15);   // gapBefore[2]
  assert.ok(tl.end > tl.starts.at(-1)! + 2);
  assert.ok(tl.words.some((w) => w.big && w.text.includes('GECKO')));
});

test('animal plans parse', () => {
  const p = parseAnyPlan({ kind: 'animal', animal: 'gecko', topic: 'How a gecko works', title: 'How a gecko walks up walls', description: 'Tiny hairs on its toes grip the wall.', hashtags: ['#gecko'] });
  assert.equal(p.kind, 'animal');
  assert.throws(() => parseAnyPlan({ kind: 'animal', animal: 'Gecko!', topic: 'x', title: 'short', description: 'd', hashtags: [] }));
});
