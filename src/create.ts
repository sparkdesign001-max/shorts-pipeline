// Step 1 of 2: make a video and stop for human review. Never publishes.
//   npm run create                      picks today's best trend and makes one short
//   PLAN_FILE=plans/<date>/<n>.json npm run create   voices and renders a plan written by the daily Claude task
//   PLAN_FILE=... STAGE=prepare PREP_DIR=prep npm run create   only voices the plan and writes the scene for the realistic render
//   PLAN_FILE=... PREP_DIR=prep REALISTIC_FRAMES=frames npm run create   finishes it with those voices and pictures
//   TREND_JSON='{...}' npm run create   makes a short about that trend (the daily workflow uses TRENDS_B64 + SLOT)
import { cp, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { fetchTrends, type Trend } from './trends.js';
import { writeScript } from './script.js';
import { synthesize } from './voice.js';
import { findClip, stockSource } from './visuals.js';
import { renderShort } from './render.js';
import { readHistory, upsertHistory } from './history.js';
import { makeReel, prepareScene } from './animate/reel.js';
import { STYLES, type Style } from './animate/clip.js';
import { boardFromPlan, type Storyboard } from './animate/storyboard.js';
import { loadPlan, SatisfyingSchema, type SatisfyingPlan } from './plans.js';
import { readFile } from 'node:fs/promises';
import { makeSatisfying } from './satisfying.js';
import { DataRaceSchema, makeDataRace, type DataRacePlan } from './datarace.js';
import { isTowerRace, writeRaceScene } from './towerrace.js';
import type { SegmentProps, ShortProps } from '../remotion/types.js';

const GAP_SECONDS = 0.25;
// Reads what STAGE=prepare left: the short's id (it carries the day it was started) and its voice.
const readPrep = async (): Promise<{ id: string; voice: Awaited<ReturnType<typeof synthesize>> } | null> =>
  process.env.PREP_DIR && process.env.STAGE !== 'prepare' ? JSON.parse(await readFile(path.join(process.env.PREP_DIR, 'prep.json'), 'utf8').catch(() => 'null')) : null;
const output = async (line: string) => { if (process.env.GITHUB_OUTPUT) await writeFile(process.env.GITHUB_OUTPUT, `${line}\n`, { flag: 'a' }); };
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

async function createDataRace(plan: DataRacePlan): Promise<string> {
  const id = (await readPrep())?.id ?? `${new Date().toISOString().slice(0, 10)}-${slug(plan.topic)}`;
  const dir = path.resolve(config.outputDir, id);
  await mkdir(dir, { recursive: true });
  console.log(`Data race: ${plan.topic} (${plan.years[0]} to ${plan.years.at(-1)}) -> ${dir}`);
  if (process.env.STAGE === 'prepare') {   // only tower races get here: nothing to voice, just the scene
    const to = path.resolve(process.env.PREP_DIR || 'prep'); await mkdir(to, { recursive: true });
    const frames = await writeRaceScene(path.join(to, 'scene.json'), plan);
    await writeFile(path.join(to, 'prep.json'), JSON.stringify({ id, voice: [] }));
    console.log(`Scene ready: ${frames} frames to render`);
    await output('realistic=true'); await output('race=true');
    return id;
  }
  const r = await makeDataRace({ dir, plan, seed: hash(id) });
  console.log(`Rendered ${r.seconds.toFixed(1)}s`);
  const hook = plan.lines[0]?.text;   // a tower race says nothing
  const caption = `${plan.description}\n\nData: ${plan.credit}.\n\n${plan.hashtags.join(' ')}`;
  const meta = { id, topic: plan.topic, title: plan.title, description: plan.description, hashtags: plan.hashtags, caption, sources: plan.sources, credits: [], seconds: r.seconds, style: 'data-race', kind: 'data-race', series: plan.series, hook, hookScore: plan.hookScore, titleScore: plan.titleScore, tags: plan.tags, experiment: plan.experiment, ...(r.realistic ? { look: 'realistic', aiGenerated: true } : {}) };
  await writeFile(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
  await writeFile(path.join(dir, 'review.md'), [
    `## ${plan.title}`, '', `**Topic:** ${plan.topic} · **Length:** ${r.seconds.toFixed(0)}s · **Kind:** data race`, '',
    '### Script', '', plan.lines.length ? `> ${plan.lines.map((l) => l.text).join('\n>\n> ')}` : '(no voice, music only)', '', '### Caption', '', caption, '',
    '### Fact sources', '', ...plan.sources.map((s) => `- [${s.title || s.url}](${s.url})`), '',
    '### Visuals', '', r.realistic ? `- Still-camera tower race, rendered in Blender from the plan's numbers (${plan.credit}).` : `- Animated chart made in code from the plan's numbers (${plan.credit}).`,
    ...(isTowerRace(plan) && !r.realistic ? ['- ⚠️ The realistic frames were missing or incomplete, so this one was made as the older chart.'] : []),
    `- Music: ${r.music ? `"${r.music.title}" by ${r.music.creator}, ${r.music.license} (${r.music.source}) ${r.music.url}` : 'made in code'}`,
  ].join('\n'));
  await upsertHistory({ id, topic: plan.topic, createdAt: new Date().toISOString(), style: 'data-race', kind: 'data-race' });
  if (process.env.GITHUB_OUTPUT) await writeFile(process.env.GITHUB_OUTPUT, `id=${id}\n`, { flag: 'a' });
  return id;
}

export async function createShort(focus?: Trend, planFile?: string): Promise<string> {
  if (planFile) {
    const raw = JSON.parse(await readFile(planFile, 'utf8'));
    // Only stories told mostly in the 3D world and tower races get the realistic render; everything else is made in one go as before.
    if (process.env.STAGE === 'prepare' && !(raw?.style === 'diorama' && Array.isArray(raw.shots)) && !(raw?.kind === 'data-race' && !raw.lines?.length)) { await output('realistic=false'); return ''; }
    if (raw?.kind === 'satisfying') return createSatisfying(SatisfyingSchema.parse(raw));
    if (raw?.kind === 'data-race') return createDataRace(DataRaceSchema.parse(raw));
  }
  const history = await readHistory();
  const recent = history.slice(-30).map((h) => h.topic);

  let script: Awaited<ReturnType<typeof writeScript>>;
  let board: Storyboard | undefined;
  let kind = 'trend';
  // Kept with the short so the analytics review (src/tools/stats.ts) can compare what was chosen with how it did.
  let chosen: { series?: string; hookScore?: number; titleScore?: number; tags?: string[]; experiment?: string; look?: string; aiGenerated?: boolean } = {};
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
  const prep = await readPrep();
  const id = prep?.id ?? `${new Date().toISOString().slice(0, 10)}-${slug(script.topic)}`;
  const dir = path.resolve(config.outputDir, id);
  await mkdir(dir, { recursive: true });
  console.log(`Topic: ${script.topic} -> ${dir}`);

  const parts = [
    { kind: 'hook' as const, text: script.hook, visual: script.beats[0].visual, emphasis: undefined },
    ...script.beats.map((b) => ({ kind: 'beat' as const, text: b.text, visual: b.visual, emphasis: b.emphasis })),
    { kind: 'cta' as const, text: script.cta, visual: script.beats.at(-1)!.visual, emphasis: undefined },
  ];

  if (prep) await Promise.all(prep.voice.map((v) => cp(path.join(process.env.PREP_DIR!, v.file), path.join(dir, v.file))));
  else console.log('Generating voiceover...');
  const voice = prep?.voice ?? await synthesize(parts.map((p) => p.text), dir);
  if (process.env.STAGE === 'prepare' && board) {
    const to = path.resolve(process.env.PREP_DIR || 'prep'); await mkdir(to, { recursive: true });
    const frames = await prepareScene({ parts: voice, dir, board, file: path.join(to, 'scene.json') });
    await Promise.all(voice.map((v) => cp(path.join(dir, v.file), path.join(to, v.file))));
    await writeFile(path.join(to, 'prep.json'), JSON.stringify({ id, voice }));
    console.log(`Scene ready: ${frames} frames to render`);
    await output('realistic=true');
    return id;
  }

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
    if (reel.realistic) chosen = { ...chosen, look: 'realistic', aiGenerated: true };   // looks like real footage, so Instagram gets its AI label
    visualsNote = [
      ...(reel.realistic ? ['- Look: **realistic**, rendered in Blender. People made with MakeHuman (CC0).'] : []),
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
