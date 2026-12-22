// Step 1 of 2: make a video and stop for human review. Never publishes.
//   npm run create                      picks today's best trend and makes one short
//   PLAN_FILE=plans/<date>/<n>.json npm run create   voices and renders a plan written by the daily Claude task
//   TREND_JSON='{...}' npm run create   makes a short about that trend (the daily workflow uses TRENDS_B64 + SLOT)
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { fetchTrends, type Trend } from './trends.js';
import { writeScript } from './script.js';
import { synthesize } from './voice.js';
import { findClip, stockSource } from './visuals.js';
import { renderShort } from './render.js';
import { readHistory, upsertHistory } from './history.js';
import { makeReel } from './animate/reel.js';
import { STYLES, type Style } from './animate/clip.js';
import { boardFromPlan, type Storyboard } from './animate/storyboard.js';
import { loadPlan, SatisfyingSchema, AnimalSchema, type SatisfyingPlan, type AnimalPlan } from './plans.js';
import { makeAnimal, loadKit } from './animal.js';
import { readFile } from 'node:fs/promises';
import { makeSatisfying } from './satisfying.js';
import { DataRaceSchema, makeDataRace, type DataRacePlan } from './datarace.js';
import type { SegmentProps, ShortProps } from '../remotion/types.js';

const GAP_SECONDS = 0.25;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

