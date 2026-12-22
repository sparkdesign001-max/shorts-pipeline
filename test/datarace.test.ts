import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseAnyPlan } from '../src/plans.ts';
import { raceSpec, type DataRacePlan } from '../src/datarace.ts';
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
