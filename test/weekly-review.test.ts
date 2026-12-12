import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hookType, featuresFromPlan, score, compare, buildReview, reviewMarkdown } from '../src/tools/weekly-review.ts';
import { isoSeconds } from '../src/tools/stats.ts';

test('hook types', () => {
  assert.equal(hookType('Why does popcorn pop?'), 'question');
  assert.equal(hookType('Most people think dams store water. Wrong.'), 'surprise or myth');
  assert.equal(hookType('December 21 gives the least daylight all year.'), 'number or fact');
  assert.equal(hookType('Your fridge never makes cold.'), 'talks to "you"');
  assert.equal(hookType('A lock is a puzzle.'), 'plain statement');
});

test('iso durations', () => {
  assert.equal(isoSeconds('PT1M2S'), 62);
  assert.equal(isoSeconds('PT45S'), 45);
  assert.equal(isoSeconds(undefined), undefined);
});

test('features from a plan', () => {
  const plan = { hook: 'Why does a dam not break?', beats: [{ text: 'one two three' }, { text: 'four five' }], cta: 'Send this.', shots: [{ spec: { cams: [1, 2] } }, { spec: {} }, { spec: { cams: [1, 2, 3] } }, { spec: {} }] };
  const f = featuresFromPlan(plan, 10);
  assert.equal(f.hookType, 'question');
  assert.equal(f.words, 13);
  assert.equal(f.wordsPerSecond, 1.3);
  assert.equal(f.camsPerShot, 1.75);
  assert.deepEqual(featuresFromPlan({ scene: 'ring', topic: 't' }), { scene: 'ring' });
});

test('scores rank settled shorts and skip fresh ones', () => {
  const now = Date.parse('2026-12-20T00:00:00Z');
  const old = '2026-12-15T00:00:00Z';
  const rows = [10, 20, 30, 40, 50, 60].map((v, i) => ({
    id: String(i), topic: 't' + i, publishedAt: old, views: v * 100, avgViewPercent: 50 + v / 2, likes: v, kind: i < 3 ? 'trend' : 'explainer',
    style: 'diorama', hookType: 'question',
  }));
  rows.push({ id: 'new', topic: 'fresh', publishedAt: '2026-12-19T12:00:00Z', views: 99999, avgViewPercent: 99, likes: 1, kind: 'trend', style: 'diorama', hookType: 'question' });
  const s = score(rows, now);
  assert.equal(s.find((r) => r.id === 'new')!.score, undefined);
  assert.ok(s.find((r) => r.id === '5')!.score! > s.find((r) => r.id === '0')!.score!);
  const { findings } = compare(s);
  assert.ok(findings.some((f) => f.includes('**kind:** "explainer"')));
  const md = reviewMarkdown(buildReview(s, [], { thisWeek: { medianViews: 100 } }, now));
  assert.match(md, /last week 100/);
  assert.match(md, /## Best 5/);
});
