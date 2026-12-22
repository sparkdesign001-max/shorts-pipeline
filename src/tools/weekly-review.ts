// The weekly quality review: which hooks, topics, styles, pacing and visuals are working, and which aren't.
// Every Sunday the Weekly review workflow runs this. It reads the posted shorts of the last 4 weeks (state/history.json),
// their YouTube and Instagram numbers (the same fetchers as the daily stats.ts) and the plan each was made from (the
// closed `made` queue issues), gives every settled short a 0-100 score, and compares groups of shorts that share a
// choice: hook type, hook length, kind, series, style, length, speaking pace, camera moves, posting time.
// It writes weekly-review.json and weekly-review.md. The workflow opens them as a `weekly-review` issue, then the
// weekly Claude review adds a "Lessons for the writer" comment that plans/WRITING.md tells the writer to follow.
//   npx tsx src/tools/weekly-review.ts <out dir> [previous weekly-review.json]
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { readHistory } from '../history.js';
import { instagramStats, rowsFromHistory, youtubeStats, type Row } from './stats.js';

const repo = process.env.GITHUB_REPOSITORY || 'sparkdesign001-max/shorts-pipeline';
const WINDOW_DAYS = 28, SETTLED_HOURS = 48, MIN_GROUP = 3, CLEAR_GAP = 15;

// What the writer chose for a short, read from its plan.
export type Features = {
  hook?: string; hookType?: string; hookWords?: number; beats?: number; words?: number; wordsPerSecond?: number;
  camsPerShot?: number; shots?: number; scene?: string;
};
export type Scored = Row & Features & {
  reach?: number; retention?: number; engagement?: number; score?: number; slot?: string;
  parts: { reach?: number; retention?: number; engagement?: number };
};

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const round = (x: number, d = 1) => Math.round(x * 10 ** d) / 10 ** d;
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : undefined; };
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : undefined);

// A rough label for the hook's opening move, so groups of hooks can be compared.
export function hookType(hook: string): string {
  const h = hook.trim().toLowerCase();
  if (/\?/.test(h.split(/[.!]/)[0]) || /^(why|how|what|who|when|where|ever|can|do|does|is|are|would)\b/.test(h)) return 'question';
  if (/\b(myth|wrong|actually|not what|lie|secret|nobody|no one|most people)\b/.test(h)) return 'surprise or myth';
  if (/\d/.test(h)) return 'number or fact';
  if (/\b(you|your)\b/.test(h)) return 'talks to "you"';
  return 'plain statement';
}

export function featuresFromPlan(plan: any, seconds?: number): Features {
  if (!plan || typeof plan !== 'object') return {};
  // a data race: one spoken line list instead of hook, beats and cta
  if (plan.kind === 'data-race' && Array.isArray(plan.lines)) plan = { hook: plan.lines[0]?.text, beats: plan.lines.slice(1, -1), cta: plan.lines.at(-1)?.text };
  if (!plan.hook) return { scene: plan.scene }; // a satisfying short: no voice
  const spoken = [plan.hook, ...(plan.beats ?? []).map((b: any) => b.text ?? ''), plan.cta ?? ''].join(' ');
  const shots: any[] = plan.shots ?? [];
  const cams = shots.map((s) => (Array.isArray(s.spec?.cams) ? s.spec.cams.length : 1));
  return {
    hook: plan.hook, hookType: hookType(plan.hook), hookWords: words(plan.hook), beats: plan.beats?.length,
    words: words(spoken), wordsPerSecond: seconds ? round(words(spoken) / seconds, 2) : undefined,
    shots: shots.length, camsPerShot: cams.length ? round(mean(cams)!, 2) : undefined,
  };
}

