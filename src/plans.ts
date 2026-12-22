// Daily plans written by the scheduled Claude task (see plans/WRITING.md): one JSON file per short with the
// script, the post text and one animation spec per spoken part. The pipeline voices and renders them.
//   npm run check-plan -- plans/2026-12-11/1-some-topic.json [more files]
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { STYLES } from './animate/clip.js';
import { SCENES } from './satisfying.js';
import { DataRaceSchema, type DataRacePlan } from './datarace.js';
import { scoreHook, formatScore } from './hookscore.js';
import { checkTitle, formatTitle, queryTest } from './titlelint.js';

const Spec = z.record(z.string(), z.unknown());
export const PlanSchema = z.object({
  // trend: today's news or a trending search. explainer: an evergreen "how does X work" short.
  kind: z.enum(['trend', 'explainer', 'other']).default('trend'),
  series: z.string().default(''),
  topic: z.string().min(2),
  title: z.string().min(5).max(100),
  hook: z.string().min(5),
  // The hook's score from npm run hookscore (yt-script's hook scorer), kept to compare against how shorts perform.
  hookScore: z.number().min(0).max(100).optional(),
  beats: z.array(z.object({ text: z.string().min(5) })).min(3).max(8),
  cta: z.string().min(3),
  description: z.string().min(10),
  hashtags: z.array(z.string().regex(/^#\S+$/)).min(1).max(8),
  // yt-seo: YouTube tags, for spellings and names people type (no "#"). Up to 15, under 500 characters in all.
  tags: z.array(z.string().min(2).max(30)).max(15).refine((t) => t.join(',').length <= 450, 'tags: under 450 characters in all').optional(),
  // yt-seo's query test: up to 3 searches this short should win. Their words belong in the title or description's first line.
  searchQueries: z.array(z.string().min(3)).max(3).optional(),
  // The title's score from npm run titlecheck (yt-package's title linter).
  titleScore: z.number().min(0).max(100).optional(),
  // The name of this week's experiment from the weekly review's "Lessons for the writer", if this short is one.
  experiment: z.string().max(60).optional(),
  sources: z.array(z.object({ title: z.string().default(''), url: z.string().url() })).min(1),
  style: z.enum(STYLES),
  why: z.string().default(''),
  // One shot per spoken part, in order: the hook, each beat, then the cta.
  shots: z.array(z.object({ style: z.enum(STYLES), spec: Spec })),
}).superRefine((p, ctx) => {
  const parts = p.beats.length + 2;
  if (p.shots.length !== parts) ctx.addIssue({ code: 'custom', path: ['shots'], message: `needs exactly ${parts} shots (hook + ${p.beats.length} beats + cta), got ${p.shots.length}` });
  const words = [p.hook, ...p.beats.map((b) => b.text), p.cta].join(' ').split(/\s+/).length;
  if (words < 50 || words > 150) ctx.addIssue({ code: 'custom', path: ['beats'], message: `spoken words should be 50-150, got ${words}` });
  p.shots.forEach((s, i) => {
    if (s.style === 'map-route') {
      const r = s.spec.route as { from?: string; to?: string } | undefined;
      if (!r?.from || !r?.to) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'route'], message: 'map-route needs route.from and route.to' });
    }
    if (s.style === 'graph' && !(Array.isArray(s.spec.data) && s.spec.data.length >= 2)) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'data'], message: 'graph needs at least 2 data points' });
    if (s.style === 'line-graph') {
      const v = s.spec.values;
      if (!(Array.isArray(v) && v.length >= 2 && v.every((x) => typeof x === 'number' && x >= 0))) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'values'], message: 'line-graph needs 2 or more numbers, all 0 or above' });
      const l = s.spec.labels;
      if (Array.isArray(l) && l.length && Array.isArray(v) && l.length !== v.length) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'labels'], message: 'line-graph labels: one per value, or leave them out' });
    }
    if ((s.style === 'line-tree' || s.style === 'line-steps') && !(Array.isArray(s.spec.lines) && s.spec.lines.length >= 1 && s.spec.lines.length <= 2)) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'lines'], message: `${s.style} needs 1 or 2 short lines` });
    if (s.style === 'diorama') {
      const first = p.shots.findIndex((x) => x.style === 'diorama') === i;
      const w = s.spec.world as { parts?: unknown[] } | undefined;
      if (first && !(w && Array.isArray(w.parts) && w.parts.length)) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'world'], message: 'the first diorama shot needs a world with parts (later shots reuse it)' });
      if (s.spec.cams != null && !Array.isArray(s.spec.cams)) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'cams'], message: 'cams must be a list of camera moves' });
    }
    if (s.style === 'paper-map') {
      const ok = (q: any) => q && typeof q.lat === 'number' && typeof q.lon === 'number' && Math.abs(q.lat) <= 90 && Math.abs(q.lon) <= 180;
      const places = s.spec.places, area = s.spec.area;
      if (places != null && !(Array.isArray(places) && places.length <= 3 && places.every(ok))) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'places'], message: 'paper-map places: 1 to 3 of {name, lat, lon}' });
      if (area != null && !ok(area)) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'area'], message: 'paper-map area needs lat and lon' });
      if (!(Array.isArray(places) && places.length) && area == null) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec'], message: 'paper-map needs places or an area' });
      const t = s.spec.title, hl = s.spec.highlight;
      if (!(Array.isArray(t) && t.length >= 1 && t.length <= 2)) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'title'], message: 'paper-map title: 1 or 2 short lines' });
      else if (hl && !t.some((l) => String(l).includes(String(hl)))) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'highlight'], message: 'paper-map highlight must be a piece of the title, as written' });
    }
    if (s.style === 'space-scale') {
      const it = s.spec.items;
      if (!(Array.isArray(it) && it.length >= 2 && it.length <= 7 && it.every((x: any) => x && x.name && typeof x.size === 'number' && x.size > 0))) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'items'], message: 'space-scale needs 2 to 7 items of {name, size > 0}' });
    }
    if (s.style === 'stick-figure' && !Array.isArray(s.spec.beats)) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'beats'], message: 'stick-figure needs beats' });
  });
});
export type Plan = z.infer<typeof PlanSchema>;

