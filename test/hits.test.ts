import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advice, experiments, median, rate, type Reel } from '../src/hits.js';

const reel = (i: number, views: number, extra: Partial<Reel> = {}): Reel => ({
  id: `r${i}`, topic: `t${i}`, url: `https://youtube.com/shorts/x${i}`, views,
  publishedAt: new Date(Date.UTC(2026, 11, 1 + i)).toISOString(), ...extra,
});

test('median', () => {
  assert.equal(median([]), 0);
  assert.equal(median([5, 1, 3]), 3);
  assert.equal(median([4, 1, 3, 2]), 2.5);
});

test('rates against our own normal, newest first', () => {
  const reels = [reel(1, 100), reel(2, 100), reel(3, 900, { kind: 'explainer', style: 'diorama' }), reel(4, 20), reel(5, 100), reel(6, 400)];
  const { normal, reels: r } = rate(reels);
  assert.equal(normal, 100);
  assert.deepEqual(r.map((x) => x.id), ['r6', 'r5', 'r4', 'r3', 'r2', 'r1']);
  assert.equal(r.find((x) => x.id === 'r3')!.verdict, 'hit');
  assert.equal(r.find((x) => x.id === 'r4')!.verdict, 'flop');
  assert.match(advice(r), /t3.*9x.*explainer.*diorama/);
});

test('a tiny channel needs 100+ views for a hit', () => {
  const r = rate([reel(1, 6), reel(2, 6), reel(3, 26), reel(4, 972)]).reels;
  assert.equal(r.find((x) => x.id === 'r3')!.verdict, 'normal');
  assert.equal(r.find((x) => x.id === 'r4')!.verdict, 'hit');
});

test('ten reels with no hit says change the idea', () => {
  const reels = Array.from({ length: 10 }, (_, i) => reel(i, 100));
  assert.match(advice(rate(reels).reels), /Change the idea/);
});

test('experiments: a hit wins, 3 weak reels lose, fewer is too early', () => {
  const reels = [
    ...Array.from({ length: 10 }, (_, i) => reel(i, 100)),
    reel(20, 500, { experiment: 'what-if' }),
    reel(21, 50, { experiment: 'paper-map' }), reel(22, 40, { experiment: 'paper-map' }), reel(23, 60, { experiment: 'paper-map' }),
    reel(24, 150, { experiment: 'cinematic' }),
  ];
  const e = Object.fromEntries(experiments(rate(reels).reels).map((x) => [x.name, x.verdict]));
  assert.deepEqual(e, { 'what-if': 'winning', 'paper-map': 'losing', cinematic: 'too early' });
});
