// The analytics feedback loop: how each posted short is doing, fed back to the Claude writing task.
// Reads state/history.json, asks YouTube (Data API for views, Analytics API for retention and subscribers) and,
// when its keys are set, Instagram, then writes performance.json and performance.md. The Save performance
// workflow puts them on the daily-plans branch, where plans/WRITING.md tells the writer to read them.
// This is the automated half of the yt-retention and yt-audit skills: per-video retention instead of a CSV export.
//   npx tsx src/tools/stats.ts <out dir>
// Needs YT_CLIENT_ID, YT_CLIENT_SECRET and a YT_REFRESH_TOKEN made by `npm run youtube-auth` with the read scopes.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { google } from 'googleapis';
import { config } from '../config.js';
import { readHistory, type HistoryEntry } from '../history.js';

export type Row = {
  id: string; topic: string; title?: string; experiment?: string; kind?: string; style?: string; series?: string; hookScore?: number; titleScore?: number;
  publishedAt?: string; ageDays?: number; youtube?: string; instagram?: string;
  views?: number; likes?: number; comments?: number; shares?: number; subscribersGained?: number;
  avgViewSeconds?: number; avgViewPercent?: number; seconds?: number;
  // skipRate: % of Instagram views that left in the first 3 seconds. avgWatchSeconds: Instagram's average watch time.
  ig?: { views?: number; reach?: number; likes?: number; comments?: number; shares?: number; saved?: number; skipRate?: number; avgWatchSeconds?: number };
};

const ytId = (url?: string) => url?.match(/(?:shorts\/|v=|youtu\.be\/)([\w-]{11})/)?.[1];
const igKey = (url?: string) => url?.match(/instagram\.com\/(?:reels?|p)\/([\w-]+)/)?.[1];
const errText = (e: unknown) => {
  const g = e as { response?: { data?: { error?: { message?: string } } }; message?: string };
  return g.response?.data?.error?.message ?? g.message ?? String(e);
};
// "PT1M2S" -> 62
export const isoSeconds = (d?: string | null) => {
  const m = d?.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?$/);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : undefined;
};
const chunks = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

export async function youtubeStats(rows: Row[], problems: string[]) {
  const ids = rows.map((r) => ytId(r.youtube)).filter((x): x is string => !!x);
  if (!ids.length) return;
  let yt: ReturnType<typeof config.youtube>;
  try { yt = config.youtube(); } catch (e) { problems.push(`YouTube: ${(e as Error).message}`); return; }
  const auth = new google.auth.OAuth2(yt.clientId, yt.clientSecret);
  auth.setCredentials({ refresh_token: yt.refreshToken });
  const byId = new Map(rows.filter((r) => ytId(r.youtube)).map((r) => [ytId(r.youtube)!, r]));

  try {
    const youtube = google.youtube({ version: 'v3', auth });
    for (const part of chunks(ids, 50)) {
      const res = await youtube.videos.list({ part: ['statistics', 'snippet', 'contentDetails'], id: part, maxResults: 50 });
      for (const v of res.data.items ?? []) {
        const r = byId.get(v.id!);
        if (!r) continue;
        r.views = Number(v.statistics?.viewCount ?? 0);
        r.likes = Number(v.statistics?.likeCount ?? 0);
        r.comments = Number(v.statistics?.commentCount ?? 0);
        r.publishedAt = v.snippet?.publishedAt ?? r.publishedAt;
        r.seconds ??= isoSeconds(v.contentDetails?.duration);
      }
    }
  } catch (e) {
    problems.push(`YouTube views: ${errText(e)}. Run \`npm run youtube-auth\` again (it now asks for read access) and update the YT_REFRESH_TOKEN secret.`);
  }

  try {
    const analytics = google.youtubeAnalytics({ version: 'v2', auth });
    const start = rows.map((r) => r.publishedAt).filter(Boolean).sort()[0]?.slice(0, 10) ?? '2026-12-01';
    const end = new Date().toISOString().slice(0, 10);
    for (const part of chunks(ids, 200)) {
      const res = await analytics.reports.query({
        ids: 'channel==MINE', startDate: start, endDate: end, dimensions: 'video', filters: `video==${part.join(',')}`,
        metrics: 'views,averageViewDuration,averageViewPercentage,shares,subscribersGained', sort: '-views', maxResults: 200,
      });
      const cols = (res.data.columnHeaders ?? []).map((c) => c.name);
      for (const line of res.data.rows ?? []) {
        const get = (k: string) => Number(line[cols.indexOf(k)]);
        const r = byId.get(String(line[0]));
        if (!r) continue;
        r.avgViewSeconds = get('averageViewDuration');
        r.avgViewPercent = Math.round(get('averageViewPercentage') * 10) / 10;
        r.shares = get('shares');
        r.subscribersGained = get('subscribersGained');
        r.views ??= get('views');
      }
    }
  } catch (e) {
    problems.push(`YouTube retention: ${errText(e)}. Enable the YouTube Analytics API in the Google Cloud project, then run \`npm run youtube-auth\` again and update YT_REFRESH_TOKEN.`);
  }
}

