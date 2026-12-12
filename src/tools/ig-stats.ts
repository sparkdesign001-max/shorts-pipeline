// Instagram Reels insights, for the writer (plans/WRITING.md) and the ig-audit / ig-viral skills.
// Reads the account's recent Reels and their insights with the same IG_ACCESS_TOKEN / IG_USER_ID used to post,
// matches them to state/history.json (kind, style) and writes:
//   <out>/ig-performance.json   every reel with its numbers
//   <out>/ig-performance.md     a table plus "Takeaways for the writer"
//   npm run ig-stats -- [outDir]          (default: output/)
//
// Ranking follows the ig-viral skill: a reel's outlier multiple is its views over the account's median views, so a
// small account can still see what beat its own baseline. reels_skip_rate is the share of views that left in the
// first 3 seconds: the hook's report card.
// Token needs instagram_manage_insights (Facebook login, EAA... token) or instagram_business_manage_insights
// (Instagram login). Without it, the file says so and the writer carries on.

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { call } from '../publish/instagram.js';
import { readHistory, type HistoryEntry } from '../history.js';

const METRICS = ['views', 'reach', 'likes', 'comments', 'shares', 'saved', 'total_interactions', 'ig_reels_avg_watch_time', 'reels_skip_rate'] as const;
type Metric = (typeof METRICS)[number];
export type ReelStats = {
  mediaId: string; permalink: string; postedAt: string; caption: string;
  id?: string; topic?: string; kind?: string; style?: string;
  ageHours: number; metrics: Partial<Record<Metric, number>>;
  avgWatchSeconds?: number; shareRate?: number; saveRate?: number; outlier?: number;
};

