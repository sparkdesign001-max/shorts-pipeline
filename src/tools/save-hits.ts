// Saves plans/hits.json for the Claude writing task: views of our recent YouTube Shorts next to our own normal, the
// hits (3x normal) and what to make next. Reels younger than 48 hours are left out because their views haven't settled.
//   npx tsx src/tools/save-hits.ts <out.json>
// Views come from the YouTube Data API, signed in as the channel (the YT_* keys the Save performance workflow uses).
// If that fails: an API key (YT_API_KEY or GEMINI_API_KEY), then the public watch page, which YouTube often blocks.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { google } from 'googleapis';
import { config } from '../config.js';
import { advice, experiments, rate, type Reel } from '../hits.js';

const out = process.argv[2];
if (!out) throw new Error('usage: save-hits.ts <out.json>');
const repo = process.env.GITHUB_REPOSITORY || 'sparkdesign001-max/shorts-pipeline';
const run = promisify(execFile);
const SETTLE_MS = 48 * 3600 * 1000;
// Same as planFromBody in queue.ts (importing that file would run its command line).
const planFromBody = (body: string): unknown => JSON.parse(body.match(/```json\s*\n([\s\S]*?)\n```/)![1]);

type H = { id: string; topic: string; publishedAt?: string; youtube?: string; kind?: string; style?: string; experiment?: string };
const history = JSON.parse(await readFile('state/history.json', 'utf8')) as H[];
const ytId = (u: string) => u.match(/(?:shorts\/|v=)([\w-]{11})/)?.[1];
const settled = history
  .filter((h) => h.youtube && h.publishedAt && Date.now() - Date.parse(h.publishedAt) > SETTLE_MS)
  .sort((a, b) => b.publishedAt!.localeCompare(a.publishedAt!))
  .slice(0, 40);

// Plan details (kind, series, style, hook) from the issues the pipeline made, matched by topic.
const plans = new Map<string, Record<string, unknown>>();
try {
  for (let page = 1; page <= 3; page++) {
    const { stdout } = await run('gh', ['api', `repos/${repo}/issues?labels=made&state=all&per_page=100&page=${page}`], { maxBuffer: 64 * 1024 * 1024 });
    const list = JSON.parse(stdout) as { body: string | null }[];
    for (const i of list) {
      try { const p = planFromBody(i.body ?? '') as Record<string, unknown>; if (typeof p.topic === 'string') plans.set(p.topic.toLowerCase(), p); } catch { /* not a plan */ }
    }
    if (list.length < 100) break;
  }
} catch (e) { console.warn(`Couldn't read made issues: ${(e as Error).message}`); }

async function viewsFromChannel(ids: string[]): Promise<Map<string, number> | null> {
  try {
    const { clientId, clientSecret, refreshToken } = config.youtube();
    const auth = new google.auth.OAuth2(clientId, clientSecret);
    auth.setCredentials({ refresh_token: refreshToken });
    const youtube = google.youtube({ version: 'v3', auth });
    const views = new Map<string, number>();
    for (let i = 0; i < ids.length; i += 50) {
      const res = await youtube.videos.list({ part: ['statistics'], id: ids.slice(i, i + 50), maxResults: 50 });
      for (const v of res.data.items ?? []) views.set(v.id!, Number(v.statistics?.viewCount ?? 0));
    }
    if (ids.length && !views.size) throw new Error('no videos returned');
    console.log(`Views from the channel's YouTube sign-in (${views.size} of ${ids.length} videos)`);
    return views;
  } catch (e) { console.warn(`YouTube sign-in failed: ${(e as Error).message}`); return null; }
}

async function viewsFromApi(ids: string[]): Promise<Map<string, number> | null> {
  for (const key of [process.env.YT_API_KEY, process.env.GEMINI_API_KEY].filter(Boolean) as string[]) {
    const views = new Map<string, number>();
    try {
      for (let i = 0; i < ids.length; i += 50) {
        const url = `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${ids.slice(i, i + 50).join(',')}&key=${encodeURIComponent(key)}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const j = (await res.json()) as { items?: { id: string; statistics: { viewCount?: string } }[] };
        for (const it of j.items ?? []) views.set(it.id, Number(it.statistics.viewCount ?? 0));
      }
      console.log(`Views from the YouTube Data API (${views.size} videos)`);
      return views;
    } catch (e) { console.warn(`YouTube Data API key failed: ${(e as Error).message}`); }
  }
  return null;
}

async function viewsFromPage(id: string): Promise<number | null> {
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${id}&hl=en`, { headers: { 'accept-language': 'en-US,en;q=0.9', cookie: 'CONSENT=YES+1' } });
    const m = (await res.text()).match(/"viewCount":"(\d+)"/);
    return m ? Number(m[1]) : null;
  } catch { return null; }
}

const ids = settled.map((h) => ytId(h.youtube!)).filter(Boolean) as string[];
let views = (await viewsFromChannel(ids)) ?? (await viewsFromApi(ids));
if (!views) {
  views = new Map();
  for (const id of ids) { const v = await viewsFromPage(id); if (v !== null) views.set(id, v); }
  console.log(`Views from watch pages (${views.size} of ${ids.length} videos)`);
}

const reels: Reel[] = [];
for (const h of settled) {
  const id = ytId(h.youtube!);
  if (!id || !views.has(id)) continue;
  const p = plans.get(h.topic.toLowerCase()) ?? {};
  reels.push({
    id: h.id, topic: h.topic, url: h.youtube!, publishedAt: h.publishedAt!, views: views.get(id)!,
    kind: (p.kind as string) ?? h.kind, series: p.series as string | undefined, style: (p.style as string) ?? h.style,
    title: p.title as string | undefined, hook: p.hook as string | undefined,
    experiment: (p.experiment as string | undefined) ?? h.experiment,
  });
}
if (!reels.length) throw new Error('No view counts found; nothing saved.');

const { normal, reels: rated } = rate(reels);
const result = {
  fetchedAt: new Date().toISOString(),
  rule: 'normal = median views of our newest 20 settled reels (48h+ old); hit = 3x normal or more and 100+ views; flop = a third or less',
  normal,
  advice: advice(rated),
  hits: rated.filter((r) => r.verdict === 'hit'),
  // The writer's daily experiments (plans/WRITING.md 2b): winning ones get more reels.
  experiments: experiments(rated),
  reels: rated,
};
await mkdir(path.dirname(out), { recursive: true });
await writeFile(out, JSON.stringify(result, null, 2));
console.log(`Normal ${normal} views; ${result.hits.length} hits of ${rated.length}. ${result.advice}`);
