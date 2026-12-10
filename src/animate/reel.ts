// Turns a voiced script into an animated short: plans shots on the voiceover, asks Gemini for one template
// spec per shot, renders the shots, joins them with whip slides, burns in word-by-word captions and mixes
// the voice with music and sound effects made in code.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { launchBrowser, renderClip, stopServer, animateDir, type Style } from './clip.js';
import type { Browser } from 'playwright';
import { writeStoryboard, fitSpec, fallbackSpec, type Shot, type Storyboard } from './storyboard.js';
import { routeSpec } from './route.js';
import { makeMusicAndSfx } from './audio.js';
import type { MusicCredit } from './music.js';
import { renderCinematic, type CinematicCredits } from './cinematic.js';

export type VoicedPart = { text: string; file: string; seconds: number; words: { word: string; start: number; end: number }[] };
type Word = { w: string; s: number; e: number; line: number };

const GAP = 0.25;      // silence between script parts
const XF = 0.25;       // whip transition length
const TAIL = 0.9;      // picture after the last word
const CAPTION_Y = Number(process.env.CAPTION_Y || 1600);

function run(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'inherit', 'pipe'] });
    let err = ''; p.stderr.on('data', (d) => { err += d; });
    p.on('close', (code) => code === 0 ? resolve() : reject(new Error(`${cmd} failed (${code}): ${err.slice(-1500)}`)));
  });
}

// --- voice: join the parts into one track and put every word on one clock ---
export async function joinVoice(parts: VoicedPart[], dir: string): Promise<{ file: string; words: Word[]; seconds: number }> {
  const pcm: Buffer[] = []; let rate = 24000; const words: Word[] = []; let t = 0;
  for (const [i, p] of parts.entries()) {
    const wavBuf = await readFile(path.join(dir, p.file));
    rate = wavBuf.readUInt32LE(24);
    pcm.push(wavBuf.subarray(44));
    for (const w of p.words) words.push({ w: w.word, s: t + w.start, e: t + w.end, line: i });
    t += p.seconds;
    if (i < parts.length - 1) { pcm.push(Buffer.alloc(Math.round(GAP * rate) * 2)); t += GAP; }
  }
  const data = Buffer.concat(pcm);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34);
  head.write('data', 36); head.writeUInt32LE(data.length, 40);
  const file = path.join(dir, 'voice.wav');
  await writeFile(file, Buffer.concat([head, data]));
  return { file, words, seconds: t };
}

// --- shots: sentences grouped into 3.5-7 s shots, cut where a sentence starts ---
export function planShots(words: Word[], total: number): Shot[] {
  const sentences: { text: string; s: number; e: number }[] = [];
  let cur: Word[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    if (!next || /[.!?]["'”’)]*$/.test(w.w) || next.line !== w.line) {
      sentences.push({ text: cur.map((x) => x.w).join(' '), s: cur[0].s, e: w.e }); cur = [];
    }
  });
  const shots: { text: string; s: number }[] = [];
  for (const [i, sen] of sentences.entries()) {
    const last = shots.at(-1);
    const len = last ? sen.s - last.s : 0;
    const merged = last ? sen.e - last.s : 0;
    if (!last || (i === 1 && len >= 2.2) || (len >= 3.5 || merged > 7)) shots.push({ text: sen.text, s: sen.s });
    else last.text += ' ' + sen.text;
  }
  return shots.map((sh, i) => ({ text: sh.text, start: i === 0 ? 0 : sh.s - 0.05, end: i < shots.length - 1 ? shots[i + 1].s - 0.05 : total + TAIL }));
}

