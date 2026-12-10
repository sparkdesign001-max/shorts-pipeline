// The `cinematic` style: a narrated documentary reel drawn by the cinematic-film engine
// (animate/cinematic, from github.com/Moh4696/cinematic-skill, MIT). Unlike the other styles it is one
// continuous camera over one board, so the whole short renders in one go from every shot's spec.
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { animateDir } from './clip.js';
import type { Shot } from './storyboard.js';

type Word = { w: string; s: number; e: number; line: number };
export type CinematicCredits = { photos: { id: string; what: string; credit: string; license: string; source: string }[]; recreations: string[] };

function run(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'inherit', 'pipe'] });
    let err = ''; p.stderr.on('data', (d) => { err += d; process.stderr.write(d); });
    p.on('close', (code) => code === 0 ? resolve() : reject(new Error(`${cmd} failed (${code}): ${err.slice(-1500)}`)));
  });
}

export async function renderCinematic(o: { shots: Shot[]; specs: Record<string, unknown>[]; words: Word[]; total: number; dir: string }):
  Promise<{ video: string; sfx: string; credits: CinematicCredits }> {
  const proj = path.join(o.dir, 'film');
  await mkdir(proj, { recursive: true });
  const first = o.specs[0] ?? {};
  const lines = o.shots.map((sh, i) => {
    const ws = o.words.filter((w) => w.line === i);
    return {
      text: sh.text,
      start: Number((ws[0]?.s ?? sh.start).toFixed(3)),
      end: Number((ws.at(-1)?.e ?? sh.end).toFixed(3)),
      words: ws.map((w) => ({ w: w.w, s: Number(w.s.toFixed(3)), e: Number(w.e.toFixed(3)) })),
      spec: o.specs[i] ?? {},
    };
  });
  const job = { total: Number(o.total.toFixed(3)), look: first.look ?? 'wall', grade: first.grade ?? 'bw', strings: first.strings ?? true, lines };
  const jobFile = path.join(proj, 'job.in.json');
  await writeFile(jobFile, JSON.stringify(job, null, 1));
  const video = path.join(o.dir, 'shots', 'film.mp4');
  await mkdir(path.dirname(video), { recursive: true });
  const py = process.env.PYTHON || 'python3';
  await run(py, [path.join(animateDir, 'cinematic', 'make_film.py'), '--job', jobFile, '--project', proj, '--out', video,
    ...(process.env.CINEMATIC_WORKERS ? ['--workers', process.env.CINEMATIC_WORKERS] : []),
    ...(process.env.CINEMATIC_OFFLINE ? ['--offline'] : [])]);
  const credits = JSON.parse(await readFile(path.join(proj, 'credits.json'), 'utf8')) as CinematicCredits;
  return { video, sfx: path.join(proj, 'audio', 'sfx.wav'), credits };
}

// "Images: Wikimedia Commons. P01 Neil Armstrong: NASA, Public domain; ..." for the post's description.
export function creditLine(c: CinematicCredits): string {
  if (!c.photos.length) return '';
  const short = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 60);
  return 'Images via Wikimedia Commons: ' + c.photos.map((p) => `${short(p.credit) || 'unknown'} (${p.license || 'see source'})`).join('; ') + '.';
}