// Plans of made shorts, by topic (the queue issue's plan topic is the short's topic in history.json).
async function plansByTopic(): Promise<Map<string, any>> {
  const run = promisify(execFile);
  const out = new Map<string, any>();
  for (let page = 1; page <= 3; page++) {
    let list: { body: string | null; pull_request?: unknown }[];
    try {
      const { stdout } = await run('gh', ['api', `repos/${repo}/issues?labels=made&state=closed&sort=created&direction=desc&per_page=100&page=${page}`], { maxBuffer: 256 * 1024 * 1024 });
      list = JSON.parse(stdout);
    } catch (e) { console.error(`Could not read the made issues: ${(e as Error).message}`); break; }
    for (const i of list) {
      const m = i.body?.match(/```json\s*\n([\s\S]*?)\n```/);
      if (!m) continue;
      try { const p = JSON.parse(m[1]); if (p.topic && !out.has(p.topic)) out.set(p.topic, p); } catch { /* a broken plan was never made */ }
    }
    if (list.length < 100) break;
  }
  return out;
}

// Percentile of x among xs, 0-100.
const pct = (xs: number[], x: number) => (xs.length < 2 ? 50 : (xs.filter((v) => v < x).length + 0.5 * (xs.filter((v) => v === x).length - 1)) / (xs.length - 1) * 100);

// Score = 40% reach (views on both platforms), 40% retention (YouTube % viewed, Instagram watch time and 3-second
// skip rate), 20% engagement (likes, comments, shares and saves per view), each as a percentile among settled shorts.
export function score(rows: (Row & Features)[], now = Date.now()): Scored[] {
  const out: Scored[] = rows.map((r) => {
    const reach = (r.views ?? 0) + (r.ig?.views ?? 0) || undefined;
    const ret: number[] = [];
    if (r.avgViewPercent != null) ret.push(Math.min(r.avgViewPercent, 150) / 100);
    if (r.ig?.avgWatchSeconds != null && r.seconds) ret.push(Math.min(r.ig.avgWatchSeconds / r.seconds, 1.5));
    if (r.ig?.skipRate != null) ret.push(1 - r.ig.skipRate / 100);
    const acts = (r.likes ?? 0) + (r.comments ?? 0) + (r.shares ?? 0) + (r.ig?.likes ?? 0) + (r.ig?.comments ?? 0) + (r.ig?.shares ?? 0) + (r.ig?.saved ?? 0);
    const hour = r.publishedAt ? (new Date(r.publishedAt).getUTCHours() + 5.5) % 24 : undefined; // India time
    return {
      ...r, reach, retention: ret.length ? round(mean(ret)! * 100) : undefined, engagement: reach ? round((acts / reach) * 100, 2) : undefined,
      slot: hour == null ? undefined : hour < 6 ? 'night (0-6 IST)' : hour < 12 ? 'morning (6-12 IST)' : hour < 18 ? 'afternoon (12-18 IST)' : 'evening (18-24 IST)',
      parts: {},
    };
  });
  const settled = out.filter((r) => r.publishedAt && now - Date.parse(r.publishedAt) >= SETTLED_HOURS * 36e5 && r.reach != null);
  const W = { reach: 0.4, retention: 0.4, engagement: 0.2 } as const;
  for (const k of Object.keys(W) as (keyof typeof W)[]) {
    const xs = settled.map((r) => r[k]).filter((x): x is number => x != null);
    for (const r of settled) if (r[k] != null) r.parts[k] = round(pct(xs, r[k]!));
  }
  for (const r of settled) {
    const ks = (Object.keys(W) as (keyof typeof W)[]).filter((k) => r.parts[k] != null);
    const w = ks.reduce((a, k) => a + W[k], 0);
    if (w) r.score = Math.round(ks.reduce((a, k) => a + W[k] * r.parts[k]!, 0) / w);
  }
  return out;
}

const band = (x: number | undefined, cuts: [number, string][], last: string) => (x == null ? undefined : (cuts.find(([c]) => x < c)?.[1] ?? last));
export const DIMENSIONS: Record<string, (r: Scored) => string | undefined> = {
  'hook type': (r) => r.hookType,
  'hook length': (r) => band(r.hookWords, [[11, 'up to 10 words'], [16, '11-15 words']], '16+ words'),
  kind: (r) => r.kind,
  series: (r) => r.series || undefined,
  style: (r) => r.style,
  length: (r) => band(r.seconds, [[30, 'under 30 s'], [45, '30-44 s'], [60, '45-59 s']], '60 s+'),
  'speaking pace': (r) => band(r.wordsPerSecond, [[2.3, 'relaxed (<2.3 words/s)'], [2.8, 'medium (2.3-2.8)']], 'fast (2.8+ words/s)'),
  'camera moves per shot': (r) => (r.style === 'diorama' ? band(r.camsPerShot, [[1.5, 'one'], [2.5, 'about two']], 'three or more') : undefined),
  'posting time': (r) => r.slot,
  experiment: (r) => r.experiment ?? (r.publishedAt && r.kind !== 'satisfying' ? 'no experiment' : undefined),
};