// --- captions: 1-2 words, lowercase, no punctuation, popping in (same rules as the stick-figure engine) ---
const capText = (s: string) => s.toLowerCase().replace(/[-\u2013\u2014]/g, ' ').replace(/[^\p{L}\p{N}%₹$ ]/gu, '').replace(/\s+/g, ' ').trim();
function assTime(t: number) { const cs = Math.max(0, Math.round(t * 100)); const h = Math.floor(cs / 360000), m = Math.floor(cs / 6000) % 60, s = Math.floor(cs / 100) % 60; return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`; }
export function captionsAss(words: Word[]): string {
  const chunks: { text: string; s: number; e: number }[] = []; let cur: { words: Word[]; text: string; s: number; e: number } | null = null;
  words.forEach((w, i) => {
    const prev = words[i - 1];
    const brk = !cur || cur.words.length >= 2 || (cur.text + ' ' + w.w).length > 13 || /[.,?!;:]$/.test(prev?.w ?? '') || (prev && prev.line !== w.line);
    if (brk) { cur = { words: [w], text: w.w, s: w.s, e: w.e }; chunks.push(cur); } else { cur!.words.push(w); cur!.text += ' ' + w.w; cur!.e = w.e; }
  });
  chunks.forEach((c, i) => { const n = chunks[i + 1]; c.e = n && n.s - c.e < 0.5 ? n.s : c.e + 0.25; });
  const head = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Poppins,88,&H00FFFFFF,&H00FFFFFF,&H00221C22,&H8C000000,-1,0,0,0,100,100,0,0,1,9,5,5,60,60,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  return head + chunks.map((c) => {
    const t = capText(c.text); if (!t) return '';
    return `Dialogue: 0,${assTime(c.s)},${assTime(c.e)},Cap,,0,0,0,,{\\pos(540,${CAPTION_Y})\\fscx82\\fscy82\\t(0,100,\\fscx100\\fscy100)}${t}`;
  }).filter(Boolean).join('\n') + '\n';
}

// --- "pill" captions (the diorama look): one word at a time, as spoken, white on a black rounded pill near the top ---
const PILL_Y = Number(process.env.PILL_CAPTION_Y || 370);
const PILL_PX = 66;
const pillText = (s: string) => s.replace(/["“”]/g, '').replace(/\s+/g, ' ').trim();
// Word widths come from the real font in the browser, so each pill fits its word.
async function measure(browser: Browser, texts: string[]): Promise<number[]> {
  const font = (await readFile(path.join(animateDir, 'fonts', 'Nunito-Black.ttf'))).toString('base64');
  const page = await browser.newPage();
  try {
    return await page.evaluate(async ({ font, texts, px }) => {
      const f = new FontFace('PillFont', `url(data:font/ttf;base64,${font})`); await f.load(); (document.fonts as any).add(f);
      const g = document.createElement('canvas').getContext('2d')!; g.font = `${px}px PillFont`;
      return texts.map((t) => g.measureText(t).width);
    }, { font, texts, px: PILL_PX });
  } finally { await page.close(); }
}
function roundRect(w: number, h: number, r: number): string {
  const k = 0.5523 * r; const n = (x: number) => Math.round(x);
  return [`m ${n(r)} 0`, `l ${n(w - r)} 0`, `b ${n(w - r + k)} 0 ${n(w)} ${n(r - k)} ${n(w)} ${n(r)}`, `l ${n(w)} ${n(h - r)}`,
    `b ${n(w)} ${n(h - r + k)} ${n(w - r + k)} ${n(h)} ${n(w - r)} ${n(h)}`, `l ${n(r)} ${n(h)}`, `b ${n(r - k)} ${n(h)} 0 ${n(h - r + k)} 0 ${n(h - r)}`,
    `l 0 ${n(r)}`, `b 0 ${n(r - k)} ${n(r - k)} 0 ${n(r)} 0`].join(' ');
}
export async function pillCaptionsAss(words: Word[], browser: Browser): Promise<string> {
  const items = words.map((w, i) => ({ t: pillText(w.w), s: w.s, e: words[i + 1] && words[i + 1].s - w.e < 0.6 ? words[i + 1].s : w.e + 0.3 })).filter((x) => x.t);
  const widths = await measure(browser, items.map((x) => x.t));
  const head = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Word,Nunito Black,${PILL_PX},&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,40,40,0,1
Style: Pill,Nunito Black,${PILL_PX},&H1A18161A,&H1A18161A,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const h = Math.round(PILL_PX * 1.42);
  return head + items.map((x, i) => {
    const w = Math.round(widths[i] + PILL_PX * 0.95);
    const pop = '\\fscx86\\fscy86\\t(0,90,\\fscx100\\fscy100)';
    return `Dialogue: 0,${assTime(x.s)},${assTime(x.e)},Pill,,0,0,0,,{\\an5\\pos(540,${PILL_Y})${pop}\\p1}${roundRect(w, h, h * 0.3)}{\\p0}\n` +
      `Dialogue: 1,${assTime(x.s)},${assTime(x.e)},Word,,0,0,0,,{\\an5\\pos(540,${PILL_Y + 3})${pop}}${x.t.replace(/[{}\\]/g, '')}`;
  }).join('\n') + '\n';
}

async function pool<T>(items: T[], n: number, fn: (x: T, i: number) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (next < items.length) { const i = next++; await fn(items[i], i); } }));
}

export type ReelResult = { file: string; seconds: number; storyboard: Storyboard; shots: Shot[]; music: MusicCredit | null; credits?: CinematicCredits };

// One shot per spoken part (used with a ready-made plan, whose specs are written per part).
export function partShots(parts: VoicedPart[], total: number): Shot[] {
  let t = 0;
  const starts = parts.map((p) => { const s = t; t += p.seconds + GAP; return s; });
  return parts.map((p, i) => ({ text: p.text, start: i === 0 ? 0 : starts[i] - 0.05, end: i < parts.length - 1 ? starts[i + 1] - 0.05 : total + TAIL }));
}

export async function makeReel(o: { parts: VoicedPart[]; dir: string; topic: string; title: string; allowed: Style[]; avoid: Style[]; forced?: Style; seed: number; board?: Storyboard }): Promise<ReelResult> {
  const work = path.join(o.dir, 'shots'); await mkdir(work, { recursive: true });
  const voice = await joinVoice(o.parts, o.dir);
  const shots = o.board ? partShots(o.parts, voice.seconds) : planShots(voice.words, voice.seconds);
  const total = shots.at(-1)!.end;
  console.log(`Planned ${shots.length} shots over ${total.toFixed(1)}s`);

  const board = o.board ?? await writeStoryboard({ topic: o.topic, title: o.title, shots, allowed: o.allowed, avoid: o.avoid, forced: o.forced });
  console.log(`Style: ${board.style} (${board.why})`);
  await writeFile(path.join(o.dir, 'storyboard.json'), JSON.stringify({ ...board, shots: board.shots.map((s, i) => ({ ...s, ...shots[i] })) }, null, 2));

  // Map shots need their places and route looked up first (one at a time: community servers).
  for (const sh of board.shots) {
    if (sh.style !== 'map-route' || !sh.route) continue;
    try { sh.spec = await routeSpec(sh.route); } catch (e) {
      console.warn(`  map shot failed (${(e as Error).message}); using a stick-figure shot instead`);
      sh.style = 'stick-figure'; sh.spec = fallbackSpec(shots[board.shots.indexOf(sh)].text);
    }
  }

  // The cinematic style is one continuous film over the whole voiceover, rendered by the Python engine.
  const cine = board.style === 'cinematic' || board.shots.some((sh) => sh.style === 'cinematic');
  let joined = path.join(work, 'joined.mp4');
  let assText = '';
  let engineSfx: string | null = null;
  let credits: CinematicCredits | undefined;
  if (cine) {
    board.style = 'cinematic';
    board.shots.forEach((sh) => { sh.style = 'cinematic'; });
    const film = await renderCinematic({ shots, specs: board.shots.map((sh) => sh.spec), words: voice.words, total, dir: o.dir });
    joined = film.video; engineSfx = film.sfx; credits = film.credits;
    assText = captionsAss(voice.words);
  } else {
    const browser = await launchBrowser();
    const clips: string[] = [];
    const lengths = shots.map((s, i) => (s.end - s.start) + (i < shots.length - 1 ? XF : 0));
    try {
      // 3D diorama shots are CPU-heavy (WebGL on SwiftShader): on GitHub's 2-core runners, parallel browsers starve each
      // other, so a short with diorama shots renders them two at a time with a longer time limit per shot.
      const heavy = board.shots.some((s) => s.style === 'diorama');
      const workers = Number(process.env.RENDER_WORKERS || (heavy ? Math.min(2, os.cpus().length) : 3));
      await pool(board.shots, workers, async (sh, i) => {
        const out = path.join(work, `shot-${String(i).padStart(2, '0')}.mp4`);
        const t0 = Date.now();
        try {
          await renderClip(browser, sh.style, { ...fitSpec(sh.style, sh.spec, lengths[i]), ...(sh.style === 'diorama' ? { t0: shots[i].start } : {}) }, out, { maxSeconds: Number(process.env.SHOT_TIME_LIMIT || (sh.style === 'diorama' ? 1200 : 420)) });
        } catch (e) {
          console.warn(`  shot ${i + 1} (${sh.style}) failed: ${(e as Error).message.slice(0, 300)}. Using a stick-figure shot instead.`);
          sh.style = 'stick-figure'; sh.spec = fallbackSpec(shots[i].text);
          await renderClip(browser, 'stick-figure', fitSpec('stick-figure', sh.spec, lengths[i]), out);
        }
        clips[i] = out;
        console.log(`  shot ${i + 1}/${shots.length} ${sh.style} ${lengths[i].toFixed(1)}s rendered in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
      });
      // The diorama look uses one-word pill captions near the top (CAPTION_STYLE=pill or classic overrides it).
      const capStyle = process.env.CAPTION_STYLE || (board.style === 'diorama' ? 'pill' : 'classic');
      assText = capStyle === 'pill' ? await pillCaptionsAss(voice.words, browser) : captionsAss(voice.words);
    } finally {
      await browser.close(); stopServer();
    }

    // Join the shots with whip slides (each clip is XF longer than its shot, so cuts land on the voice).

    if (clips.length === 1) await run('ffmpeg', ['-v', 'error', '-y', '-i', clips[0], '-c', 'copy', joined]);
    else {
      const inputs = clips.flatMap((c) => ['-i', c]);
      const f: string[] = []; let prev = '[0:v]'; let acc = lengths[0];
      for (let i = 1; i < clips.length; i++) {
        const outLabel = i === clips.length - 1 ? '[v]' : `[x${i}]`;
        f.push(`${prev}[${i}:v]xfade=transition=${i % 3 === 2 ? 'slideup' : 'slideleft'}:duration=${XF}:offset=${(acc - XF).toFixed(3)}${outLabel}`);
        acc += lengths[i] - XF; prev = outLabel;
      }
      await run('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', f.join(';'), '-map', '[v]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '30', joined]);
    }
  }

  // Music, sound effects, captions and the final mix.
  const cuts = shots.slice(1).map((s) => s.start);
  const musicFile = path.join(work, 'music.wav'), sfxFile = path.join(work, 'sfx.wav'), assFile = path.join(work, 'captions.ass');
  const music = await makeMusicAndSfx({ seconds: total, cuts: cine ? [] : cuts, seed: o.seed, musicFile, sfxFile: engineSfx ? path.join(work, 'sfx-unused.wav') : sfxFile });
  const fxFile = engineSfx ?? sfxFile;
  await writeFile(assFile, assText || captionsAss(voice.words));
  const out = path.join(o.dir, 'video.mp4');
  const esc = (p: string) => p.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
  await run('ffmpeg', ['-v', 'error', '-y', '-i', joined, '-i', voice.file, '-i', musicFile, '-i', fxFile, '-filter_complex', [
    `[0:v]ass='${esc(assFile)}':fontsdir='${esc(path.join(animateDir, 'fonts'))}'[v]`,
    `[1:a]aresample=48000,highpass=f=90,acompressor=threshold=0.125:ratio=3:attack=5:release=80,apad,asplit=2[vo][key]`,
    `[2:a]aresample=48000,volume=0.30[mu]`,
    `[mu][key]sidechaincompress=threshold=0.02:ratio=8:attack=15:release=350[duck]`,
    `[3:a]aresample=48000,${engineSfx ? 'pan=mono|c0=0.5*c0+0.5*c1,volume=0.7' : 'volume=0.8'}[fx]`,
    `[vo][duck][fx]amix=inputs=3:duration=first:normalize=0,atrim=0:${total.toFixed(2)},afade=t=out:st=${Math.max(0, total - 0.5).toFixed(2)}:d=0.5,alimiter=limit=0.8,loudnorm=I=-14:TP=-1.5:LRA=9[a]`,
  ].join(';'), '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', cine ? '22' : '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-t', total.toFixed(2), '-movflags', '+faststart', out]);
  return { file: out, seconds: total, storyboard: board, shots, music, credits };
}
