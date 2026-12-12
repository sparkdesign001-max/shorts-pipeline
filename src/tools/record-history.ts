// Adds a finished short to state/history.json from its meta.json. The daily workflow runs this after
// resetting to the latest history, so parallel jobs never overwrite each other's entries.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { upsertHistory } from '../history.js';

const id = process.argv[2];
if (!id) throw new Error('usage: record-history.ts <short id>');
const meta = JSON.parse(await readFile(path.resolve(config.outputDir, id, 'meta.json'), 'utf8'));
const pub = await readFile(path.resolve(config.outputDir, id, 'published.json'), 'utf8').then(JSON.parse).catch(() => null);
await upsertHistory({
  id, topic: meta.topic, createdAt: new Date().toISOString(), style: meta.style, kind: meta.kind,
  title: meta.title, series: meta.series, hook: meta.hook, hookScore: meta.hookScore, titleScore: meta.titleScore, seconds: meta.seconds, experiment: meta.experiment,
  ...(pub && (pub.youtube || pub.instagram) ? { publishedAt: pub.at, youtube: pub.youtube?.url, instagram: pub.instagram?.url } : {}),
});
console.log(`Recorded ${id} (${meta.style})`);
