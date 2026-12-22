// "You Built That" animal design reels: a photoreal-ish three.js scene per animal (animate/animal-design/<animal>/),
// keyed to the lines of a "You build an animal that... But now... So you..." script.
// Each animal is a kit: scene.html (window.render(t), timeline in window.TL) + kit.json (default lines, keywords, cuts).
// A plan may reword the lines, but must keep the same number of lines in the same order, because every shot is timed to a line.
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './animate/clip.js';
import { makeMusicAndSfx } from './animate/audio.js';
import type { MusicCredit } from './animate/music.js';
import { synthesize } from './voice.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const kitsDir = path.join(root, 'animate', 'animal-design');

export type Kit = {
  animal: string; name: string; voice: string; speed: number; lines: string[];
  gapBefore: Record<string, number>; endPad: number; bigWord: string; keywords: string[];
  cuts: [number, number][]; facts?: string; posted?: string | null; hold?: string;
};
export async function listKits(): Promise<string[]> {
  const names = await readdir(kitsDir, { withFileTypes: true }).catch(() => []);
  return names.filter((d) => d.isDirectory()).map((d) => d.name).sort();
}
export async function loadKit(animal: string): Promise<Kit> {
  if (!/^[a-z0-9-]+$/.test(animal)) throw new Error(`Bad animal name: ${animal}`);
  return JSON.parse(await readFile(path.join(kitsDir, animal, 'kit.json'), 'utf8')) as Kit;
}

export type Timeline = { starts: number[]; durs: number[]; words: { text: string; start: number; end: number; big: boolean }[]; end: number; keywords: string[] };
// Line starts from the voice lengths (0.22 s between lines, plus the kit's extra pauses), and 1-2 word caption chunks.
export function timeline(kit: Kit, lines: string[], durs: number[]): Timeline {
  const starts: number[] = [];
  let t = 0.35;
  lines.forEach((_, i) => { t += kit.gapBefore[String(i)] ?? 0; starts.push(+t.toFixed(3)); t += durs[i] + 0.22; });
  const end = +(starts.at(-1)! + durs.at(-1)! + kit.endPad).toFixed(2);
  const words: Timeline['words'] = [];
  lines.forEach((line, i) => {
    const toks = line.split(/\s+/).filter(Boolean), w = toks.map((x) => x.length + 2), tot = w.reduce((a, b) => a + b, 0);
    let acc = 0;
    const times = toks.map((x, k) => { const a = starts[i] + (acc / tot) * durs[i]; acc += w[k]; return { x, a, b: starts[i] + (acc / tot) * durs[i] }; });
    for (let j = 0; j < times.length; j++) {
      let { x, a, b } = times[j];
      const txt = [x];
      // short words ride with the next word (max 2 words a chunk)
      if (x.replace(/\W/g, '').length <= 3 && !/[.,!?]$/.test(x) && j + 1 < times.length) { txt.push(times[j + 1].x); b = times[j + 1].b; j++; }
      const text = txt.join(' ').toUpperCase().replace(/[,.]/g, '');
      words.push({ text, start: +a.toFixed(3), end: +b.toFixed(3), big: i === lines.length - 1 && text.split(' ').includes(kit.bigWord) });
    }
  });
  return { starts, durs, words, end, keywords: kit.keywords };
}

const run = (cmd: string, args: string[]) => new Promise<void>((res, rej) => {
  const p = spawn(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] });
  p.on('close', (c) => (c === 0 ? res() : rej(new Error(`${cmd} exited ${c}`))));
});

// Serves the kit's scene (timeline inlined), the fonts and three.js from node_modules.
async function serveKit(animal: string, tl: Timeline): Promise<{ server: Server; url: string }> {
  const html = (await readFile(path.join(kitsDir, animal, 'scene.html'), 'utf8')).replace('/*TL*/null', JSON.stringify(tl));
  const server = createServer(async (req, res) => {
    const url = (req.url ?? '').split('?')[0];
    try {
      if (url === '/scene.html') return void res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html);
      const font = url.match(/^\/fonts\/([\w.-]+\.(woff2|ttf))$/);
      if (font) return void res.writeHead(200, { 'content-type': 'font/woff2' }).end(await readFile(path.join(root, 'animate', 'fonts', font[1])));
      const m = url.match(/^\/vendor\/three\/(.+)$/);
      const file = m && path.resolve(root, 'node_modules', 'three', m[1]);
      if (file && file.startsWith(path.join(root, 'node_modules', 'three') + path.sep)) return void res.writeHead(200, { 'content-type': 'text/javascript' }).end(await readFile(file));
    } catch { /* 404 below */ }
    res.writeHead(404).end();
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  return { server, url: `http://127.0.0.1:${(server.address() as { port: number }).port}/scene.html` };
}

// Renders [from, to) seconds of the scene to an mp4, one page per worker (frames are independent).
async function renderFrames(url: string, seconds: number, dir: string, fps = 30): Promise<string> {
  const workers = Math.max(1, Math.min(Number(process.env.ANIMAL_WORKERS || cpus().length), 6));
  const n = Math.round(seconds * fps), per = Math.ceil(n / workers);
  const q = process.env.ANIMAL_QUALITY || '0.72';
  // one browser per worker: pages of one browser share a single GPU process, which SwiftShader keeps to about one core
  const browsers = await Promise.all(Array.from({ length: workers }, () => launchBrowser()));
  const t0 = Date.now();
  try {
    const parts = await Promise.all(Array.from({ length: workers }, async (_, w) => {
      const out = path.join(dir, `part-${w}.mp4`);
      const page = await browsers[w].newPage({ viewport: { width: 1080, height: 1920 } });
      await page.goto(`${url}?q=${q}`);
      await page.waitForFunction('window.ready === true || !!window.renderError', undefined, { timeout: 300_000 });
      const err = await page.evaluate('window.renderError || null'); if (err) throw new Error(`Scene error: ${err}`);
      const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', out], { stdio: ['pipe', 'inherit', 'inherit'] });
      const done = new Promise((r) => ff.on('close', r));
      for (let i = w * per; i < Math.min(n, (w + 1) * per); i++) {
        await page.evaluate((t) => (window as unknown as { render: (t: number) => void }).render(t), i / fps);
        const buf = await page.screenshot({ type: 'jpeg', quality: 93 });
        if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
        if (w === 0 && (i - w * per) % 60 === 0) console.log(`  frame ${i - w * per}/${per} (x${workers} pages) ${((Date.now() - t0) / 1000).toFixed(0)}s`);
      }
      ff.stdin.end(); await done; await page.close();
      return out;
    }));
    const list = path.join(dir, 'parts.txt');
    await writeFile(list, parts.map((p) => `file '${p}'`).join('\n'));
    const video = path.join(dir, 'frames.mp4');
    await run('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', video]);
    return video;
  } finally { await Promise.all(browsers.map((b) => b.close())); }
}

