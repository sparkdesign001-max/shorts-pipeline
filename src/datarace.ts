// Data race reels: one chart that changes shape year by year (animate/data-race), with a voiceover that says what to
// watch. The plan carries real yearly numbers (npm run race-data) and the year each spoken line should reach.
// A plan without lines is a tower race, the look Thejas picked for all of them (2026-12-30): one still camera, a row of
// real-looking towers rendered in Blender (animate/realistic/race.py), music and no voice. See src/towerrace.ts.
import { mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { launchBrowser, renderClip, stopServer } from './animate/clip.js';
import { makeMusicAndSfx } from './animate/audio.js';
import type { MusicCredit } from './animate/music.js';
import { Look, defaultLook, isTowerRace, makeTowerRace, raceClock } from './towerrace.js';
import { synthesize, type Segment } from './voice.js';

const LINE_GAP = 0.28;
const START = 0.3;
const TAIL = 1.6;
const BUILTIN = ['coal', 'gas', 'hydro', 'nuclear', 'oil', 'wind', 'solar'];

const Tag = z.object({
  item: z.string(),
  // A plain callout ("2011: Fukushima"), or "passes" for an overtake: checked against the numbers, text written for you.
  text: z.string().max(40).optional(),
  passes: z.union([z.string(), z.array(z.string()).min(1).max(3)]).optional(),
  // The year it shows (required with passes); without it, it shows partway through the line.
  year: z.number().int().optional(),
});
const Line = z.object({
  text: z.string().min(5),
  // The year on the clock when this line ends. Same as the line before = the chart holds still.
  year: z.number().int(),
  focus: z.array(z.string()).max(4).default([]),
  tags: z.array(Tag).max(2).default([]),
});
const YearList = z.array(z.number().nonnegative().nullable());

export const DataRaceSchema = z.object({
  kind: z.literal('data-race'),
  series: z.string().default('Data Race'),
  topic: z.string().min(2),
  title: z.string().min(5).max(100),
  heading: z.string().min(5).max(34),
  subtitle: z.string().min(5).max(70),
  // The bubble over the last item in the first seconds. Empty for none.
  watch: z.string().max(22).default('Watch this one'),
  scale: z.enum(['sqrt', 'linear']).default('sqrt'),
  // The unit in a word or two ("TWh"), shown after No. 1's number when there is no total.
  unit: z.string().max(14).default(''),
  prefix: z.string().max(4).default(''), suffix: z.string().max(6).default(''), decimals: z.number().int().min(0).max(2).default(0),
  items: z.array(z.object({
    id: z.string(), name: z.string().min(2).max(16),
    icon: z.string().min(1).max(16),
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    // Tower races: what this item's tower is made of (src/towerrace.ts).
    look: Look.optional(),
    values: YearList,
  })).min(5).max(8),
  years: z.array(z.number().int()).min(5),
  // The whole that the items are part of, for "33% of all electricity" under No. 1.
  total: z.array(z.number().positive()).optional(),
  shareLabel: z.string().max(26).optional(),
  credit: z.string().min(3).max(60),
  // None = a tower race with music only. With lines (5 to 12) it is the older voiced chart.
  lines: z.array(Line).max(12).default([]),
  voice: z.string().default('am_michael'),
  description: z.string().min(10),
  hashtags: z.array(z.string().regex(/^#\S+$/)).min(1).max(8),
  tags: z.array(z.string().min(2).max(30)).max(15).refine((t) => t.join(',').length <= 450, 'tags: under 450 characters in all').optional(),
  searchQueries: z.array(z.string().min(3)).max(3).optional(),
  hookScore: z.number().min(0).max(100).optional(),
  titleScore: z.number().min(0).max(100).optional(),
  experiment: z.string().max(60).optional(),
  sources: z.array(z.object({ title: z.string().default(''), url: z.string().url() })).min(1),
}).superRefine((p, ctx) => {
  const bad = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
  const ids = p.items.map((i) => i.id);
  if (new Set(ids).size !== ids.length) bad(['items'], 'every item needs its own id');
  if (p.years.some((y, i) => i && y <= p.years[i - 1])) { bad(['years'], 'years must go up'); return; }
  p.items.forEach((it, i) => {
    if (it.values.length !== p.years.length) bad(['items', i, 'values'], `needs one value per year (${p.years.length}), got ${it.values.length}`);
    if (it.values.at(-1) == null) bad(['items', i, 'values'], 'the last year needs a number');
    if (/^[a-z]/i.test(it.icon) && !BUILTIN.includes(it.icon)) bad(['items', i, 'icon'], `use an emoji or one of ${BUILTIN.join(', ')}`);
  });
  if (p.total && p.total.length !== p.years.length) bad(['total'], 'needs one value per year');
  if (p.total && !p.shareLabel) bad(['shareLabel'], 'needed with total, e.g. "of all electricity"');
  const first = p.years[0], last = p.years.at(-1)!;
  let prev = first;
  p.lines.forEach((l, i) => {
    if (l.year < prev || l.year > last) bad(['lines', i, 'year'], `must be between ${prev} (the line before) and ${last}`);
    prev = Math.max(prev, l.year);
    for (const f of l.focus) if (!ids.includes(f)) bad(['lines', i, 'focus'], `no item "${f}"`);
    l.tags.forEach((g, j) => {
      const at = ['lines', i, 'tags', j];
      const me = p.items.find((q) => q.id === g.item);
      if (!me) { bad(at, `no item "${g.item}"`); return; }
      if (!g.text === !g.passes) bad(at, 'give either text or passes');
      if (g.year != null && (g.year < (i ? p.lines[i - 1].year : first) || g.year > l.year)) bad(at, `year must fall inside this line (${i ? p.lines[i - 1].year : first} to ${l.year})`);
      if (!g.passes) return;
      const k = p.years.indexOf(g.year ?? NaN);
      if (k < 1) { bad(at, 'passes needs a year from the years list (after the first)'); return; }
      // The overtake has to be in the numbers: ahead of all of them that year, and not yet the year before.
      const others = [g.passes].flat().map((o) => p.items.find((q) => q.id === o));
      if (others.some((o) => !o)) { bad(at, 'passes: no such item'); return; }
      const v = (vals: (number | null)[], y: number) => vals[y] ?? -1;
      if (!others.every((o) => v(me.values, k) > v(o!.values, k))) bad(at, `the numbers don't show ${me.name} ahead of ${others.map((o) => o!.name).join(' and ')} in ${g.year}`);
      else if (others.every((o) => v(me.values, k - 1) > v(o!.values, k - 1))) bad(at, `${me.name} was already ahead in ${p.years[k - 1]}`);
    });
  });
  if (!p.lines.length) {
    p.items.forEach((it, i) => { if (!defaultLook(it)) bad(['items', i, 'look'], 'a race without lines needs a look for every item (animate/data-race/SKILL.md)'); });
    if (raceClock(p.years).seconds < 14) bad(['years'], 'too few years for a race without lines: at least 7 years from first to last');
    return;
  }
  if (p.lines.length < 5) bad(['lines'], 'give 5 to 12 lines, or none for a race with music only');
  if (p.lines.at(-1)!.year !== last) bad(['lines'], `the last line must reach ${last}`);
  const words = p.lines.map((l) => l.text).join(' ').split(/\s+/).length;
  if (words < 50 || words > 150) bad(['lines'], `spoken words should be 50-150, got ${words}`);
});
export type DataRacePlan = z.infer<typeof DataRaceSchema>;

// Up to about 14 letters per caption, never running over the end of a sentence.
export function captionChunks(segs: { words: Segment['words']; start: number }[]): [string, number, number][] {
  const out: [string, number, number][] = [];
  for (const s of segs) {
    let cur: [string, number, number] | null = null;
    for (const w of s.words) {
      if (cur && cur[0].length + w.word.length < 15 && !/[.,?!]$/.test(cur[0])) { cur[0] += ` ${w.word}`; cur[2] = s.start + w.end; }
      else { cur = [w.word, s.start + w.start, s.start + w.end]; out.push(cur); }
    }
  }
  return out.map(([t, a, b]) => [t.replace(/[.,]+$/, ''), a, b]);
}

// The template's spec: the plan plus when each line is said.
export function raceSpec(plan: DataRacePlan, segs: Pick<Segment, 'seconds' | 'words'>[]) {
  let t = START;
  const starts = segs.map((s, i) => { const a = t; t += s.seconds + LINE_GAP + (plan.lines[i].tags.length ? 0.2 : 0); return a; });
  const name = (id: string) => plan.items.find((i) => i.id === id)!.name;
  const lines = plan.lines.map((l, i) => ({
    year: l.year, focus: l.focus, start: starts[i], end: starts[i] + segs[i].seconds,
    tags: l.tags.map((g) => ({ item: g.item, year: g.year, text: g.text ?? `${name(g.item)} passes ${[g.passes!].flat().map(name).join(' and ')}` })),
  }));
  const seconds = Math.ceil((lines.at(-1)!.end + TAIL) * 30) / 30;
  const { heading, subtitle, watch, scale, unit, prefix, suffix, decimals, items, years, total, shareLabel, credit } = plan;
  return { starts, seconds, spec: { heading, subtitle, watch, scale, unit, prefix, suffix, decimals, items, years, total, shareLabel, credit, lines,
    words: captionChunks(segs.map((s, i) => ({ words: s.words, start: starts[i] }))) } };
}

const run = (args: string[]) => new Promise<void>((res, rej) => {
  const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
  p.on('error', rej); p.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`))));
});

export async function makeDataRace(o: { dir: string; plan: DataRacePlan; seed: number }): Promise<{ file: string; seconds: number; music: MusicCredit | null; realistic?: boolean }> {
  const work = path.join(o.dir, 'shots'); await mkdir(work, { recursive: true });
  if (isTowerRace(o.plan)) return makeTowerRace(o);
  const before = process.env.KOKORO_VOICE;
  process.env.KOKORO_VOICE = o.plan.voice;
  let segs: Segment[];
  try { segs = await synthesize(o.plan.lines.map((l) => l.text), o.dir); }
  finally { if (before == null) delete process.env.KOKORO_VOICE; else process.env.KOKORO_VOICE = before; }
  const { starts, seconds, spec } = raceSpec(o.plan, segs);
  await writeFile(path.join(o.dir, 'race.json'), JSON.stringify(spec, null, 2));

  // One picture for the whole reel, drawn in chunks side by side.
  const n = Math.max(1, Math.min(4, Number(process.env.RENDER_WORKERS || os.cpus().length)));
  const frames = Math.round(seconds * 30), edge = Array.from({ length: n + 1 }, (_, i) => Math.round((frames * i) / n));
  const chunks = edge.slice(1).map((_, i) => path.join(work, `race-${i}.mp4`));
  const browser = await launchBrowser();
  let cues: number[] = [];
  try {
    await Promise.all(chunks.map(async (out, i) => {
      const r = await renderClip(browser, 'data-race' as never, { ...spec, t0: edge[i] / 30, duration: (edge[i + 1] - edge[i]) / 30 }, out, { maxSeconds: Number(process.env.SHOT_TIME_LIMIT || 1500) });
      if (!i) cues = r.events.map((e) => e.t);
    }));
  } finally { await browser.close(); stopServer(); }
  const list = path.join(work, 'race.txt');
  await writeFile(list, chunks.map((c) => `file '${path.basename(c)}'`).join('\n'));

  const music = path.join(work, 'music.wav'), sfx = path.join(work, 'sfx.wav');
  const credit = await makeMusicAndSfx({ seconds, cuts: cues, seed: o.seed, musicFile: music, sfxFile: sfx });
  const file = path.join(o.dir, 'video.mp4'), v = segs.length;
  await run(['-f', 'concat', '-safe', '0', '-i', list, ...segs.flatMap((s) => ['-i', path.join(o.dir, s.file)]), '-i', music, '-i', sfx, '-filter_complex', [
    ...segs.map((_, i) => `[${i + 1}:a]aresample=48000,adelay=${Math.round(starts[i] * 1000)}:all=1[v${i}]`),
    `${segs.map((_, i) => `[v${i}]`).join('')}amix=inputs=${v}:duration=longest:normalize=0,highpass=f=80,apad,asplit=2[vo][key]`,
    `[${v + 1}:a]aresample=48000,volume=0.35[mu]`, '[mu][key]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=350[duck]',
    `[${v + 2}:a]aresample=48000,volume=0.6[fx]`,
    `[vo][duck][fx]amix=inputs=3:duration=first:normalize=0,atrim=0:${seconds.toFixed(3)},alimiter=limit=0.85,loudnorm=I=-14:TP=-1.5:LRA=9,afade=t=out:st=${(seconds - 0.5).toFixed(2)}:d=0.5[a]`,
  ].join(';'), '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', seconds.toFixed(3), '-movflags', '+faststart', file]);
  return { file, seconds, music: credit };
}
