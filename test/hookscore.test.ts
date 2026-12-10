import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreHook, rankHooks, FORMULAS } from '../src/hookscore.js';

// Expected values come from the skill's own hookscore.py.
test('matches hookscore.py on known hooks', () => {
  const a = scoreHook('Why do mosquitoes bite you and never your friend? Stop blaming sweet blood, here is the real reason.');
  assert.deepEqual(Object.values(a.properties), [40, 96, 74, 58, 100]);
  assert.equal(a.verdict, 60);
  assert.equal(a.band, 'WORKABLE');
  assert.equal(a.formula, 'The Mistake');
  const b = scoreHook('97% of the people who start a channel quit before video 30. Here is what the other 3% do differently.');
  assert.equal(b.formula, 'The Statistic');
});

test('ranks best first and loads all 21 formulas', () => {
  assert.equal(FORMULAS.length, 21);
  const r = rankHooks(['Hey guys welcome back to the channel, today is an amazing video',
    'Why do mosquitoes bite you and never your friend? Stop blaming sweet blood, here is the real reason.']);
  assert.ok(r[0].verdict > r[1].verdict);
  assert.equal(r[1].band, 'WEAK');
});
