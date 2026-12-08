// Step 1 of 2: make a video and stop for human review. Never publishes.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.js';
import { fetchTrends } from './trends.js';
import { writeScript } from './script.js';
import { synthesize } from './voice.js';
import { findClip, stockSource } from './visuals.js';
import { findStat, pickTheme } from './theme.js';
import { renderShort } from './render.js';
import { readHistory, upsertHistory } from './history.js';
import type { SegmentProps, ShortProps } from '../remotion/types.js';

const GAP_SECONDS = 0.25;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

async function main() {
  const history = await readHistory();
  const recent = history.slice(-30).map((h) => h.topic);

  console.log(`Fetching trends for ${config.region}...`);
  const trends = await fetchTrends();
  if (!trends.length) throw new Error('No usable trends found');

  console.log('Writing script...');
  const script = await writeScript(trends, recent);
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

  console.log(`Finding visuals (${config.backgroundStyle === 'graphics' ? 'graphics only, skipping stock footage' : stockSource() ?? 'no stock key set, using animated backgrounds'})...`);
  const used = new Set<string>();
  const credits: { credit: string; url: string; source: string }[] = [];
  const clips: (string | null)[] = [];
  for (const [i, p] of parts.entries()) {
    try {
      // Stock footage only shows on beats in mix mode, so don't download clips that won't be used.
      const wanted = config.backgroundStyle === 'stock' || (config.backgroundStyle === 'mix' && p.kind === 'beat');
      const clip = wanted ? await findClip(p.visual, dir, i, used) : null;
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
    const seg = { kind: p.kind, audio: voice[i].file, clip: clips[i], startFrame: frame, durationFrames, words: voice[i].words, emphasis: p.emphasis,
      stat: p.kind === 'beat' ? findStat(p.text) : null };
    frame += durationFrames;
    return seg;
  });
  const theme = pickTheme({ topic: script.topic, title: script.title, text: parts.map((p) => p.text), hashtags: script.hashtags });
  console.log(`Background graphics: ${theme} theme, ${config.backgroundStyle} style`);
  const props: ShortProps = { title: script.title, segments, totalFrames: frame, theme, backgroundStyle: config.backgroundStyle };
  await writeFile(path.join(dir, 'props.json'), JSON.stringify(props, null, 2));

  console.log(`Rendering ${(frame / config.fps).toFixed(1)}s video...`);
  await renderShort(props, dir, path.join(dir, 'video.mp4'));

  const caption = `${script.description}\n\n${script.hashtags.join(' ')}`;
  const meta = { id, topic: script.topic, title: script.title, description: script.description, hashtags: script.hashtags, caption, sources: script.sources, credits, seconds: frame / config.fps };
  await writeFile(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
  await writeFile(path.join(dir, 'review.md'), [
    `## ${script.title}`, '', `**Topic:** ${script.topic} · **Length:** ${meta.seconds.toFixed(0)}s`, '',
    '### Script', '', `> ${parts.map((p) => p.text).join('\n>\n> ')}`, '',
    '### Caption', '', caption, '',
    '### Fact sources', '', ...(script.sources.length ? script.sources.map((s) => `- [${s.title || s.url}](${s.url})`) : ['- None returned. Check the facts by hand.']), '',
    '### Stock footage', '', ...(credits.length ? credits.map((c) => `- ${c.credit} on ${c.source}: ${c.url}`) : ['- None (animated backgrounds)']),
  ].join('\n'));
  await upsertHistory({ id, topic: script.topic, createdAt: new Date().toISOString() });
  console.log(`Done. Review ${path.join(dir, 'video.mp4')} then run: npm run publish -- ${id}`);
  // Expose the id to GitHub Actions.
  if (process.env.GITHUB_OUTPUT) await writeFile(process.env.GITHUB_OUTPUT, `id=${id}\n`, { flag: 'a' });
}

main().catch((e) => { console.error(e); process.exit(1); });
