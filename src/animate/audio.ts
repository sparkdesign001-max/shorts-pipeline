// Music and sound effects made in code (no samples, nothing to license), in the spirit of the stick-figure
// engine's audio.py: a quiet plucked underscore, a whoosh on every transition, pops and a sparkle at the end.
import { writeFile } from 'node:fs/promises';
import { sample } from './samples.js';
import { pickMusic, type MusicCredit } from './music.js';

const SR = 44100;

function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }

// RBJ biquad filters
function biquad(x: Float32Array, kind: 'lp' | 'hp' | 'bp', f: number, q = 0.707): Float32Array {
  const w = (2 * Math.PI * Math.min(f, SR * 0.45)) / SR, c = Math.cos(w), s = Math.sin(w), a = s / (2 * q);
  let b0, b1, b2;
  if (kind === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; }
  else if (kind === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; }
  else { b0 = a; b1 = 0; b2 = -a; }
  const a0 = 1 + a, a1 = -2 * c, a2 = 1 - a;
  const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}
const buf = (sec: number) => new Float32Array(Math.max(1, Math.round(sec * SR)));
function place(dst: Float32Array, src: Float32Array, at: number, g = 1) {
  const i0 = Math.round(at * SR);
  for (let i = 0; i < src.length; i++) { const j = i0 + i; if (j >= 0 && j < dst.length) dst[j] += src[i] * g; }
}
const midi = (m: number) => 440 * 2 ** ((m - 69) / 12);

function noise(sec: number, R: () => number) { const x = buf(sec); for (let i = 0; i < x.length; i++) x[i] = R() * 2 - 1; return x; }
function whoosh(sec: number, R: () => number) {
  const n = noise(sec, R), lo = biquad(n, 'bp', 600, 0.8), hi = biquad(n, 'bp', 3000, 0.8), x = buf(sec);
  for (let i = 0; i < x.length; i++) { const k = i / x.length; x[i] = (lo[i] * (1 - k) + hi[i] * k) * Math.sin(Math.PI * k) ** 1.5 * 1.8; }
  return x;
}
function pop(f: number) { const x = buf(0.12); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; ph += (f * (1 + 20 * t)) / SR; x[i] = Math.sin(2 * Math.PI * ph) * Math.exp(-t * 40); } return x; }
function chime(f: number, sec = 0.8) { const x = buf(sec); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 2.01 * t) + 0.3 * Math.sin(2 * Math.PI * f * 3 * t)) * Math.exp(-t * 6) * Math.min(1, t / 0.003) * 0.5; } return x; }
function sparkle() { const x = buf(0.8); [2093, 2637, 3136, 4186].forEach((f, i) => place(x, chime(f, 0.5), i * 0.05, 0.5)); return x; }
function thud(f0 = 70, sec = 0.35, R: () => number) {
  const x = buf(sec); let ph = 0; const nz = biquad(noise(sec, R), 'lp', 900);
  for (let i = 0; i < x.length; i++) { const t = i / SR; ph += (f0 * (1 + 1.5 * Math.exp(-t * 30))) / SR; x[i] = Math.sin(2 * Math.PI * ph) * Math.exp(-t * 12) + nz[i] * Math.exp(-t * 40) * 0.6; }
  return x;
}
// Karplus-Strong pluck, filtered like a pizzicato string
const pluckCache = new Map<string, Float32Array>();
function pizz(m: number, sec = 0.5, R: () => number) {
  const key = `${m}-${sec}`; const hit = pluckCache.get(key); if (hit) return hit;
  const f = midi(m), p = Math.max(2, Math.round(SR / f)), ring = new Float32Array(p), x = buf(sec);
  for (let i = 0; i < p; i++) ring[i] = R() * 2 - 1;
  for (let i = 0; i < x.length; i++) { const j = i % p; x[i] = ring[j]; ring[j] = 0.5 * (ring[j] + ring[(j + 1) % p]) * 0.995; }
  let y = biquad(x, 'bp', 900, 0.5); let peak = 1e-9;
  for (let i = 0; i < y.length; i++) { y[i] *= Math.exp((-i / SR) * 7); peak = Math.max(peak, Math.abs(y[i])); }
  y = y.map((v) => v / peak); pluckCache.set(key, y); return y;
}
function glock(m: number, sec = 1.0) { const f = midi(m), x = buf(sec); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t * 6)) * Math.exp(-t * 3.5) * Math.min(1, t / 0.002) * 0.5; } return x; }

