import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAnyPlan } from '../src/plans.ts';
import { satisfyingAudio } from '../src/satisfying.ts';

test('satisfying plans parse and bad scenes are refused', () => {
  const ok = { kind: 'satisfying', topic: 'Ring', title: 'Wait for it #shorts', scene: 'ring', seconds: 12, description: 'Sound on, watch to the end.', hashtags: ['#satisfying'] };
  assert.equal(parseAnyPlan(ok).kind, 'satisfying');
  assert.throws(() => parseAnyPlan({ ...ok, scene: 'nope' }));
  assert.throws(() => parseAnyPlan({ ...ok, seconds: 60 }));
});

test('satisfying audio covers the clip and stays finite', () => {
  const x = satisfyingAudio([{ t: 0.5, type: 'note', v: 0 }, { t: 1, type: 'crunch', v: 0.4 }, { t: 1.5, type: 'click', v: 3 }, { t: 2, type: 'finale', v: 0 }], 3, 5);
  assert.ok(x.length >= 3 * 44100);
  assert.ok(x.every((v) => Number.isFinite(v)));
});
