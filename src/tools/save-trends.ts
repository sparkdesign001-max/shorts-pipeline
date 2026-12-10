// Saves the current Google Trends lists for the Claude writing task, which can't reach Google Trends itself.
// TRENDS_GEO can list several countries (default US,GB,CA,AU for a global English audience); each trend keeps its
// country, and the ones trending in more than one country come first.
//   npx tsx src/tools/save-trends.ts <out.json>
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fetchTrends, type Trend } from '../trends.js';

const out = process.argv[2];
if (!out) throw new Error('usage: save-trends.ts <out.json>');
const geos = (process.env.TRENDS_GEO || 'US,GB,CA,AU').split(',').map((g) => g.trim().toUpperCase()).filter(Boolean);
const byTitle = new Map<string, Trend & { geos: string[] }>();
for (const geo of geos) {
  try {
    for (const t of await fetchTrends(geo)) {
      const key = t.title.toLowerCase();
      const hit = byTitle.get(key);
      if (hit) { hit.geos.push(geo); hit.traffic += t.traffic; } else byTitle.set(key, { ...t, geos: [geo] });
    }
  } catch (e) { console.warn(`${geo}: ${(e as Error).message}`); }
}
const trends = [...byTitle.values()].sort((a, b) => b.geos.length - a.geos.length || b.traffic - a.traffic);
await mkdir(path.dirname(out), { recursive: true });
await writeFile(out, JSON.stringify({ fetchedAt: new Date().toISOString(), geos, trends }, null, 2));
console.log(`Saved ${trends.length} trends from ${geos.join(', ')} to ${out}`);
