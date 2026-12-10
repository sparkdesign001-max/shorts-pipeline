// With PLANS_DIR set: lists the next plan(s) in the queue the Claude task writes (PLAN_COUNT, default 1).
// Without it (older Gemini path): picks SHORTS_PER_DAY trending topics.
//   npm run plan            prints them; on GitHub Actions also writes them as a job matrix
//   npm run daily           makes every queued short one after another (for Docker on a NAS)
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

// Today's date in India.
export const todayIST = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

// The plans the Claude task queued (PLANS_DIR/queue/*.json), oldest first: file names start with the time they were written.
export async function queuedPlans(dir: string): Promise<string[]> {
  const folder = path.join(dir, 'queue');
  const names = await readdir(folder).catch(() => [] as string[]);
  return names.filter((n) => n.endsWith('.json')).sort().map((n) => path.join(folder, n));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const daily = process.argv.includes('--make');
  (async () => {
    if (process.env.PLANS_DIR) {
      const { loadAnyPlan: loadPlan } = await import('./plans.js');
      const want = Number(process.env.PLAN_COUNT || (daily ? 99 : 1));
      const files: string[] = [];
      for (const f of await queuedPlans(process.env.PLANS_DIR)) {
        if (files.length >= want) break;
        // A plan that doesn't pass the checks is skipped (and left for the Claude task to fix or remove).
        try { await loadPlan(f); files.push(f); } catch (e) { console.error(`Skipping ${f}: it fails the plan checks.\n${(e as Error).message}`); }
      }
      if (!files.length) throw new Error(`No usable plans queued in ${process.env.PLANS_DIR}/queue. Is the Claude writing task running?`);
      console.log(`Next ${files.length} plan(s):\n${files.map((f) => '  ' + f).join('\n')}`);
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
