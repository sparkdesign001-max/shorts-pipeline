// Picks today's topics, one per short: SHORTS_PER_DAY different trends (default 3).
//   npm run plan            prints the picks; on GitHub Actions also writes them as a job matrix
//   npm run daily           picks and makes all of today's shorts one after another (for Docker on a NAS)
import { appendFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { fetchTrends, type Trend } from './trends.js';
import { pickTopics } from './script.js';
import { readHistory } from './history.js';

export async function planDay(count = config.shortsPerDay): Promise<Trend[]> {
  console.log(`Fetching trends for ${config.region}...`);
  const trends = await fetchTrends();
  if (!trends.length) throw new Error('No usable trends found');
  const recent = (await readHistory()).slice(-30).map((h) => h.topic);
  const picks = await pickTopics(trends, count, recent);
  console.log(`Today's ${picks.length} topics:\n${picks.map((p, i) => `  ${i + 1}. ${p}`).join('\n')}`);
  return picks.map((p) => trends.find((t) => t.title === p)!).filter(Boolean);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const daily = process.argv.includes('--make');
  (async () => {
    const picks = await planDay();
    if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `trends=${JSON.stringify(picks)}\n`);
    if (daily) {
      const { createShort } = await import('./create.js');
      for (const t of picks) {
        try { await createShort(t); } catch (e) { console.error(`Short about "${t.title}" failed:`, e); }
      }
    }
  })().catch((e) => { console.error(e); process.exit(1); });
}