export async function loadPlan(file: string): Promise<Plan> {
  return PlanSchema.parse(JSON.parse(await readFile(file, 'utf8')));
}

// A satisfying / ASMR short: one scene, no voice, sound effects from the animation itself.
export const SatisfyingSchema = z.object({
  kind: z.literal('satisfying'),
  series: z.string().default('Oddly Satisfying'),
  topic: z.string().min(2),
  title: z.string().min(5).max(100),
  overlay: z.string().max(40).default(''),
  scene: z.enum(SCENES),
  seconds: z.number().min(8).max(25),
  spec: z.object({ palette: z.enum(['pastel', 'night', 'sunset', 'ocean']).default('pastel'), balls: z.number().int().min(1).max(3).optional(), seed: z.number().int().optional() }).default({ palette: 'pastel' }),
  description: z.string().min(10),
  hashtags: z.array(z.string().regex(/^#\S+$/)).min(1).max(8),
  // yt-seo: YouTube tags, for spellings and names people type (no "#"). Up to 15, under 500 characters in all.
  tags: z.array(z.string().min(2).max(30)).max(15).refine((t) => t.join(',').length <= 450, 'tags: under 450 characters in all').optional(),
  // yt-seo's query test: up to 3 searches this short should win. Their words belong in the title or description's first line.
  searchQueries: z.array(z.string().min(3)).max(3).optional(),
  // The title's score from npm run titlecheck (yt-package's title linter).
  titleScore: z.number().min(0).max(100).optional(),
  // The name of this week's experiment from the weekly review's "Lessons for the writer", if this short is one.
  experiment: z.string().max(60).optional(),
});
export type SatisfyingPlan = z.infer<typeof SatisfyingSchema>;

// A "You Built That" animal design reel: a ready-made 3D scene per animal (animate/animal-design/<animal>/).
// lines may reword the kit's script but keep its count and order (each shot is timed to a line); leave it out to use the kit's.
export const AnimalSchema = z.object({
  kind: z.literal('animal'),
  series: z.string().default('You Built That'),
  animal: z.string().regex(/^[a-z0-9-]+$/),
  topic: z.string().min(2),
  title: z.string().min(5).max(100),
  lines: z.array(z.string().min(2)).optional(),
  keywords: z.array(z.string()).optional(),
  description: z.string().min(10),
  hashtags: z.array(z.string().regex(/^#\S+$/)).min(1).max(8),
  sources: z.array(z.object({ title: z.string().optional(), url: z.string().url() })).default([]),
  tags: z.array(z.string().min(2).max(30)).max(15).refine((t) => t.join(',').length <= 450, 'tags: under 450 characters in all').optional(),
  searchQueries: z.array(z.string().min(3)).max(3).optional(),
  titleScore: z.number().min(0).max(100).optional(),
  experiment: z.string().max(60).optional(),
});
export type AnimalPlan = z.infer<typeof AnimalSchema>;
export const AnyPlanSchema = z.union([SatisfyingSchema, DataRaceSchema, AnimalSchema, PlanSchema]);
export const parseAnyPlan = (raw: unknown) => {
  const kind = (raw as { kind?: string })?.kind;
  if (kind === 'satisfying') return SatisfyingSchema.parse(raw);
  if (kind === 'data-race') return DataRaceSchema.parse(raw);
  if (kind === 'animal') return AnimalSchema.parse(raw);
  return PlanSchema.parse(raw);
};
export async function loadAnyPlan(file: string): Promise<Plan | SatisfyingPlan | DataRacePlan | AnimalPlan> {
  return parseAnyPlan(JSON.parse(await readFile(file, 'utf8')));
}

// The big text on a plan's first shot, which is what the Shorts feed shows before anyone taps.
export function firstFrameText(p: Plan): string {
  const spec = p.shots[0]?.spec ?? {};
  for (const k of ['title', 'headline', 'chapter', 'text', 'label']) if (typeof spec[k] === 'string') return spec[k] as string;
  if (Array.isArray(spec.lines) && typeof spec.lines[0] === 'string') return spec.lines[0];
  return '';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  for (const f of process.argv.slice(2)) {
    try {
      const p = await loadAnyPlan(f);
      if (p.kind === 'animal') {
        const { loadKit } = await import('./animal.js');
        const kit = await loadKit(p.animal);
        if (p.lines && p.lines.length !== kit.lines.length) throw new Error(`lines: the ${p.animal} kit needs exactly ${kit.lines.length} lines`);
        if (kit.hold) throw new Error(`the ${p.animal} kit is on hold: ${kit.hold}`);
        console.log(`OK  ${f}  (animal ${p.animal}, ${(p.lines ?? kit.lines).length} lines)`);
        console.log(`    title ${formatTitle(checkTitle(p.title)).replace(/\n/g, '\n    ')}`);
        continue;
      }
      if (p.kind === 'data-race') {
        console.log(`OK  ${f}  (data race, ${p.items.length} items, ${p.years[0]}-${p.years.at(-1)}, ${p.lines.length} lines)`);
        console.log(`    hook ${formatScore(scoreHook(p.lines[0].text))}`);
        console.log(`    title ${formatTitle(checkTitle(p.title, p.heading)).replace(/\n/g, '\n    ')}`);
        for (const q of queryTest(p.searchQueries ?? [], p.title, p.description)) console.log(`    query "${q.query}": ${q.missing.length ? `missing ${q.missing.join(', ')} in the title and first line of the description` : 'ok'}`);
        continue;
      }
      console.log(`OK  ${f}  (${p.kind === 'satisfying' ? `satisfying ${p.scene}, ${p.seconds}s` : `${p.style}, ${p.shots.length} shots`})`);
      if (p.kind !== 'satisfying') { const s = scoreHook(p.hook); console.log(`    hook ${formatScore(s)}${s.verdict < 55 ? `\n    note: below 55; consider: ${s.fix} (only if it still sounds natural)` : ''}`); }
      const thumb = p.kind === 'satisfying' ? p.overlay : firstFrameText(p);
      const t = checkTitle(p.title, thumb || undefined);
      console.log(`    title ${formatTitle(t).replace(/\n/g, '\n    ')}`);
      for (const q of queryTest(p.searchQueries ?? [], p.title, p.description)) {
        console.log(`    query "${q.query}": ${q.missing.length ? `missing ${q.missing.join(', ')} in the title and first line of the description` : 'ok'}`);
      }
    }
    catch (e) { bad++; console.log(`BAD ${f}\n${e instanceof z.ZodError ? e.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n') : (e as Error).message}`); }
  }
  process.exit(bad ? 1 : 0);
}