// Chord progressions: [bass root, chord tones] in MIDI
const PROGS = [
  [[38, [62, 66, 69]], [43, [62, 67, 71]], [45, [61, 64, 69]], [38, [62, 66, 69]]],   // D G A D
  [[36, [60, 64, 67]], [45, [60, 64, 69]], [41, [60, 65, 69]], [43, [62, 67, 71]]],   // C Am F G
  [[41, [65, 69, 72]], [38, [62, 65, 69]], [46, [62, 65, 70]], [36, [60, 64, 67]]],   // F Dm Bb C
] as [number, number[]][][];

export async function makeMusicAndSfx(o: { seconds: number; cuts: number[]; seed: number; musicFile: string; sfxFile: string }): Promise<MusicCredit | null> {
  const R = rng(o.seed);
  const N = Math.round(o.seconds * SR);
  const music = new Float32Array(N), sfx = new Float32Array(N);
  const prog = PROGS[o.seed % PROGS.length];
  const beat = 60 / (100 + (o.seed % 12));
  const shift = [0, 2, -3][o.seed % 3];
  for (let t = 0, bar = 0; t < o.seconds - 0.1; t += 4 * beat, bar++) {
    const [root, chord] = prog[bar % 4];
    place(music, pizz(root + shift, 0.5, R), t, 0.9); place(music, pizz(root + shift + 7, 0.5, R), t + 2 * beat, 0.7);
    for (const b of [1, 3]) for (const m of chord) place(music, pizz(m - 12 + shift, 0.3, R), t + b * beat, 0.25);
    if (bar % 2 === 1) [[0, 2], [0.5, 1], [1, 0], [2, 1]].forEach(([b, k]) => place(music, glock(chord[k] + 12 + shift), t + b * beat, 0.22));
  }
  // ending: a held chord and a sparkle
  const [lastRoot, lastChord] = prog[0];
  for (const m of lastChord) place(music, glock(m + 12 + shift, 1.4), Math.max(0, o.seconds - 1.6), 0.25);
  place(music, pizz(lastRoot + shift, 0.8, R), Math.max(0, o.seconds - 1.6), 0.8);
  // sfx: whoosh into every cut, a soft pop as the new shot lands, a thud on the hook, sparkle at the end
  // Recorded-style takes from assets/sfx when there are some, otherwise the ones made in code.
  place(sfx, thud(65, 0.4, R), 0.05, 0.35);
  for (const c of o.cuts) {
    const w = sample('whoosh', R), p = sample('pop', R);
    place(sfx, w ?? whoosh(0.32, R), c - (w ? 0.15 : 0.2), w ? 0.45 : 0.32);
    place(sfx, p ?? pop(520 + R() * 300), c + 0.12, p ? 0.25 : 0.18);
  }
  const sp = sample('sparkle', R);
  place(sfx, sp ?? sparkle(), Math.max(0, o.seconds - 1.5), sp ? 0.4 : 0.3);
  await writeFile(o.sfxFile, wav(sfx));
  const credit = await pickMusic({ seconds: o.seconds, seed: o.seed, out: o.musicFile }).catch(() => null);
  if (!credit) await writeFile(o.musicFile, wav(biquad(music, 'lp', 6000)));
  return credit;
}

function wav(x: Float32Array): Buffer {
  let peak = 1e-9; for (const v of x) peak = Math.max(peak, Math.abs(v));
  const g = peak > 0.95 ? 0.95 / peak : 1;
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i] * g)) * 32767), 44 + i * 2);
  return b;
}

// Shared with the satisfying videos (src/satisfying.ts).
export { SR, rng, biquad, buf, place, midi, noise, pop, chime, sparkle, thud, glock, wav };