const shortcode = (url?: string) => url?.match(/instagram\.com\/(?:reel|p)\/([^/?#]+)/)?.[1];
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; };
const round = (x: number, d = 1) => Math.round(x * 10 ** d) / 10 ** d;

async function insights(mediaId: string): Promise<{ metrics: Partial<Record<Metric, number>>; error?: string }> {
  const parse = (body: any) => Object.fromEntries((body.data ?? []).map((d: any) => [d.name, d.total_value?.value ?? d.values?.[0]?.value ?? 0]));
  try { return { metrics: parse(await call('GET', `${mediaId}/insights`, { metric: METRICS.join(',') })) }; }
  catch (e) {
    // One metric the API doesn't offer for this reel (some are "in development") fails the whole request: ask one by one.
    const metrics: Partial<Record<Metric, number>> = {};
    let error = (e as Error).message;
    for (const m of METRICS) {
      try { Object.assign(metrics, parse(await call('GET', `${mediaId}/insights`, { metric: m }))); error = ''; }
      catch (e2) { if (!Object.keys(metrics).length) error = (e2 as Error).message; }
    }
    return { metrics, error: Object.keys(metrics).length ? undefined : error };
  }
}

export function summarize(reels: ReelStats[]) {
  const settled = reels.filter((r) => r.ageHours >= 48 && r.metrics.views != null);
  const base = median(settled.map((r) => r.metrics.views!));
  for (const r of reels) {
    const m = r.metrics;
    if (m.ig_reels_avg_watch_time != null) r.avgWatchSeconds = round(m.ig_reels_avg_watch_time / 1000);
    if (m.reach) { r.shareRate = round(((m.shares ?? 0) / m.reach) * 100, 2); r.saveRate = round(((m.saved ?? 0) / m.reach) * 100, 2); }
    if (base > 0 && m.views != null) r.outlier = round(m.views / base, 2);
  }
  const group = (key: 'kind' | 'style') => {
    const g = new Map<string, ReelStats[]>();
    for (const r of settled) { const k = r[key] ?? 'unknown'; g.set(k, [...(g.get(k) ?? []), r]); }
    return [...g].map(([name, rs]) => ({
      name, reels: rs.length,
      medianViews: median(rs.map((r) => r.metrics.views ?? 0)),
      medianOutlier: round(median(rs.map((r) => r.outlier ?? 0)), 2),
      medianSkipRate: rs.some((r) => r.metrics.reels_skip_rate != null) ? round(median(rs.filter((r) => r.metrics.reels_skip_rate != null).map((r) => r.metrics.reels_skip_rate!))) : undefined,
      medianShareRate: round(median(rs.map((r) => r.shareRate ?? 0)), 2),
    })).sort((a, b) => b.medianOutlier - a.medianOutlier);
  };
  return { baselineViews: base, settled: settled.length, byKind: group('kind'), byStyle: group('style') };
}

export function toMarkdown(reels: ReelStats[], s: ReturnType<typeof summarize>, account: { followers?: number; error?: string }, at: string): string {
  const name = (r: ReelStats) => (r.topic ?? r.caption.split('\n')[0] ?? '').slice(0, 60).replace(/\|/g, '/');
  const fmt = (x?: number, suffix = '') => (x == null ? '–' : `${x}${suffix}`);
  const lines = [`# Instagram performance`, '', `Updated ${at}. Followers: ${fmt(account.followers)}. ${reels.length} recent reels, ${s.settled} at least 2 days old. Median views of settled reels: ${s.baselineViews}.`, ''];
  if (account.error) lines.push(`**Missing data:** ${account.error}`, '');
  if (!reels.length) return lines.concat(['No reels found.']).join('\n');
  const top = [...reels].filter((r) => r.ageHours >= 48).sort((a, b) => (b.outlier ?? 0) - (a.outlier ?? 0));
  lines.push('## Takeaways for the writer', '');
  if (s.settled < 5) lines.push(`- Only ${s.settled} settled reels so far: too few to judge kinds or styles. Keep the normal mix.`);
  else {
    const [bk, wk] = [s.byKind[0], s.byKind.at(-1)];
    if (bk && wk && bk !== wk && bk.medianOutlier >= 1.3 * Math.max(wk.medianOutlier, 0.01) && bk.reels >= 2) lines.push(`- Kind: **${bk.name}** beats **${wk.name}** on Instagram (median ${bk.medianOutlier}x vs ${wk.medianOutlier}x the account's typical views).`);
    const [bs, ws] = [s.byStyle[0], s.byStyle.at(-1)];
    if (bs && ws && bs !== ws && bs.medianOutlier >= 1.3 * Math.max(ws.medianOutlier, 0.01) && bs.reels >= 2) lines.push(`- Style: **${bs.name}** beats **${ws.name}** (${bs.medianOutlier}x vs ${ws.medianOutlier}x).`);
  }
  const skips = top.filter((r) => r.metrics.reels_skip_rate != null);
  if (skips.length >= 3) {
    const worst = [...skips].sort((a, b) => b.metrics.reels_skip_rate! - a.metrics.reels_skip_rate!)[0];
    const best = [...skips].sort((a, b) => a.metrics.reels_skip_rate! - b.metrics.reels_skip_rate!)[0];
    lines.push(`- Hooks: lowest 3-second skip rate was "${name(best)}" (${best.metrics.reels_skip_rate}%), highest "${name(worst)}" (${worst.metrics.reels_skip_rate}%). Write hooks like the first.`);
  }
  const shared = [...top].filter((r) => r.shareRate != null).sort((a, b) => b.shareRate! - a.shareRate!)[0];
  if (shared?.shareRate) lines.push(`- Most shared per person reached: "${name(shared)}" (${shared.shareRate}% of reach sent it on). Shares are Instagram's strongest reach signal.`);
  if (top[0]?.outlier) lines.push(`- Top reel: "${name(top[0])}" at ${top[0].outlier}x. Write new topics in its spirit (never the same topic).`);
  lines.push('', '## Reels (newest first)', '', '| Posted | Reel | Kind | Style | Views | x median | Skip 3s | Avg watch | Shares | Saves | Reach |', '|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of reels) lines.push(`| ${r.postedAt.slice(0, 10)} | [${name(r)}](${r.permalink}) | ${r.kind ?? '–'} | ${r.style ?? '–'} | ${fmt(r.metrics.views)} | ${fmt(r.outlier)} | ${fmt(r.metrics.reels_skip_rate, '%')} | ${fmt(r.avgWatchSeconds, 's')} | ${fmt(r.metrics.shares)} | ${fmt(r.metrics.saved)} | ${fmt(r.metrics.reach)} |`);
  if (s.byKind.length) {
    lines.push('', '## By kind (settled reels)', '', '| Kind | Reels | Median views | x median | Skip 3s | Share rate |', '|---|---|---|---|---|---|');
    for (const g of s.byKind) lines.push(`| ${g.name} | ${g.reels} | ${g.medianViews} | ${g.medianOutlier} | ${fmt(g.medianSkipRate, '%')} | ${g.medianShareRate}% |`);
    lines.push('', '## By style (settled reels)', '', '| Style | Reels | Median views | x median | Skip 3s | Share rate |', '|---|---|---|---|---|---|');
    for (const g of s.byStyle) lines.push(`| ${g.name} | ${g.reels} | ${g.medianViews} | ${g.medianOutlier} | ${fmt(g.medianSkipRate, '%')} | ${g.medianShareRate}% |`);
  }
  lines.push('', 'Instagram data can lag up to 48 hours, so reels under 2 days old are listed but not judged.');
  return lines.join('\n') + '\n';
}

async function main() {
  const out = process.argv[2] ?? 'output';
  const at = new Date().toISOString();
  const userId = process.env.IG_USER_ID;
  const history = await readHistory();
  const byCode = new Map(history.filter((h) => shortcode(h.instagram)).map((h) => [shortcode(h.instagram)!, h] as [string, HistoryEntry]));
  const account: { followers?: number; error?: string } = {};
  const reels: ReelStats[] = [];
  if (!userId || !process.env.IG_ACCESS_TOKEN) account.error = 'IG_USER_ID / IG_ACCESS_TOKEN not set.';
  else {
    try { account.followers = (await call('GET', userId, { fields: 'followers_count' })).followers_count; } catch (e) { account.error = (e as Error).message.slice(0, 300); }
    let page: any;
    try { page = await call('GET', `${userId}/media`, { fields: 'id,caption,permalink,timestamp,media_product_type', limit: '50' }); }
    catch (e) { account.error = `Could not list media: ${(e as Error).message.slice(0, 300)}`; }
    let insightError = '';
    for (const m of page?.data ?? []) {
      if (m.media_product_type !== 'REELS') continue;
      const h = byCode.get(shortcode(m.permalink) ?? '');
      const { metrics, error } = await insights(m.id);
      if (error && !insightError) insightError = error;
      reels.push({ mediaId: m.id, permalink: m.permalink, postedAt: m.timestamp, caption: m.caption ?? '', id: h?.id, topic: h?.topic, kind: h?.kind, style: h?.style,
        ageHours: round((Date.now() - Date.parse(m.timestamp)) / 3.6e6), metrics });
    }
    if (insightError && reels.every((r) => !Object.keys(r.metrics).length)) {
      account.error = `No insights: ${insightError.slice(0, 300)}. The token needs the instagram_manage_insights permission (Facebook login) or instagram_business_manage_insights (Instagram login).`;
    }
  }
  const summary = summarize(reels);
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, 'ig-performance.json'), JSON.stringify({ updatedAt: at, account, summary, reels }, null, 2));
  await writeFile(path.join(out, 'ig-performance.md'), toMarkdown(reels, summary, account, at));
  console.log(toMarkdown(reels, summary, account, at));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
