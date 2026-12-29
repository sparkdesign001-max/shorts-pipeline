import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { bridge, photoShots, sceneShots, writeScene } from '../src/animate/realistic.js';

const all = (n: number) => new Set(Array.from({ length: n }, (_, i) => i));

test('a finished render is used frame for frame', () => assert.deepEqual(bridge(all(5), 5), [0, 1, 2, 3, 4]));
test('small gaps show the nearest frame', () => { const h = all(10); h.delete(4); assert.deepEqual(bridge(h, 10)!.slice(3, 6), [3, 3, 5]); });
test('long gaps and thin renders are refused', () => {
  const gap = all(100); for (let i = 40; i < 50; i++) gap.delete(i);
  assert.equal(bridge(gap, 100), null);
  assert.equal(bridge(new Set([...all(100)].filter((i) => i % 2 === 0)), 100), null);
  assert.equal(bridge(new Set(), 10), null);
});

test('only diorama shots are rendered, and frames find their way back to their shot', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'real-'));
  const board = { style: 'diorama', shots: [{ style: 'diorama', spec: { a: 1 } }, { style: 'graph', spec: {} }, { style: 'diorama', spec: { b: 2 } }] } as any;
  const shots = sceneShots(board, [0, 0.1, 0.2], [0.1, 0.1, 0.1]);
  assert.equal(await writeScene(path.join(dir, 'scene.json'), shots), 6);
  assert.deepEqual(JSON.parse(await readFile(path.join(dir, 'scene.json'), 'utf8')).shots[1], { t0: 0.1, len: 0.1 });
  for (const s of ['00', '02']) for (const f of [0, 1, 2]) await writeFile(path.join(dir, `${s}-000${f}.jpg`), '');
  const p = await photoShots(dir, shots);
  assert.equal(p![1], null);
  assert.deepEqual(p![2]!.urls, ['/photo/02-0000.jpg', '/photo/02-0001.jpg', '/photo/02-0002.jpg']);
  assert.equal(await photoShots(path.join(dir, 'missing'), shots), null);
});
