// Saves today's Google Trends list for the daily Claude task, which can't reach Google Trends itself.
//   npx tsx src/tools/save-trends.ts <out.json>
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fetchTrends } from '../trends.js';

const out = process.argv[2];
if (!out) throw new Error('usage: save-trends.ts <out.json>');
const trends = await fetchTrends();
await mkdir(path.dirname(out), { recursive: true });
await writeFile(out, JSON.stringify({ fetchedAt: new Date().toISOString(), trends }, null, 2));
console.log(`Saved ${trends.length} trends to ${out}`);