export async function instagramStats(rows: Row[], problems: string[]) {
  const userId = process.env.IG_USER_ID, token = process.env.IG_ACCESS_TOKEN;
  if (!userId || !token || !rows.some((r) => r.instagram)) return;
  const host = token.startsWith('IG') ? 'graph.instagram.com' : 'graph.facebook.com';
  const version = process.env.IG_API_VERSION ?? (host === 'graph.facebook.com' ? 'v23.0' : '');
  const get = async (p: string, params: Record<string, string>) => {
    const res = await fetch(`https://${host}${version ? '/' + version : ''}/${p}?${new URLSearchParams({ ...params, access_token: token })}`);
    const body = (await res.json()) as any;
    if (!res.ok || body.error) throw new Error(body.error?.message ?? JSON.stringify(body));
    return body;
  };
  const byKey = new Map(rows.filter((r) => igKey(r.instagram)).map((r) => [igKey(r.instagram)!, r]));
  try {
    const media = await get(`${userId}/media`, { fields: 'id,permalink,like_count,comments_count', limit: '100' });
    let insightsError = '';
    for (const m of media.data ?? []) {
      const r = byKey.get(igKey(m.permalink) ?? '');
      if (!r) continue;
      r.ig = { likes: m.like_count, comments: m.comments_count };
      if (insightsError) continue;
      try {
        // The Reels-only metrics (skip rate, watch time) are newer; fall back to the basic four if they are refused.
        const ins = await get(`${m.id}/insights`, { metric: 'views,reach,shares,saved,ig_reels_avg_watch_time,reels_skip_rate' })
          .catch(() => get(`${m.id}/insights`, { metric: 'views,reach,shares,saved' }));
        const val = (x: any) => x.values?.[0]?.value ?? x.total_value?.value;
        for (const x of ins.data ?? []) {
          if (x.name === 'ig_reels_avg_watch_time') r.ig.avgWatchSeconds = Math.round(val(x) / 100) / 10;
          else if (x.name === 'reels_skip_rate') r.ig.skipRate = val(x);
          else (r.ig as Record<string, number>)[x.name] = val(x);
        }
      } catch (e) { insightsError = (e as Error).message; }
    }
    if (insightsError) problems.push(`Instagram views and shares: ${insightsError} (the token needs the insights permission; likes and comments still work).`);
  } catch (e) {
    problems.push(`Instagram: ${(e as Error).message}`);
  }
}

const median = (a: number[]) => {
  if (!a.length) return undefined;
  const s = [...a].sort((x, y) => x - y);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const mean = (a: number[]) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : undefined);
const nums = (rows: Row[], f: (r: Row) => number | undefined) => rows.map(f).filter((x): x is number => typeof x === 'number' && Number.isFinite(x));

export type Group = { group: string; shorts: number; medianViews?: number; avgViewPercent?: number; subscribersGained: number };
export function groupBy(rows: Row[], key: (r: Row) => string | undefined): Group[] {
  const m = new Map<string, Row[]>();
  for (const r of rows) { const k = key(r); if (k) m.set(k, [...(m.get(k) ?? []), r]); }
  return [...m].map(([group, rs]) => ({
    group, shorts: rs.length, medianViews: median(nums(rs, (r) => r.views)), avgViewPercent: mean(nums(rs, (r) => r.avgViewPercent)),
    subscribersGained: nums(rs, (r) => r.subscribersGained).reduce((a, b) => a + b, 0),
  })).sort((a, b) => (b.medianViews ?? -1) - (a.medianViews ?? -1));
}
const hookBand = (s?: number) => (s == null ? undefined : s >= 55 ? '55+' : s >= 40 ? '40-54' : 'under 40');

