// Daily plans written by the scheduled Claude task (see plans/WRITING.md): one JSON file per short with the
// script, the post text and one animation spec per spoken part. The pipeline voices and renders them.
//   npm run check-plan -- plans/2026-12-11/1-some-topic.json [more files]
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { STYLES } from './animate/clip.js';
import { SCENES } from './satisfying.js';
import { scoreHook, formatScore } from './hookscore.js';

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
  // cinematic is one continuous film over the whole voiceover: all shots or none.
  const cine = p.shots.filter((s) => s.style === 'cinematic').length;
  if ((cine || p.style === 'cinematic') && (cine !== p.shots.length || p.style !== 'cinematic')) ctx.addIssue({ code: 'custom', path: ['shots'], message: 'cinematic is a whole-reel style: set style "cinematic" and use it for every shot' });
  p.shots.forEach((s, i) => {
    if (s.style === 'cinematic') {
      const ph = s.spec.photo as unknown;
      if (ph != null && typeof ph !== 'string' && !(typeof ph === 'object' && ['commons', 'wiki', 'search'].some((k) => typeof (ph as Record<string, unknown>)[k] === 'string')))
        ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'photo'], message: 'photo needs commons ("File:..."), wiki (an article title) or search (words)' });
      for (const k of ['title', 'label', 'big'] as const) {
        const v = s.spec[k]; if (v != null && (typeof v !== 'string' || v.length > 28)) ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', k], message: `${k}: a short string, 28 characters at most` });
      }
      const c = s.spec.counter as { value?: unknown } | undefined;
      if (c != null && typeof c.value !== 'number') ctx.addIssue({ code: 'custom', path: ['shots', i, 'spec', 'counter', 'value'], message: 'counter.value must be a number' });
      if (i === 0 && s.spec.look != null && !['wall', 'slate', 'charcoal', 'paper', 'studio', 'blueprint', 'night'].includes(String(s.spec.look))) ctx.addIssue({ code: 'custom', path: ['shots', 0, 'spec', 'look'], message: 'look: wall, slate, charcoal, paper, studio, blueprint or night' });
    }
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
});
export type SatisfyingPlan = z.infer<typeof SatisfyingSchema>;
export const AnyPlanSchema = z.union([SatisfyingSchema, PlanSchema]);
export const parseAnyPlan = (raw: unknown) => ((raw as { kind?: string })?.kind === 'satisfying' ? SatisfyingSchema.parse(raw) : PlanSchema.parse(raw));
export async function loadAnyPlan(file: string): Promise<Plan | SatisfyingPlan> {
  return parseAnyPlan(JSON.parse(await readFile(file, 'utf8')));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0;
  for (const f of process.argv.slice(2)) {
    try {
      const p = await loadAnyPlan(f);
      console.log(`OK  ${f}  (${p.kind === 'satisfying' ? `satisfying ${p.scene}, ${p.seconds}s` : `${p.style}, ${p.shots.length} shots`})`);
      if (p.kind !== 'satisfying') { const s = scoreHook(p.hook); console.log(`    hook ${formatScore(s)}${s.verdict < 55 ? `\n    note: below 55; consider: ${s.fix} (only if it still sounds natural)` : ''}`); }
    }
    catch (e) { bad++; console.log(`BAD ${f}\n${e instanceof z.ZodError ? e.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n') : (e as Error).message}`); }
  }
  process.exit(bad ? 1 : 0);
}
