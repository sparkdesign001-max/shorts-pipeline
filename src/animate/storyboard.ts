// Picks an animation style for the short and asks Gemini to write one template spec per shot.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { generate, extractJson } from '../gemini.js';
import { animateDir, STYLES, type Style } from './clip.js';
import type { RouteAsk } from './route.js';

export type Shot = { text: string; start: number; end: number };
export type ShotPlan = { style: Style; spec: Record<string, unknown>; route?: RouteAsk };
export type Storyboard = { style: Style; why: string; shots: ShotPlan[] };

// Styles that can carry a whole short, and the two that need a place or a product to make sense.
const STYLE_GUIDE: Record<Style, string> = {
  'stick-figure': 'cartoon stick figures, pets and props acting it out. Fits most stories: people, sport, animals, everyday life, "why" questions. The safe default.',
  graph: 'a bar or line chart that builds itself with a big number. Fits stories driven by real numbers: prices, share prices, records, growth, scores over time. Only with numbers you are sure of.',
  'minimal-graphics': 'clean shapes and moving dots: spread, flow (steps), cycle, converge, compare. Fits how-it-works, processes, causes and comparisons.',
  'map-route': 'a real 3D map with a route drawing between two pins. Fits journeys, trips, launches, races, events at a real place in a real city. Needs two real, findable places.',
  breakdown: 'a product turning in 3D and pulling apart into labelled layers. Fits a new phone, car, gadget, device or product launch.',
  'line-tree': 'black-and-white hairline art: one dot grows into a branching tree while one or two short lowercase lines swap. Fits a hook, a takeaway or a closing line about choices, growth or things multiplying.',
  'line-steps': 'black-and-white line art: steps rise one by one and a dot hops up them, with one or two short lowercase lines. Fits progress, step-by-step or "small things add up" lines.',
  'line-graph': 'a smooth line draws itself while one big number counts up to the final value. Fits one headline number with a trend (growth, a record, a price rise). Needs real numbers.',
  'paper-map': 'a Vox-style paper collage on a desk: a folded relief map of anywhere in the world, push pins with name strips, a red yarn route (with a paper plane for long trips), an area that pops up like a pop-up book, a serif headline with a highlighter swipe and one yellow label. Fits "why does this place..." and geography or trade-route stories. Needs real coordinates. Slow to render: 1 or 2 shots.',
  'space-scale': 'flat-vector space (Kurzgesagt look): planets, moons, stars or anything else lined up to real scale, dropping in one by one with bright name pills, then a payoff tag. Fits "how big is X compared to Y". Needs real sizes.',
  diorama: 'a soft, toy-like 3D world (ground with a cut-away, houses, rivers, pylons, pipes, gears, coils, wheels) where the machine really moves, glowing flows show energy or water travelling, and black pill labels point at parts. Fits "how it works" explainers of physical things. One world for the whole short; each shot is a camera move through it.',
};
const SUPPORT: Style[] = ['graph', 'minimal-graphics'];
// 3D styles show one place or one product and are slow to render: use them for the key shots only.
const KEY_ONLY: Partial<Record<Style, number>> = { 'map-route': 2, breakdown: 2, 'paper-map': 2 };

