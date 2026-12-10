// Picks today's topics, one per short: SHORTS_PER_DAY different trends (default 3).
//   npm run plan            prints the picks; on GitHub Actions also writes them as a job matrix
//   npm run daily           picks and makes all of today's shorts one after another (for Docker on a NAS)
import { appendFile, readdir } from 'node:fs/promises';
import path from 'node:path';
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

// Today's date in India, which names the folder the daily Claude task writes to.
export const todayIST = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

// Lists the plans the Claude task wrote for today (PLANS_DIR/<date>/*.json, trends.json excluded).
export async function writtenPlans(dir: string, date = todayIST()): Promise<string[]> {
  const folder = path.join(dir, date);
  const names = await readdir(folder).catch(() => [] as string[]);
  return names.filter((n) => n.endsWith('.json') && n !== 'trends.json').sort().slice(0, config.shortsPerDay).map((n) => path.join(folder, n));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const daily = process.argv.includes('--make');
  (async () => {
    if (process.env.PLANS_DIR) {
      const { loadPlan } = await import('./plans.js');
      const files: string[] = [];
      for (const f of await writtenPlans(process.env.PLANS_DIR, process.env.PLAN_DATE || undefined)) {
        // A plan that doesn't pass the checks is skipped so the others still get made.
        try { await loadPlan(f); files.push(f); } catch (e) { console.error(`Skipping ${f}: it fails the plan checks.\n${(e as Error).message}`); }
      }
      if (!files.length) throw new Error(`No plans written for ${process.env.PLAN_DATE || todayIST()} in ${process.env.PLANS_DIR}. Did the daily Claude task run?`);
      console.log(`Today's ${files.length} written plans:\n${files.map((f) => '  ' + f).join('\n')}`);
      if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `plans=${JSON.stringify(files)}\n`);
      if (daily) {
        const { createShort } = await import('./create.js');
        for (const f of files) { try { await createShort(undefined, f); } catch (e) { console.error(`Short from ${f} failed:`, e); } }
      }
      return;
    }
    const picks = await planDay();
    // GitHub hides any job output that contains a line of a secret (the service account key has lines like "{"),
    // so the trends travel base64-encoded, with a plain list of slot numbers for the job matrix.
    if (process.env.GITHUB_OUTPUT) {
      await appendFile(process.env.GITHUB_OUTPUT, `trends_b64=${Buffer.from(JSON.stringify(picks)).toString('base64')}\n`);
      await appendFile(process.env.GITHUB_OUTPUT, `slots=${JSON.stringify(picks.map((_, i) => i))}\n`);
    }
    if (daily) {
      const { createShort } = await import('./create.js');
      for (const t of picks) {
        try { await createShort(t); } catch (e) { console.error(`Short about "${t.title}" failed:`, e); }
      }
    }
  })().catch((e) => { console.error(e); process.exit(1); });
}