export async function makeAnimal(o: { dir: string; animal: string; lines?: string[]; keywords?: string[]; seed: number }): Promise<{ file: string; seconds: number; music: MusicCredit | null; lines: string[] }> {
  const kit = await loadKit(o.animal);
  const lines = o.lines?.length ? o.lines : kit.lines;
  if (lines.length !== kit.lines.length) throw new Error(`The ${o.animal} kit needs exactly ${kit.lines.length} lines (got ${lines.length})`);
  await mkdir(o.dir, { recursive: true });
  // voice: the kit's voice and speed (the series sounds the same every time)
  const env = { v: process.env.KOKORO_VOICE, s: process.env.KOKORO_SPEED };
  process.env.KOKORO_VOICE = kit.voice; process.env.KOKORO_SPEED = String(kit.speed);
  const voice = await synthesize(lines, o.dir).finally(() => { if (env.v === undefined) delete process.env.KOKORO_VOICE; else process.env.KOKORO_VOICE = env.v; if (env.s === undefined) delete process.env.KOKORO_SPEED; else process.env.KOKORO_SPEED = env.s; });
  const tl = timeline({ ...kit, keywords: o.keywords?.length ? o.keywords.map((k) => k.toUpperCase()) : kit.keywords }, lines, voice.map((v) => v.seconds));
  await writeFile(path.join(o.dir, 'timeline.json'), JSON.stringify(tl));
  console.log(`${kit.name}: ${lines.length} lines, ${tl.end.toFixed(1)}s`);
  // voice track: each line at its start
  const vf = voice.map((v) => path.join(o.dir, v.file));
  const voiceWav = path.join(o.dir, 'voice.wav');
  await run('ffmpeg', ['-v', 'error', '-y', ...vf.flatMap((f) => ['-i', f]), '-filter_complex',
    vf.map((_, i) => `[${i}]adelay=${Math.round(tl.starts[i] * 1000)}:all=1[d${i}]`).join(';') + ';' + vf.map((_, i) => `[d${i}]`).join('') + `amix=inputs=${vf.length}:normalize=0,apad=whole_dur=${tl.end}`,
    '-t', String(tl.end), '-ar', '24000', voiceWav]);
  // music and sound effects, whooshes on the kit's cuts
  const musicWav = path.join(o.dir, 'music.wav'), sfxWav = path.join(o.dir, 'sfx.wav');
  const music = await makeMusicAndSfx({ seconds: tl.end, cuts: kit.cuts.map(([i, a]) => tl.starts[i] + a).filter((c) => c > 0.3 && c < tl.end - 0.5), seed: o.seed, musicFile: musicWav, sfxFile: sfxWav });
  // frames
  const { server, url } = await serveKit(o.animal, tl);
  let frames: string;
  try { frames = await renderFrames(url, tl.end, o.dir); } finally { server.close(); }
  const file = path.join(o.dir, 'video.mp4');
  await run('ffmpeg', ['-v', 'error', '-y', '-i', frames, '-i', voiceWav, '-i', musicWav, '-i', sfxWav, '-filter_complex',
    '[1]asplit=2[vo1][vo2];[2]volume=0.32[mu];[mu][vo1]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[duck];[3]volume=0.55[sf];[vo2][duck][sf]amix=inputs=3:normalize=0,loudnorm=I=-14:TP=-1.5[a]',
    '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-crf', '24', '-preset', 'medium', '-maxrate', '10M', '-bufsize', '20M', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', file]);
  return { file, seconds: tl.end, music, lines };
}
