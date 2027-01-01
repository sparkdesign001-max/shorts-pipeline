// Tower races: a data race told by the picture alone. One still camera shows every item as a real-looking tower whose
// height is its number; the years run, the towers grow and sink, and there is music but no voice. Two steps around the
// Blender render (animate/realistic/race.py, spread over GitHub runners like the other realistic reels):
//   writeRaceScene  before it: every tower's height on every frame
//   makeTowerRace   after it: labels, year and timeline over the frames (animate/tower-race), plus music
// If too many frames are missing, the older chart (animate/data-race) is drawn on the same clock, so a post is never lost.
import { readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { launchBrowser, renderClip, stopServer } from './animate/clip.js';
import { makeMusicAndSfx } from './animate/audio.js';
import { pickMusic, type MusicCredit } from './animate/music.js';
import { bridge } from './animate/realistic.js';
import type { DataRacePlan } from './datarace.js';
import { readdir } from 'node:fs/promises';

export const FPS = 30;
const START = 0.8, HOLD = 3.2, RUN = 28, SLOWEST = 1.6;   // seconds: before the clock starts, after it stops, the longest run, the most a year may take
export const COLUMNS = ['coal', 'gas', 'hydro', 'nuclear', 'oil', 'wind', 'solar'] as const;
const Parts = z.array(z.object({ kind: z.string() }).passthrough()).min(1).max(40);
const Custom = z.object({
  // One of the ready-made towers, or `stack`: the parts of one piece, repeated all the way down.
  column: z.enum(COLUMNS).optional(),
  stack: Parts.optional(), height: z.number().min(0.12).max(3).optional(), turn: z.number().optional(),
  // What stands on the tower: parts, or an emoji flag on a pole.
  top: Parts.optional(), flag: z.string().max(16).optional(),
}).strict().refine((l) => Object.keys(l).length > 0, 'an empty look');
export const Look = z.union([z.enum(COLUMNS), Custom]);
type Item = { icon: string; look?: z.infer<typeof Look> };
const isFlag = (s: string) => /^\p{Regional_Indicator}{2}$/u.test(s);
// Drawn icons have their own tower and a country gets its flag; anything else has to be described.
export const defaultLook = (it: Item) => it.look ?? ((COLUMNS as readonly string[]).includes(it.icon) ? it.icon as (typeof COLUMNS)[number] : isFlag(it.icon) ? { flag: it.icon } : null);
export const isTowerRace = (p: { lines?: unknown[] }) => !p.lines?.length;

// About 32 seconds however many years there are; few years take their time but never crawl.
export function raceClock(years: number[]) {
  const span = years.at(-1)! - years[0], per = Math.min(SLOWEST, RUN / span), frames = Math.round((START + per * span + HOLD) * FPS);
  return { per, frames, seconds: frames / FPS, year: (t: number) => Math.min(years.at(-1)!, Math.max(years[0], years[0] + (t - START) / per)) };
}

// A smooth curve through the yearly numbers that never overshoots them (monotone cubic), so each year shows its real number.
export function curve(years: number[], values: (number | null)[]) {
  const X: number[] = [], V: number[] = []; values.forEach((v, i) => { if (v != null) { X.push(years[i]); V.push(v); } });
  const n = X.length, d = X.slice(1).map((x, i) => (V[i + 1] - V[i]) / (x - X[i]));
  const m = X.map((_, i) => (i === 0 ? d[0] ?? 0 : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (y: number): number | null => {
    if (y < X[0]) return null;
    if (y >= X[n - 1]) return V[n - 1];
    let i = 0; while (X[i + 1] <= y) i++;
    const h = X[i + 1] - X[i], u = (y - X[i]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * V[i] + (u3 - 2 * u2 + u) * h * m[i] + (3 * u2 - 2 * u3) * V[i + 1] + (u3 - u2) * h * m[i + 1];
  };
}

// Every item's number on every frame. Before an item has data its tower waits under the slab: -1, then rising to 0 in the
// last second before its first number, and growing to that number from there.
const RISE = 0.6, GROW = 0.5;
export function raceFrames(plan: Pick<DataRacePlan, 'years' | 'items'>) {
  const c = raceClock(plan.years);
  const items = plan.items.map((it) => {
    const f = curve(plan.years, it.values), k = it.values.findIndex((v) => v != null), first = it.values[k] as number;
    return { f, first, at: k ? START + c.per * (plan.years[k] - plan.years[0]) : -1 };
  });
  const ease = (u: number) => u * u * (3 - 2 * u), clamp = (u: number) => Math.min(1, Math.max(0, u));
  const year: number[] = [], values: number[][] = [];
  for (let n = 0; n < c.frames; n++) {
    const t = n / FPS, y = c.year(t); year.push(y);
    values.push(items.map((q) => {
      if (q.at < 0 || t >= q.at) return q.f(y) ?? q.first;
      const g = clamp((t - q.at + GROW) / GROW);
      return g > 0 ? q.first * ease(g) : ease(clamp((t - q.at + GROW + RISE) / RISE)) - 1;
    }));
  }
  return { ...c, years: year, values, max: Math.max(...values.flat()) };
}

export async function writeRaceScene(file: string, plan: DataRacePlan): Promise<number> {
  const r = raceFrames(plan), round = (v: number) => Number(v.toPrecision(7));
  await writeFile(file, JSON.stringify({ race: { fps: FPS, frames: r.frames, max: r.max, items: plan.items.map((i) => ({ id: i.id, color: i.color, look: defaultLook(i) })), values: r.values.map((v) => v.map(round)) } }));
  return r.frames;
}

// The finished pictures, or null when too much is missing.
export async function racePhotos(dir: string | undefined, frames: number): Promise<{ base: string; urls: string[]; info: Record<string, unknown> } | null> {
  if (!dir) return null;
  const files = await readdir(dir).catch(() => [] as string[]), have = new Set<number>();
  for (const f of files) { const m = f.match(/^00-(\d+)\.jpg$/); if (m) have.add(Number(m[1])); }
  const pick = bridge(have, frames);
  const info = await readFile(path.join(dir, 'race-info.json'), 'utf8').then((s) => JSON.parse(s) as Record<string, unknown>).catch(() => null);
  const base = ['01-0000.jpg', '02-0000.jpg'].find((f) => files.includes(f));   // the whole first picture, or its spare
  if (!pick || !info || !base) { console.warn(`Tower race: ${have.size} of ${frames} frames${info ? '' : ', no label positions'}. Making the older chart instead.`); return null; }
  if (have.size < frames) console.log(`Tower race: ${have.size} of ${frames} frames, bridging the rest.`);
  return { base: `/photo/${base}`, urls: pick.map((f) => `/photo/00-${String(f).padStart(4, '0')}.jpg`), info };
}

const run = (args: string[]) => new Promise<void>((res, rej) => {
  const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
  p.on('error', rej); p.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`))));
});

export async function makeTowerRace(o: { dir: string; plan: DataRacePlan; seed: number }): Promise<{ file: string; seconds: number; music: MusicCredit | null; realistic: boolean }> {
  const work = path.join(o.dir, 'shots'), r = raceFrames(o.plan), { seconds, frames } = r, last = o.plan.years.at(-1)!;
  const photos = await racePhotos(process.env.REALISTIC_FRAMES, frames);
  const { heading, subtitle, scale, unit, prefix, suffix, decimals, items, years, total, shareLabel, credit } = o.plan;
  const style = photos ? 'tower-race' : 'data-race';
  const spec: Record<string, unknown> = photos
    ? { heading, subtitle, prefix, suffix, decimals, credit, span: [years[0], last], items: items.map(({ id, name, color }) => ({ id, name, color })), fps: FPS, years: r.years, values: r.values, ...photos }
    : { heading, subtitle, watch: '', scale, unit, prefix, suffix, decimals, items, years, total, shareLabel, credit, words: [],
        lines: [{ year: years[0], start: 0, end: START, focus: [], tags: [] }, { year: last, start: START, end: seconds - HOLD, arrive: 1, focus: [], tags: [] }] };
  await writeFile(path.join(o.dir, 'race.json'), JSON.stringify(spec));

  const n = Math.max(1, Math.min(4, Number(process.env.RENDER_WORKERS || os.cpus().length))), edge = Array.from({ length: n + 1 }, (_, i) => Math.round((frames * i) / n));
  const chunks = edge.slice(1).map((_, i) => path.join(work, `race-${i}.mp4`)), browser = await launchBrowser();
  try {
    await Promise.all(chunks.map((out, i) => renderClip(browser, style as never, { ...spec, t0: edge[i] / FPS, duration: (edge[i + 1] - edge[i]) / FPS }, out, { maxSeconds: Number(process.env.SHOT_TIME_LIMIT || 1500) })));
  } finally { await browser.close(); stopServer(); }
  const list = path.join(work, 'race.txt');
  await writeFile(list, chunks.map((c) => `file '${path.basename(c)}'`).join('\n'));

  const music = path.join(work, 'music.wav');
  let credit2 = await pickMusic({ seconds, seed: o.seed, out: music, loop: true }).catch(() => null);
  if (!credit2) credit2 = await makeMusicAndSfx({ seconds, cuts: [], seed: o.seed, musicFile: music, sfxFile: path.join(work, 'sfx.wav') });
  const file = path.join(o.dir, 'video.mp4');
  await run(['-f', 'concat', '-safe', '0', '-i', list, '-i', music, '-map', '0:v', '-map', '1:a', '-af', `aresample=48000,loudnorm=I=-14:TP=-1.5:LRA=9,afade=t=in:d=0.15,afade=t=out:st=${(seconds - 1.6).toFixed(2)}:d=1.6`,
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-t', seconds.toFixed(3), '-movflags', '+faststart', file]);
  return { file, seconds, music: credit2, realistic: !!photos };
}