async function skillDocs(style: Style): Promise<string> {
  if (style === 'map-route') {
    return `Spec for a map-route shot (the pipeline finds the places and the route itself):
{"route": {"from": "Place name, City, Country", "to": "Place name, City, Country", "fromLabel": "short pin name", "toLabel": "short pin name", "mode": "auto"|"walk"|"drive"|"fly"}, "title": "card text, e.g. Chennai → Bengaluru", "style": "light"|"dark"|"color"}
Places must be specific enough for an OpenStreetMap search (add the city and country). mode auto: walk under 4 km, drive under 900 km, else fly.`;
  }
  const md = await readFile(path.join(animateDir, style, 'SKILL.md'), 'utf8');
  const start = md.indexOf('\n## 1');
  const stop = md.search(/\n## \d\. Check/);
  return md.slice(start, stop > start ? stop : undefined)
    .replace(/```bash[\s\S]*?```/g, '')
    .replace(/Save `[^`]+`[^\n]*\n/g, '')
    .trim();
}

const Answer = z.object({
  style: z.enum(STYLES),
  why: z.string().default(''),
  shots: z.array(z.object({ style: z.enum(STYLES).optional(), spec: z.record(z.string(), z.unknown()) })),
});

export async function writeStoryboard(o: { topic: string; title: string; shots: Shot[]; allowed: Style[]; avoid: Style[]; forced?: Style }): Promise<Storyboard> {
  const allowed = o.allowed.length ? o.allowed : [...STYLES];
  const candidates = o.forced ? [o.forced] : allowed;
  const support = SUPPORT.filter((s) => allowed.includes(s));
  const docs = await Promise.all([...new Set([...candidates, ...support, ...(allowed.includes('stick-figure') ? ['stick-figure' as Style] : [])])].map(async (s) => `### Style "${s}"\n${await skillDocs(s)}`));
  const shotList = o.shots.map((s, i) => `${i + 1}. (${(s.end - s.start).toFixed(1)} s) "${s.text}"`).join('\n');

  const prompt = `You are the animator for a faceless YouTube Shorts / Instagram Reels explainer channel (India, general audience).
The voiceover is already recorded. Each line below is one shot; its length in seconds is fixed.

Topic: ${o.topic}
Title: ${o.title}
Shots:
${shotList}

Animation styles available (each shot is rendered from a JSON spec by a template):
${candidates.map((s) => `- ${s}: ${STYLE_GUIDE[s]}`).join('\n')}
${o.forced ? '' : `Pick the ONE main style that fits this topic best.${o.avoid.length ? ` Recent shorts used ${o.avoid.join(', ')}; prefer a different style if another fits about as well.` : ''}`}
If the main style is stick-figure, graph or minimal-graphics, at least half of the shots (and the first shot) use it, and other shots may use ${[...new Set(['stick-figure', ...support])].filter((s) => allowed.includes(s as Style)).join(' or ')} where the main style can't show the line.
If the main style is map-route or breakdown, use it for the 1 or 2 shots that show the place or the product (one of them early), and use stick-figure${support.length ? `, ${support.join(' or ')}` : ''} for the other shots.

Rules for every spec:
- Show what the voiceover line says, so the picture and the words match. One idea per shot.
- On-screen text is short: a title up to ~36 characters (the question or the point of that shot), labels up to 4 words. The voiceover is captioned separately at the bottom, so don't repeat whole sentences on screen.
- Only show numbers that are stated in the shot lines above. Never add new ones (prices, dates, counts, percentages) even if you think you know them. A graph needs at least two such numbers; otherwise use stick-figure or minimal-graphics.
- Leave out "size", "fps" and "duration": the pipeline sets them. For stick-figure, all beat times ("at" + "for") must fit inside the shot's length; start a beat at 0.0 and keep something moving.
- No real person's face or likeness, no logos. Characters are generic ("Fan", "Player", "You").
- Keep everything inside the frame: props and where figures end up between x 0.12 and 0.88 (walking in from off-screen is fine), at most 4 steps in a flow.

${docs.join('\n\n')}

Return ONLY JSON:
{"style": "<main style>", "why": "one short sentence", "shots": [{"style": "<style of this shot>", "spec": { ... }}, ...]}
with exactly ${o.shots.length} shots, in order.`;

  // STORYBOARD_FILE: use a saved answer instead of asking Gemini (for testing and re-renders).
  const raw = process.env.STORYBOARD_FILE ? await readFile(process.env.STORYBOARD_FILE, 'utf8')
    : (await generate(prompt, { temperature: 0.6, json: true })).text ?? '';
  const ans = Answer.parse(extractJson(raw));
  const main = o.forced ?? (allowed.includes(ans.style) ? ans.style : 'stick-figure');
  const used: Partial<Record<Style, number>> = {};
  const shots: ShotPlan[] = o.shots.map((shot, i) => {
    const got = ans.shots[i];
    let style = got?.style ?? main;
    if (!allowed.includes(style) && style !== main) style = main;
    used[style] = (used[style] ?? 0) + 1;
    if (KEY_ONLY[style] && used[style]! > KEY_ONLY[style]!) return { style: 'stick-figure', spec: fallbackSpec(shot.text) };
    const spec = { ...(got?.spec ?? fallbackSpec(shot.text)) };
    if (!got) style = 'stick-figure';
    if (style === 'map-route') {
      const r = spec.route as RouteAsk | undefined;
      if (!r?.from || !r?.to) return { style: 'stick-figure', spec: fallbackSpec(shot.text) };
      return { style, spec, route: { ...r, title: (spec.title as string) ?? r.title, style: (spec.style as RouteAsk['style']) ?? 'light' } };
    }
    return { style, spec };
  });
  return { style: main, why: ans.why, shots: shareWorld(shots) };
}

// Diorama shots share one world: a shot without "world" (or with "world": "same") uses the last one given.
export function shareWorld<T extends { style: Style; spec: Record<string, unknown> }>(shots: T[]): T[] {
  let world: unknown;
  for (const sh of shots) {
    if (sh.style !== 'diorama') continue;
    if (sh.spec.world && typeof sh.spec.world === 'object') world = sh.spec.world;
    else if (world) sh.spec = { ...sh.spec, world };
  }
  return shots;
}

// Used when a shot has no usable spec or fails to render: a person explaining, with the line as a short title.
export function fallbackSpec(text: string): Record<string, unknown> {
  const words = text.replace(/[^\p{L}\p{N}'’ ,?!-]/gu, '').split(/\s+/).slice(0, 6).join(' ');
  return {
    title: words.length > 36 ? words.slice(0, 34) + '…' : words, answer: '', scene: 'room',
    figures: [{ id: 'host', x: 0.5, label: '', hat: 'hair', hatColor: '#3b2416' }],
    beats: [{ who: 'host', do: 'talk', at: 0, for: 2 }, { who: 'host', do: 'point', at: 2, for: 1.5, to: 0.85 }, { who: 'host', do: 'idea', at: 3.5, for: 1.5 }],
  };
}

// Makes a spec safe for the given shot length.
export function fitSpec(style: Style, spec: Record<string, unknown>, seconds: number): Record<string, unknown> {
  const out: Record<string, unknown> = { ...spec, size: '1080x1920', fps: 30, duration: Math.round(seconds * 100) / 100 };
  if (style === 'stick-figure' && Array.isArray(out.beats)) {
    out.beats = (out.beats as any[])
      .filter((b) => b && typeof b === 'object')
      .map((b) => {
        const at = Math.max(0, Math.min(Number(b.at) || 0, seconds - 0.4));
        return { ...b, at, for: Math.max(0.3, Math.min(Number(b.for) || 1, seconds - at)) };
      });
  }
  if (style === 'minimal-graphics') out.speed = Number(out.speed) || (seconds < 4.5 ? 1.3 : 1);
  return out;
}

// Turns a written plan's shots into render plans (map shots carry their route ask).
export function boardFromPlan(p: { style: Style; why?: string; shots: { style: Style; spec: Record<string, unknown> }[] }): Storyboard {
  return {
    style: p.style, why: p.why ?? '',
    shots: shareWorld(p.shots.map((s) => ({ ...s, spec: { ...s.spec } }))).map((s) => {
      if (s.style !== 'map-route') return { style: s.style, spec: { ...s.spec } };
      const r = s.spec.route as RouteAsk;
      return { style: s.style, spec: { ...s.spec }, route: { ...r, title: (s.spec.title as string) ?? r.title, style: (s.spec.style as RouteAsk['style']) ?? 'light' } };
    }),
  };
}
