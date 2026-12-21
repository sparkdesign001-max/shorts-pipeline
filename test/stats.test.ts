import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkTitle, queryTest } from '../src/titlelint.ts';
import { rowsFromHistory, report, markdown, type Row } from '../src/tools/stats.ts';

// Expected values come from the yt-package skill's own title.py.
test('title linter matches title.py', () => {
  assert.equal(checkTitle('How does a dam make electricity?').score, 94);
  const r = checkTitle('The INSANE 3 secret reasons your fridge hums', 'FRIDGE HUM');
  assert.equal(r.score, 70);
  assert.deepEqual(r.issues.map((i) => i[0]), ['mobile', 'vague', 'duplicate']);
  assert.equal(checkTitle('Why US gas prices fell 12% in November').score, 100);
  // Hashtags are not part of what viewers read.
  assert.equal(checkTitle('How does a dam make electricity? #shorts #science').chars, 32);
});

test('query test finds missing words', () => {
  const [a, b] = queryTest(['how does a dam work', 'hydroelectric power'], 'How does a dam make electricity?', 'Dams turn falling water into power.\nMore.');
  assert.deepEqual(a.missing, ['work']);
  assert.deepEqual(b.missing, ['hydroelectric']);
});

test('report groups shorts and stays quiet with too little data', () => {
  const now = Date.parse('2026-12-20T00:00:00Z');
  const rows = rowsFromHistory([
    { id: 'a', topic: 'A', createdAt: '', publishedAt: '2026-12-10T00:00:00Z', youtube: 'https://youtube.com/shorts/aaaaaaaaaaa', kind: 'explainer', style: 'diorama', hookScore: 45 },
    { id: 'b', topic: 'B', createdAt: '' },
  ], now);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].ageDays, 10);
  const r = report(rows, []);
  assert.match(r.takeaways[0], /Too early/);
  const many: Row[] = Array.from({ length: 9 }, (_, i) => ({ id: `${i}`, topic: `T${i}`, kind: i < 3 ? 'explainer' : i < 6 ? 'trend' : 'satisfying',
    style: 'x', views: i < 3 ? 1000 : 100, avgViewPercent: 60, ageDays: 5 }));
  const r2 = report(many, ['YouTube retention: nope']);
  assert.ok(r2.takeaways.some((t) => t.includes('"explainer"')));
  assert.ok(r2.takeaways.some((t) => t.includes('60%')));
  assert.equal(r2.top[0].views, 1000);
  assert.match(markdown(r2), /## Missing data/);
});