// Plain-language takeaways, only where there are enough shorts to say anything (3 per group).
export function takeaways(rows: Row[], groups: Record<string, Group[]>): string[] {
  const out: string[] = [];
  const seen = rows.filter((r) => r.views != null && (r.ageDays ?? 0) >= 2);
  if (seen.length < 6) return [`Only ${seen.length} shorts are 2+ days old with views. Too early to change course; keep the mix in WRITING.md.`];
  for (const [name, g] of Object.entries(groups)) {
    const ok = g.filter((x) => x.shorts >= 3 && x.medianViews != null);
    if (ok.length >= 2) {
      const best = ok[0], worst = ok[ok.length - 1];
      if (best.medianViews! >= 1.5 * Math.max(1, worst.medianViews!)) out.push(`By ${name}: "${best.group}" has a median of ${best.medianViews} views over ${best.shorts} shorts, "${worst.group}" ${worst.medianViews} over ${worst.shorts}. Lean toward ${best.group}, but keep variety.`);
    }
  }
  const ret = nums(seen, (r) => r.avgViewPercent);
  if (ret.length >= 6) {
    const m = mean(ret)!;
    out.push(m < 70
      ? `Average viewed is ${m}% of each short. Shorts that hold under ~70% rarely get pushed: tighten hooks and cut the slowest beat (shorter scripts).`
      : `Average viewed is ${m}%, which is healthy. The lever is packaging (titles, first-frame text) and topics, not pacing.`);
  }
  return out.length ? out : ['No clear winner by kind, style or hook score yet. Keep the mix in WRITING.md.'];
}

export function report(rows: Row[], problems: string[]) {
  const groups = {
    kind: groupBy(rows, (r) => r.kind), style: groupBy(rows, (r) => r.style), series: groupBy(rows, (r) => r.series),
    'hook score': groupBy(rows, (r) => hookBand(r.hookScore)),
  };
  const ranked = rows.filter((r) => r.views != null).sort((a, b) => b.views! - a.views!);
  const brief = (r: Row) => ({ topic: r.topic, title: r.title, kind: r.kind, style: r.style, hookScore: r.hookScore, views: r.views, avgViewPercent: r.avgViewPercent, ageDays: r.ageDays, youtube: r.youtube });
  return {
    updatedAt: new Date().toISOString(), problems, takeaways: takeaways(rows, groups), groups,
    top: ranked.slice(0, 5).map(brief), bottom: ranked.length > 5 ? ranked.slice(-5).reverse().map(brief) : [],
    shorts: rows,
  };
}

export function markdown(r: ReturnType<typeof report>): string {
  const fmt = (v: unknown) => (v == null ? '-' : String(v));
  const table = (g: Group[]) => ['| | Shorts | Median views | Avg viewed % | Subs gained |', '|---|---|---|---|---|',
    ...g.map((x) => `| ${x.group} | ${x.shorts} | ${fmt(x.medianViews)} | ${fmt(x.avgViewPercent)} | ${x.subscribersGained} |`)].join('\n');
  const list = (rows: typeof r.top) => rows.map((x) => `- ${fmt(x.views)} views, ${fmt(x.avgViewPercent)}% viewed, ${fmt(x.ageDays)} days: ${x.title ?? x.topic} (${x.kind ?? '?'}, ${x.style ?? '?'}${x.hookScore != null ? `, hook ${x.hookScore}` : ''})`).join('\n');
  return [
    `# How the shorts are doing`, '', `Updated ${r.updatedAt.slice(0, 16).replace('T', ' ')} UTC.`, '',
    ...(r.problems.length ? ['## Missing data', '', ...r.problems.map((p) => `- ${p}`), ''] : []),
    '## Takeaways for the writer', '', ...r.takeaways.map((t) => `- ${t}`), '',
    '## Best', '', list(r.top) || '- none yet', '', '## Worst', '', list(r.bottom) || '- none yet', '',
    ...Object.entries(r.groups).filter(([, g]) => g.length).flatMap(([k, g]) => [`## By ${k}`, '', table(g), '']),
  ].join('\n');
}

export function rowsFromHistory(history: HistoryEntry[], now = Date.now()): Row[] {
  return history.filter((h) => h.youtube || h.instagram).map((h) => ({
    id: h.id, topic: h.topic, title: h.title, kind: h.kind, style: h.style, series: h.series, hookScore: h.hookScore, titleScore: h.titleScore,
    publishedAt: h.publishedAt, youtube: h.youtube, instagram: h.instagram, seconds: h.seconds, experiment: h.experiment,
    ageDays: h.publishedAt ? Math.round(((now - Date.parse(h.publishedAt)) / 864e5) * 10) / 10 : undefined,
  }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = path.resolve(process.argv[2] || 'output/stats');
  const rows = rowsFromHistory(await readHistory());
  const problems: string[] = [];
  await youtubeStats(rows, problems);
  await instagramStats(rows, problems);
  for (const r of rows) if (r.publishedAt) r.ageDays = Math.round(((Date.now() - Date.parse(r.publishedAt)) / 864e5) * 10) / 10;
  const rep = report(rows, problems);
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, 'performance.json'), JSON.stringify(rep, null, 2));
  await writeFile(path.join(out, 'performance.md'), markdown(rep));
  console.log(markdown(rep));
}