export type Group = { name: string; shorts: number; score: number; medianViews?: number; retention?: number };
export function compare(rows: Scored[]) {
  const scored = rows.filter((r) => r.score != null);
  const groups: Record<string, Group[]> = {};
  const findings: string[] = [];
  for (const [dim, key] of Object.entries(DIMENSIONS)) {
    const m = new Map<string, Scored[]>();
    for (const r of scored) { const k = key(r); if (k) m.set(k, [...(m.get(k) ?? []), r]); }
    const g = [...m].map(([name, rs]) => ({
      name, shorts: rs.length, score: Math.round(mean(rs.map((r) => r.score!))!),
      medianViews: median(rs.map((r) => r.reach ?? 0)), retention: (() => { const x = rs.map((r) => r.retention).filter((v): v is number => v != null); return x.length ? round(mean(x)!) : undefined; })(),
    })).sort((a, b) => b.score - a.score);
    groups[dim] = g;
    const ok = g.filter((x) => x.shorts >= MIN_GROUP);
    if (ok.length >= 2 && ok[0].score - ok[ok.length - 1].score >= CLEAR_GAP) {
      const best = ok[0], worst = ok[ok.length - 1];
      findings.push(`**${dim}:** "${best.name}" scores ${best.score} (${best.shorts} shorts, median ${best.medianViews} views) vs "${worst.name}" ${worst.score} (${worst.shorts} shorts, median ${worst.medianViews} views).`);
    }
  }
  return { groups, findings };
}

export function buildReview(rows: Scored[], problems: string[], previous?: { thisWeek?: { medianViews?: number; retention?: number; medianScore?: number } }, now = Date.now()) {
  const { groups, findings } = compare(rows);
  const week = rows.filter((r) => r.publishedAt && now - Date.parse(r.publishedAt) < 7 * 864e5);
  const settledWeek = week.filter((r) => r.reach != null);
  const ret = settledWeek.map((r) => r.retention).filter((x): x is number => x != null);
  const thisWeek = {
    posted: week.length, medianViews: median(settledWeek.map((r) => r.reach!)), retention: ret.length ? round(mean(ret)!) : undefined,
    medianScore: median(week.map((r) => r.score).filter((x): x is number => x != null)),
    subscribersGained: week.reduce((a, r) => a + (r.subscribersGained ?? 0), 0),
  };
  const ranked = rows.filter((r) => r.score != null).sort((a, b) => b.score! - a.score!);
  const brief = (r: Scored) => ({
    id: r.id, title: r.title ?? r.topic, kind: r.kind, style: r.style, series: r.series, score: r.score, views: r.views, igViews: r.ig?.views,
    retention: r.retention, avgViewPercent: r.avgViewPercent, igSkipRate: r.ig?.skipRate, engagement: r.engagement, seconds: r.seconds,
    experiment: r.experiment, hook: r.hook, hookType: r.hookType, wordsPerSecond: r.wordsPerSecond, camsPerShot: r.camsPerShot, youtube: r.youtube, instagram: r.instagram,
  });
  const scoredCount = ranked.length;
  if (scoredCount < 6) findings.unshift(`Only ${scoredCount} shorts have settled numbers so far, so group comparisons are thin. Treat them as hints.`);
  return {
    updatedAt: new Date(now).toISOString(), windowDays: WINDOW_DAYS, problems, thisWeek, lastWeek: previous?.thisWeek,
    findings: findings.length ? findings : ['No choice clearly beats another yet (a gap of 15+ points over 3+ shorts each). Keep the mix.'],
    top: ranked.slice(0, 5).map(brief), bottom: ranked.length > 5 ? ranked.slice(-5).reverse().map(brief) : [],
    groups, shorts: rows.map(brief),
  };
}

