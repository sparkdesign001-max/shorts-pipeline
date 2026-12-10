// Satisfying / ASMR shorts: one looping scene from animate/satisfying (ring, galton, slice, dominoes), no voice,
// with sound effects built in code from the scene's own hit list (window.EVENTS) over a soft pad.
import { writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { launchBrowser, renderClip, stopServer, type ClipEvent } from './animate/clip.js';
import { SR, rng, biquad, buf, place, midi, noise, pop, sparkle, thud, glock, wav } from './animate/audio.js';
import { sample } from './animate/samples.js';

export const SCENES = ['ring', 'galton', 'slice', 'dominoes'] as const;
export type Scene = (typeof SCENES)[number];

// Pentatonic notes, so any run of hits sounds musical.
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

function crunch(sec: number, R: () => number) {
  // kinetic sand being cut: dense grainy noise, band-passed, with tiny random crackles
  const n = noise(sec, R), x = biquad(biquad(n, 'bp', 2400, 0.7), 'hp', 700), y = buf(sec);
  for (let i = 0; i < y.length; i++) {
    const k = i / y.length, env = Math.min(1, k * 12) * (1 - k) ** 0.6;
    y[i] = x[i] * env * (0.6 + 0.8 * (R() < 0.02 ? 1 : 0.4)) * 1.4;
  }
  return y;
}
function click(R: () => number, bright = 1) {
  const sec = 0.05, x = buf(sec), n = biquad(noise(sec, R), 'bp', 3200 * bright, 2);
  for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = n[i] * Math.exp(-t * 160) * 3 + Math.sin(2 * Math.PI * 1800 * bright * t) * Math.exp(-t * 120) * 0.4; }
  return x;
}

export function satisfyingAudio(events: ClipEvent[], seconds: number, seed: number): Float32Array {
  const R = rng(seed), out = buf(seconds + 0.5), root = 60 + Math.floor(R() * 5);
  // soft pad bed (two detuned sines on a slow chord)
  const chord = [root - 12, root - 5, root + 4];
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, env = Math.min(1, t / 1.5) * Math.min(1, (seconds - t) / 1.2 + 0.001);
    let v = 0; for (const m of chord) { const f = midi(m); v += Math.sin(2 * Math.PI * f * t) + Math.sin(2 * Math.PI * f * 1.003 * t); }
    out[i] = v * 0.012 * Math.max(0, env);
  }
  let lastTick = -1;
  for (const e of events) {
    switch (e.type) {
      case 'note': { const m = root + 12 + SCALE[e.v % SCALE.length] + 12 * Math.floor((e.v % 22) / 11); place(out, glock(m, 0.9), e.t, 0.5); break; }
      // recorded-style takes from assets/sfx where there are some; the code-made sound otherwise
      case 'tick': if (e.t - lastTick > 0.03) { place(out, sample('tick', R) ?? click(R, 0.8 + e.v * 0.05), e.t, 0.22); lastTick = e.t; } break;
      case 'land': place(out, sample('land', R) ?? pop(500 + e.v * 40), e.t, 0.3); break;
      case 'crunch': { const c = sample('crunch', R); place(out, c ?? crunch(e.v || 0.4, R), e.t, c ? 0.8 : 0.7); if (c) place(out, crunch(e.v || 0.4, R), e.t, 0.35); break; }
      case 'thud': place(out, sample('thud', R) ?? thud(90, 0.3, R), e.t, 0.6); break;
      case 'click': { const c = sample('click', R); place(out, c ?? click(R, 0.9 + (e.v % 12) * 0.03), e.t, c ? 0.55 : 0.6); if (!c) place(out, thud(160, 0.08, R), e.t, 0.15); break; }
      case 'finale': place(out, sample('sparkle', R) ?? sparkle(), e.t, 0.6); break;
    }
  }
  return out;
}

const run = (args: string[]) => new Promise<void>((res, rej) => {
  const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
  p.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`))));
});

export async function makeSatisfying(o: { dir: string; scene: Scene; seconds: number; spec: Record<string, unknown>; overlay?: string; seed?: number }): Promise<{ file: string; seconds: number; events: number }> {
  const seed = o.seed ?? Math.floor(Math.random() * 1e6);
  const clip = path.join(o.dir, 'clip.mp4');
  const browser = await launchBrowser();
  let r;
  try {
    r = await renderClip(browser, 'satisfying' as never, { seed: seed % 997, ...o.spec, scene: o.scene, duration: o.seconds, title: o.overlay ?? '' }, clip, { maxSeconds: Number(process.env.SHOT_TIME_LIMIT || 600) });
  } finally { await browser.close(); stopServer(); }
  const audio = path.join(o.dir, 'sfx.wav');
  await writeFile(audio, wav(satisfyingAudio(r.events, r.seconds, seed)));
  const file = path.join(o.dir, 'video.mp4');
  await run(['-i', clip, '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
    '-af', `afade=t=out:st=${Math.max(0, r.seconds - 0.4).toFixed(2)}:d=0.4,loudnorm=I=-16:TP=-1.5`, '-shortest', file]);
  return { file, seconds: r.seconds, events: r.events.length };
}
