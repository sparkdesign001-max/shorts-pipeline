import test from 'node:test';
import assert from 'node:assert/strict';
import { lintCaption, instagramCaption, cleanCaption } from '../src/igcaption.ts';
import { summarize, toMarkdown, type ReelStats } from '../src/tools/ig-stats.ts';

test('fallback caption drops #shorts and caps hashtags at 5', () => {
  const c = instagramCaption({ description: 'How a dam makes power.', hashtags: ['#a', '#b', '#shorts', '#c', '#d', '#e', '#f'] });
  assert.equal(c, 'How a dam makes power.\n\n#a #b #c #d #e');
});

test('igCaption wins and is cleaned', () => {
  const c = instagramCaption({ description: 'x', hashtags: ['#a'], igCaption: 'Line one.\n\nSee https://x.com/y now.\n\n#1 #2 #3 #4 #5 #6' });
  assert.ok(!c.includes('https'));
  assert.equal(c.match(/#\d/g)?.length, 5);
});

test('lint flags too many tags, filler tags, links and long first line', () => {
  const r = lintCaption(`${'a'.repeat(130)}\n\nvisit www.example.com/x\n\n#shorts #1 #2 #3 #4 #5`, ['dam']);
  const fails = r.checks.filter((c) => c.status === 'FAIL').map((c) => c.check);
  assert.deepEqual(fails.sort(), ['FIRST LINE', 'HASHTAGS', 'LINKS']);
  assert.equal(r.verdict, 'FIX');
  const ok = lintCaption('How a hand pump lifts water with no motor.\n\nHow a hand pump works, in 40 seconds. Send this to someone who used one.\n\n#handpump #howitworks #science', ['how a hand pump works']);
  assert.equal(ok.verdict, 'READY');
  assert.ok(ok.checks.every((c) => c.status === 'PASS'));
});

test('cleanCaption trims to the limit', () => {
  assert.ok(cleanCaption('word '.repeat(600)).length <= 2200);
});

test('ig-stats ranks against the median and skips young reels', () => {
  const r = (views: number, kind: string, age = 100, skip?: number): ReelStats => ({ mediaId: String(views), permalink: 'https://www.instagram.com/reel/x/', postedAt: '2026-12-08T00:00:00Z', caption: kind, kind, style: 'diorama', topic: `${kind} ${views}`, ageHours: age, metrics: { views, reach: views, shares: views / 10, reels_skip_rate: skip, ig_reels_avg_watch_time: 12000 } });
  const reels = [r(100, 'trend', 100, 60), r(200, 'explainer', 100, 40), r(300, 'explainer', 100, 30), r(100, 'trend', 100, 70), r(150, 'other', 100, 50), r(5000, 'trend', 10)];
  const s = summarize(reels);
  assert.equal(s.settled, 5);
  assert.equal(s.baselineViews, 150);
  assert.equal(reels[2].outlier, 2);
  assert.equal(reels[0].avgWatchSeconds, 12);
  assert.equal(s.byKind[0].name, 'explainer');
  const md = toMarkdown(reels, s, { followers: 10 }, 'now');
  assert.match(md, /Kind: \*\*explainer\*\* beats \*\*trend\*\*/);
  assert.match(md, /lowest 3-second skip rate was "explainer 300"/);
});