export function reviewMarkdown(r: ReturnType<typeof buildReview>): string {
  const f = (v: unknown, s = '') => (v == null ? '–' : `${v}${s}`);
  const tw = r.thisWeek, lw = r.lastWeek;
  const delta = (a?: number, b?: number, s = '') => (a == null || b == null ? '' : ` (last week ${b}${s})`);
  const item = (x: (typeof r.top)[number]) => `- **${x.score}** · ${x.title} · ${x.kind ?? '?'}, ${x.style ?? '?'}${x.seconds ? `, ${Math.round(x.seconds)} s` : ''} · YT ${f(x.views)} views, ${f(x.avgViewPercent, '%')} viewed · IG ${f(x.igViews)} views, ${f(x.igSkipRate, '%')} skipped${x.hook ? `\n  Hook (${x.hookType}): "${x.hook}"` : ''}`;
  const table = (g: Group[]) => ['| | Shorts | Score | Median views | Retention |', '|---|---|---|---|---|', ...g.map((x) => `| ${x.name} | ${x.shorts} | ${x.score} | ${f(x.medianViews)} | ${f(x.retention, '%')} |`)].join('\n');
  return [
    `# Weekly reel review, week to ${r.updatedAt.slice(0, 10)}`, '',
    `**This week:** ${tw.posted} reels posted · median ${f(tw.medianViews)} views${delta(tw.medianViews, lw?.medianViews)} · retention ${f(tw.retention, '%')}${delta(tw.retention, lw?.retention, '%')} · median score ${f(tw.medianScore)}${delta(tw.medianScore, lw?.medianScore)} · ${tw.subscribersGained} YouTube subscribers gained.`, '',
    'Score is 0-100: 40% reach (views on both platforms), 40% retention (YouTube % viewed, Instagram watch time and 3-second skips), 20% engagement (likes, comments, shares, saves per view), ranked against every short of the last 4 weeks that is 2+ days old.', '',
    ...(r.problems.length ? ['## Missing data', '', ...r.problems.map((p) => `- ${p}`), ''] : []),
    '## What the numbers say', '', ...r.findings.map((x) => `- ${x}`), '',
    '## Best 5', '', ...(r.top.length ? r.top.map(item) : ['- none yet']), '',
    '## Weakest 5', '', ...(r.bottom.length ? r.bottom.map(item) : ['- none yet']), '',
    ...Object.entries(r.groups).filter(([, g]) => g.length).flatMap(([k, g]) => [`### By ${k}`, '', table(g), '']),
    '---', 'The weekly Claude review adds **Lessons for the writer** below. The writing task follows the newest one (plans/WRITING.md, step 1).',
  ].join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = path.resolve(process.argv[2] || 'output/weekly');
  const previous = process.argv[3] ? await readFile(process.argv[3], 'utf8').then(JSON.parse).catch(() => undefined) : undefined;
  const now = Date.now();
  const rows = rowsFromHistory(await readHistory(), now).filter((r) => r.publishedAt && now - Date.parse(r.publishedAt) < WINDOW_DAYS * 864e5);
  const problems: string[] = [];
  await youtubeStats(rows, problems);
  await instagramStats(rows, problems);
  const plans = await plansByTopic();
  for (const r of rows) r.experiment ??= plans.get(r.topic)?.experiment;
  if (!plans.size) problems.push('Could not read the plans of made shorts (hook, pace and camera comparisons are missing).');
  const withFeatures = rows.map((r) => ({ ...r, ...featuresFromPlan(plans.get(r.topic), r.seconds) }));
  const review = buildReview(score(withFeatures, now), problems, previous, now);
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, 'weekly-review.json'), JSON.stringify(review, null, 2));
  await writeFile(path.join(out, 'weekly-review.md'), reviewMarkdown(review));
  console.log(reviewMarkdown(review));
}
