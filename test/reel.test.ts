import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planShots, captionsAss } from '../src/animate/reel.js';
import { fitSpec } from '../src/animate/storyboard.js';

const words = (lines: string[], secPerWord = 0.4) => {
  const out: { w: string; s: number; e: number; line: number }[] = []; let t = 0;
  lines.forEach((l, line) => { for (const w of l.split(' ')) { out.push({ w, s: t, e: t + secPerWord, line }); t += secPerWord; } t += 0.25; });
  return out;
};

test('shots cover the voiceover without gaps and cut where sentences start', () => {
  const w = words(['Why is the sky blue?', 'Sunlight is made of every colour. Blue light bounces around the most.', 'Follow for more.']);
  const total = w.at(-1)!.e;
  const shots = planShots(w, total);
  assert.equal(shots[0].start, 0);
  for (let i = 1; i < shots.length; i++) assert.equal(shots[i].start, shots[i - 1].end);
  assert.ok(shots.at(-1)!.end > total);
  assert.equal(shots.map((s) => s.text).join(' '), w.map((x) => x.w).join(' '));
});

test('captions are lowercase, without punctuation, at most two words', () => {
  const ass = captionsAss(words(['Hello, World! UPI is FREE.']));
  const lines = ass.split('\n').filter((l) => l.startsWith('Dialogue'));
  for (const l of lines) {
    const text = l.slice(l.lastIndexOf('}') + 1);
    assert.equal(text, text.toLowerCase());
    assert.doesNotMatch(text, /[,.!]/);
    assert.ok(text.split(' ').length <= 2);
  }
});

test('stick-figure beats are clamped to the shot length', () => {
  const spec = fitSpec('stick-figure', { beats: [{ who: 'a', do: 'walk', at: 9, for: 5 }] }, 4);
  const b = (spec.beats as any[])[0];
  assert.ok(b.at + b.for <= 4);
  assert.equal(spec.duration, 4);
});