async function createSatisfying(plan: SatisfyingPlan): Promise<string> {
  const id = `${new Date().toISOString().slice(0, 10)}-${slug(plan.topic)}`;
  const dir = path.resolve(config.outputDir, id);
  await mkdir(dir, { recursive: true });
  console.log(`Satisfying short: ${plan.topic} (${plan.scene}, ${plan.seconds}s) -> ${dir}`);
  const r = await makeSatisfying({ dir, scene: plan.scene, seconds: plan.seconds, spec: plan.spec, overlay: plan.overlay, seed: plan.spec.seed ?? hash(id) });
  console.log(`Rendered ${r.seconds.toFixed(1)}s with ${r.events} sound cues`);
  const caption = `${plan.description}\n\n${plan.hashtags.join(' ')}`;
  const style = `satisfying-${plan.scene}`;
  const meta = { id, topic: plan.topic, title: plan.title, description: plan.description, hashtags: plan.hashtags, caption, sources: [], credits: [], seconds: r.seconds, style, kind: 'satisfying', series: plan.series, titleScore: plan.titleScore, tags: plan.tags, experiment: plan.experiment };
  await writeFile(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
  await writeFile(path.join(dir, 'review.md'), [
    `## ${plan.title}`, '', `**Topic:** ${plan.topic} · **Length:** ${r.seconds.toFixed(0)}s · **Kind:** satisfying · **Scene:** ${plan.scene}`, '',
    '### On screen', '', plan.overlay || '(no text)', '', '### Caption', '', caption, '',
    '### Sound', '', `- ${r.events} sound cues made in code from the animation, over a soft pad`,
  ].join('\n'));
  await upsertHistory({ id, topic: plan.topic, createdAt: new Date().toISOString(), style, kind: 'satisfying' });
  if (process.env.GITHUB_OUTPUT) await writeFile(process.env.GITHUB_OUTPUT, `id=${id}\n`, { flag: 'a' });
  return id;
}

async function createAnimal(plan: AnimalPlan): Promise<string> {
  const id = `${new Date().toISOString().slice(0, 10)}-${slug(plan.topic)}`;
  const dir = path.resolve(config.outputDir, id);
  const kit = await loadKit(plan.animal);
  if (kit.hold && !process.env.ALLOW_HELD_KIT) throw new Error(`The ${plan.animal} kit is on hold: ${kit.hold}`);
  console.log(`Animal design reel: ${kit.name} -> ${dir}`);
  const r = await makeAnimal({ dir, animal: plan.animal, lines: plan.lines, keywords: plan.keywords, seed: hash(id) });
  const caption = `${plan.description}\n\n${plan.hashtags.join(' ')}`;
  const style = `animal-design-${plan.animal}`;
  const credits = ['3D animation made in code (three.js)', `Voice: Kokoro (${kit.voice})`, ...(r.music ? [`Music: "${r.music.title}" by ${r.music.creator}, ${r.music.license} (${r.music.source}) ${r.music.url}`] : [])];
  const meta = { id, topic: plan.topic, title: plan.title, description: plan.description, hashtags: plan.hashtags, caption, sources: plan.sources.map((s) => s.url), credits, seconds: r.seconds, style, kind: 'animal', series: plan.series, titleScore: plan.titleScore, tags: plan.tags, experiment: plan.experiment, hook: r.lines[0] };
  await writeFile(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
  await writeFile(path.join(dir, 'review.md'), [
    `## ${plan.title}`, '', `**Topic:** ${plan.topic} · **Length:** ${r.seconds.toFixed(0)}s · **Kind:** animal design · **Animal:** ${kit.name}`, '',
    '### Script', '', `> ${r.lines.join('\n>\n> ')}`, '', '### Caption', '', caption, '',
    '### Fact sources', '', ...(plan.sources.length ? plan.sources.map((s) => `- [${s.title || s.url}](${s.url})`) : [`- Kit notes: ${kit.facts ?? 'none'}`]), '',
    '### Visuals', '', ...credits.map((c) => `- ${c}`),
  ].join('\n'));
  await upsertHistory({ id, topic: plan.topic, createdAt: new Date().toISOString(), style, kind: 'animal' });
  if (process.env.GITHUB_OUTPUT) await writeFile(process.env.GITHUB_OUTPUT, `id=${id}\n`, { flag: 'a' });
  return id;
}

async function createDataRace(plan: DataRacePlan): Promise<string> {
  const id = `${new Date().toISOString().slice(0, 10)}-${slug(plan.topic)}`;
  const dir = path.resolve(config.outputDir, id);
  await mkdir(dir, { recursive: true });
  console.log(`Data race: ${plan.topic} (${plan.years[0]} to ${plan.years.at(-1)}) -> ${dir}`);
  const r = await makeDataRace({ dir, plan, seed: hash(id) });
  console.log(`Rendered ${r.seconds.toFixed(1)}s`);
  const hook = plan.lines[0].text;
  const caption = `${plan.description}\n\nData: ${plan.credit}.\n\n${plan.hashtags.join(' ')}`;
  const meta = { id, topic: plan.topic, title: plan.title, description: plan.description, hashtags: plan.hashtags, caption, sources: plan.sources, credits: [], seconds: r.seconds, style: 'data-race', kind: 'data-race', series: plan.series, hook, hookScore: plan.hookScore, titleScore: plan.titleScore, tags: plan.tags, experiment: plan.experiment };
  await writeFile(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
  await writeFile(path.join(dir, 'review.md'), [
    `## ${plan.title}`, '', `**Topic:** ${plan.topic} · **Length:** ${r.seconds.toFixed(0)}s · **Kind:** data race`, '',
    '### Script', '', `> ${plan.lines.map((l) => l.text).join('\n>\n> ')}`, '', '### Caption', '', caption, '',
    '### Fact sources', '', ...plan.sources.map((s) => `- [${s.title || s.url}](${s.url})`), '',
    '### Visuals', '', `- Animated chart made in code from the plan's numbers (${plan.credit}).`,
    `- Music: ${r.music ? `"${r.music.title}" by ${r.music.creator}, ${r.music.license} (${r.music.source}) ${r.music.url}` : 'made in code'}`,
  ].join('\n'));
  await upsertHistory({ id, topic: plan.topic, createdAt: new Date().toISOString(), style: 'data-race', kind: 'data-race' });
  if (process.env.GITHUB_OUTPUT) await writeFile(process.env.GITHUB_OUTPUT, `id=${id}\n`, { flag: 'a' });
  return id;
}

export async function createShort(focus?: Trend, planFile?: string): Promise<string> {
  if (planFile) {
    const raw = JSON.parse(await readFile(planFile, 'utf8'));
    if (raw?.kind === 'satisfying') return createSatisfying(SatisfyingSchema.parse(raw));
    if (raw?.kind === 'animal') return createAnimal(AnimalSchema.parse(raw));
    if (raw?.kind === 'data-race') return createDataRace(DataRaceSchema.parse(raw));
  }
  const history = await readHistory();
  const recent = history.slice(-30).map((h) => h.topic);

  let script: Awaited<ReturnType<typeof writeScript>>;
  let board: Storyboard | undefined;
  let kind = 'trend';
  // Kept with the short so the analytics review (src/tools/stats.ts) can compare what was chosen with how it did.
  let chosen: { series?: string; hookScore?: number; titleScore?: number; tags?: string[]; experiment?: string } = {};
  if (planFile) {
    // Written ahead by the daily Claude task (plans/WRITING.md): script, sources and animation specs.
    const plan = await loadPlan(planFile);
    console.log(`Using the written plan ${planFile}`);
    script = { ...plan, beats: plan.beats.map((b) => ({ text: b.text, visual: '' })) };
    board = boardFromPlan(plan);
    kind = plan.kind;
    chosen = { series: plan.series || undefined, hookScore: plan.hookScore, titleScore: plan.titleScore, tags: plan.tags, experiment: plan.experiment };
  } else {
    let trends: Trend[];
    if (focus) trends = [focus];
    else {
      console.log(`Fetching trends for ${config.region}...`);
      trends = await fetchTrends();
      if (!trends.length) throw new Error('No usable trends found');
    }
    console.log('Writing script with Gemini...');
    script = await writeScript(trends, recent, focus?.title);
  }
  const id = `${new Date().toISOString().slice(0, 10)}-${slug(script.topic)}`;
  const dir = path.resolve(config.outputDir, id);
  await mkdir(dir, { recursive: true });
  console.log(`Topic: ${script.topic} -> ${dir}`);

  const parts = [
    { kind: 'hook' as const, text: script.hook, visual: script.beats[0].visual, emphasis: undefined },
    ...script.beats.map((b) => ({ kind: 'beat' as const, text: b.text, visual: b.visual, emphasis: b.emphasis })),
    { kind: 'cta' as const, text: script.cta, visual: script.beats.at(-1)!.visual, emphasis: undefined },
  ];

  console.log('Generating voiceover...');
  const voice = await synthesize(parts.map((p) => p.text), dir);

  let seconds: number;
  let visualsNote: string[];
  let style: string;
  const credits: { credit: string; url: string; source: string }[] = [];
  if (config.videoStyle === 'animated') {
    const allowed = config.animationStyles.filter((s): s is Style => (STYLES as readonly string[]).includes(s));
    const forced = (STYLES as readonly string[]).includes(config.forceStyle) ? config.forceStyle as Style : undefined;
    const avoid = [...new Set(history.slice(-3).map((h) => h.style).filter((s): s is Style => !!s && (STYLES as readonly string[]).includes(s)))];
    const reel = await makeReel({ parts: voice, dir, topic: script.topic, title: script.title, allowed, avoid, forced, seed: hash(id), board });
    seconds = reel.seconds;
    style = reel.storyboard.style;
    const used = [...new Set(reel.storyboard.shots.map((s) => s.style))];
    visualsNote = [
      `- Style: **${style}**${used.length > 1 ? ` (with ${used.filter((s) => s !== style).join(', ')} shots)` : ''}. ${reel.storyboard.why}`,
      `- ${reel.shots.length} shots, animated from the claude-animate-skills templates (MIT). ${board ? 'Script and animation plan written by Claude. ' : ''}Sound effects from earshot (public-domain recordings) and code.`,
      `- Music: ${reel.music ? `"${reel.music.title}" by ${reel.music.creator}, ${reel.music.license} (${reel.music.source}) ${reel.music.url}` : 'made in code'}`,
      ...(used.includes('map-route') ? ['- Map data © OpenStreetMap contributors, tiles by OpenFreeMap (credited on the map).'] : []),
    ];
  } else {
    console.log(`Finding visuals (${stockSource() ?? 'no stock key set, using animated backgrounds'})...`);
    const usedClips = new Set<string>();
    const clips: (string | null)[] = [];
    for (const [i, p] of parts.entries()) {
      try {
        const clip = await findClip(p.visual, dir, i, usedClips);
        clips.push(clip?.file ?? null);
        if (clip) credits.push({ credit: clip.credit, url: clip.url, source: clip.source });
      } catch (e) {
        console.warn(`No clip for "${p.visual}": ${(e as Error).message}`);
        clips.push(null);
      }
    }
    let frame = 0;
    const segments: SegmentProps[] = parts.map((p, i) => {
      const durationFrames = Math.ceil((voice[i].seconds + GAP_SECONDS) * config.fps);
      const seg = { kind: p.kind, audio: voice[i].file, clip: clips[i], startFrame: frame, durationFrames, words: voice[i].words, emphasis: p.emphasis };
      frame += durationFrames;
      return seg;
    });
    const props: ShortProps = { title: script.title, segments, totalFrames: frame };
    await writeFile(path.join(dir, 'props.json'), JSON.stringify(props, null, 2));
    console.log(`Rendering ${(frame / config.fps).toFixed(1)}s video...`);
    await renderShort(props, dir, path.join(dir, 'video.mp4'));
    seconds = frame / config.fps;
    style = 'remotion';
    visualsNote = credits.length ? credits.map((c) => `- Stock footage: ${c.credit} on ${c.source}: ${c.url}`) : ['- Animated gradient backgrounds'];
  }

  const caption = `${script.description}\n\n${script.hashtags.join(' ')}`;
  const meta = { id, topic: script.topic, title: script.title, description: script.description, hashtags: script.hashtags, caption, sources: script.sources, credits, seconds, style, kind, hook: script.hook, ...chosen };
  await writeFile(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
  await writeFile(path.join(dir, 'review.md'), [
    `## ${script.title}`, '', `**Topic:** ${script.topic} · **Length:** ${seconds.toFixed(0)}s · **Kind:** ${kind} · **Style:** ${style}`, '',
    '### Script', '', `> ${parts.map((p) => p.text).join('\n>\n> ')}`, '',
    '### Caption', '', caption, '',
    '### Fact sources', '', ...(script.sources.length ? script.sources.map((s) => `- [${s.title || s.url}](${s.url})`) : ['- None returned. Check the facts by hand.']), '',
    '### Visuals', '', ...visualsNote,
  ].join('\n'));
  await upsertHistory({ id, topic: script.topic, createdAt: new Date().toISOString(), style, kind });
  console.log(`Done. Review ${path.join(dir, 'video.mp4')} then run: npm run publish -- ${id}`);
  // Expose the id to GitHub Actions.
  if (process.env.GITHUB_OUTPUT) await writeFile(process.env.GITHUB_OUTPUT, `id=${id}\n`, { flag: 'a' });
  return id;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // The daily workflow passes all of today's picks (base64 JSON) and this job's slot number.
  let focus = process.env.TREND_JSON ? JSON.parse(process.env.TREND_JSON) as Trend : undefined;
  if (!focus && process.env.TRENDS_B64) focus = (JSON.parse(Buffer.from(process.env.TRENDS_B64, 'base64').toString('utf8')) as Trend[])[Number(process.env.SLOT || 0)];
  createShort(focus, process.env.PLAN_FILE || undefined).catch((e) => { console.error(e); process.exit(1); });
}
