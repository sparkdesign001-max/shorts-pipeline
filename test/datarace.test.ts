import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseAnyPlan } from '../src/plans.ts';
import { raceSpec, type DataRacePlan } from '../src/datarace.ts';
import { curve, defaultLook, raceFrames, racePhotos } from '../src/towerrace.ts';
import { estimateWordTimes } from '../src/voice.ts';
import { parseCsv, series } from '../src/tools/race-data.ts';
import { featuresFromPlan } from '../src/tools/weekly-review.ts';

const example = () => JSON.parse(readFileSync('animate/data-race/examples/what-powers-the-world.json', 'utf8'));

test('the data race example passes the plan checks', () => {
  assert.equal(parseAnyPlan(example()).kind, 'data-race');
  assert.match(featuresFromPlan(example()).hook!, /sun/);
});

test('an overtake that is not in the numbers is refused', () => {
  const p = example(); p.lines[7].tags = [{ item: 'solar', passes: 'nuclear', year: 2025 }];
  assert.throws(() => parseAnyPlan(p), /don't show Solar ahead of Nuclear/);
  const q = example(); q.lines[7].tags = [{ item: 'solar', passes: 'oil', year: 2025 }];
  assert.throws(() => parseAnyPlan(q), /already ahead/);
});

test('missing numbers and years that run backwards are refused', () => {
  const p = example(); p.items[0].values.pop();
  assert.throws(() => parseAnyPlan(p), /one value per year/);
  const q = example(); q.lines[3].year = 1990;
  assert.throws(() => parseAnyPlan(q), /must be between/);
});

test('lines follow each other and callouts get their text', () => {
  const p = parseAnyPlan(example()) as DataRacePlan;
  const r = raceSpec(p, p.lines.map((l) => ({ seconds: 3, words: estimateWordTimes(l.text, 3) })));
  r.spec.lines.forEach((l, i, a) => { if (i) assert.ok(l.start > a[i - 1].end); });
  assert.equal(r.spec.lines[2].tags[0].text, 'Gas passes Hydro and Nuclear');
  assert.ok(r.seconds > r.spec.lines.at(-1)!.end);
  assert.ok(r.spec.words.every((w) => w[2] > w[1]));
});

test('race-data keeps years with a last number for everyone and fills gaps with null', () => {
  const rows = parseCsv('country,year,x\n"A, B",2000,1\n"A, B",2001,2\n"A, B",2002,3\nC,2001,5\nC,2002,\n');
  assert.deepEqual(series(rows, { entityCol: 'country', yearCol: 'year', col: 'x', entities: ['A, B', 'C'] }),
    { years: [2000, 2001], items: [{ id: 'a-b', values: [1, 2] }, { id: 'c', values: [null, 5] }] });
});

// Tower races: no lines, one still camera, music only (src/towerrace.ts)
const cheese = () => JSON.parse(readFileSync('animate/data-race/examples/favorite-cheese.json', 'utf8'));

test('a race without lines passes, and needs a look for items that have none of their own', () => {
  assert.equal((parseAnyPlan(cheese()) as DataRacePlan).lines.length, 0);
  assert.equal(featuresFromPlan(cheese()).hook, undefined);
  const p = cheese(); delete p.items[1].look;
  assert.throws(() => parseAnyPlan(p), /needs a look/);
  const few = example(); few.lines = few.lines.slice(0, 3);
  assert.throws(() => parseAnyPlan(few), /5 to 12 lines, or none/);
  assert.equal(defaultLook({ icon: 'coal' }), 'coal');
  assert.deepEqual(defaultLook({ icon: '🇯🇵' }), { flag: '🇯🇵' });
  assert.equal(defaultLook({ icon: '🧀' }), null);
});

test('towers show each year\'s real number and never overshoot it', () => {
  const p = parseAnyPlan(cheese()) as DataRacePlan, r = raceFrames(p);
  assert.ok(r.seconds >= 14 && r.seconds <= 33);
  p.items.forEach((it, i) => {
    const f = curve(p.years, it.values), top = Math.max(...it.values.map((v) => v ?? 0));
    p.years.forEach((y, k) => { if (it.values[k] != null) assert.ok(Math.abs(f(y)! - it.values[k]!) < 1e-9); });
    assert.ok(r.values.every((v) => v[i] >= -1 && v[i] <= top + 1e-9));
    assert.equal(r.values.at(-1)![i], it.values.at(-1));
  });
  // Hispanic cheeses have no number in 1995: the tower waits under the slab, then grows without a jump.
  const h = r.values.map((v) => v[p.items.findIndex((i) => i.id === 'hispanic')]);
  assert.equal(h[0], -1);
  h.forEach((v, i) => { if (i) assert.ok(Math.abs(v - h[i - 1]) < 0.15); });
});

test('missing frames are bridged, too many send the race back to the chart', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'race-'));
  const put = (f: string, s = '') => writeFileSync(path.join(dir, f), s);
  for (let i = 0; i < 30; i++) if (i !== 7) put(`00-${String(i).padStart(4, '0')}.jpg`);
  put('01-0000.jpg');
  assert.equal(await racePhotos(dir, 30), null, 'no label positions');
  put('race-info.json', '{}');
  assert.equal((await racePhotos(dir, 30))!.urls[7], '/photo/00-0006.jpg');
  assert.equal(await racePhotos(dir, 60), null);
  assert.equal((await racePhotos(dir, 30))!.base, '/photo/01-0000.jpg');
  put('02-0000.jpg');
  assert.equal((await racePhotos(dir, 30))!.base, '/photo/01-0000.jpg', 'the spare is only a spare');
  rmSync(path.join(dir, '01-0000.jpg'));
  assert.equal((await racePhotos(dir, 30))!.base, '/photo/02-0000.jpg');
  assert.equal(await racePhotos(undefined, 30), null);
});
