// Background music for a short. MUSIC_SOURCE (default mix):
//   mix        rotates by seed: two of three shorts get an earshot loop, one gets the code-made underscore.
// Or start from one of these and fall back down the list:
//   openverse  a CC0 music track from Openverse (api.openverse.org): public domain, no credit needed and the lowest
//              risk of a copyright claim. Looped or cut to length.
//   earshot    one of the loops in assets/music (rendered with earshot from public-domain recordings).
//   synth      nothing here: the caller makes its own plucked underscore in code.
import { readdirSync } from 'node:fs';
import { writeFile, mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type MusicCredit = { source: string; title: string; creator: string; license: string; url: string };
const assets = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/music');
const MOODS = ['lofi', 'ambient', 'piano', 'guitar', 'chill', 'electronic', 'beat', 'calm'];

const ffmpeg = (args: string[]) => new Promise<void>((res, rej) => {
  const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
  p.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`))));
});

// Loops or cuts a track to `seconds`, levels it and writes 44.1 kHz mono wav.
async function fit(src: string, seconds: number, out: string) {
  await ffmpeg(['-stream_loop', '-1', '-i', src, '-t', seconds.toFixed(2), '-ac', '1', '-ar', '44100',
    '-af', `loudnorm=I=-20:TP=-2,afade=t=in:d=0.6,afade=t=out:st=${Math.max(0, seconds - 1.2).toFixed(2)}:d=1.2`, '-c:a', 'pcm_s16le', out]);
}

type Hit = { title?: string; creator?: string; license?: string; url?: string; foreign_landing_url?: string; duration?: number | null; source?: string };

async function search(q: string): Promise<Hit[]> {
  // Anonymous requests are limited to 20 results a page; more returns 401.
  const api = `https://api.openverse.org/v1/audio/?q=${encodeURIComponent(q)}&license=cc0&category=music&page_size=20`;
  const res = await fetch(api, { headers: { 'User-Agent': 'shorts-pipeline/1.0 (automated video renderer)' }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`Openverse ${res.status}`);
  const hits = ((await res.json()) as { results?: Hit[] }).results ?? [];
  // Only CC0, and long enough to sit under a short without looping too obviously.
  return hits.filter((h) => h.url && h.license === 'cc0' && (h.duration ?? 0) >= 12_000 && (h.duration ?? 0) <= 600_000);
}

async function fromOpenverse(seconds: number, seed: number, out: string, work: string): Promise<MusicCredit | null> {
  // CC0 music is scarce, so try a few moods (starting from this short's) before giving up.
  let ok: Hit[] = [], q = '';
  for (let k = 0; k < 4 && !ok.length; k++) { q = MOODS[(seed + k) % MOODS.length]; ok = await search(q); }
  if (!ok.length) ok = await search('music');
  if (!ok.length) throw new Error('no CC0 music found');
  console.log(`Openverse: ${ok.length} CC0 tracks for "${q}"`);
  const h = ok[seed % ok.length];
  const file = path.join(work, 'music-src' + (path.extname(new URL(h.url!).pathname) || '.mp3'));
  const dl = await fetch(h.url!, { headers: { 'User-Agent': 'shorts-pipeline/1.0' }, signal: AbortSignal.timeout(60_000) });
  if (!dl.ok) throw new Error(`download ${dl.status}`);
  await writeFile(file, Buffer.from(await dl.arrayBuffer()));
  await fit(file, seconds, out);
  return { source: `Openverse (${h.source ?? 'unknown'})`, title: h.title ?? 'Untitled', creator: h.creator ?? 'unknown', license: 'CC0', url: h.foreign_landing_url ?? h.url! };
}

async function fromEarshot(seconds: number, seed: number, out: string): Promise<MusicCredit | null> {
  const files = readdirSync(assets).filter((f) => /\.(ogg|wav|mp3)$/.test(f)).sort();
  if (!files.length) return null;
  const f = files[seed % files.length];
  await fit(path.join(assets, f), seconds, out);
  return { source: 'earshot loop (public-domain recordings)', title: f.replace(/\.\w+$/, ''), creator: 'earshot', license: 'free for any use', url: 'https://github.com/Leonxlnx/earshot' };
}

// `loop`: never the code-made underscore under "mix", for reels where the music is all there is to hear.
// Writes music to `out` and returns its credit, or returns null when the caller should make its own.
export async function pickMusic(o: { seconds: number; seed: number; out: string; loop?: boolean }): Promise<MusicCredit | null> {
  let start = (process.env.MUSIC_SOURCE || 'mix').toLowerCase();
  // Openverse turned out to hold almost no CC0 music (December 2026 tests found none), so it's opt-in.
  if (start === 'mix') { if (o.seed % 3 === 0 && !o.loop) return null; start = 'earshot'; }
  const work = path.dirname(o.out);
  await mkdir(work, { recursive: true });
  if (start === 'openverse') {
    try { const c = await fromOpenverse(o.seconds, o.seed, o.out, work); console.log(`Music: "${c!.title}" by ${c!.creator} (CC0, ${c!.source})`); return c; }
    catch (e) { console.warn(`Openverse music unavailable (${(e as Error).message}); using a bundled loop`); }
  }
  if (start === 'openverse' || start === 'earshot') {
    try { const c = await fromEarshot(o.seconds, o.seed, o.out); if (c) { console.log(`Music: ${c.title}`); return c; } }
    catch (e) { console.warn(`Bundled music failed (${(e as Error).message}); making music in code`); }
  }
  return null;
}
