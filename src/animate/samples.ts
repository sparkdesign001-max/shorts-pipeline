// Recorded-style sound effects rendered once with earshot (github.com/Leonxlnx/earshot, MIT; its output is free for
// any use, commercial too, and is built from public-domain recordings). They live in assets/sfx/<kind>/*.wav as
// 44.1 kHz mono 16-bit files. Missing kinds fall back to the sounds made in code.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/sfx');
const cache = new Map<string, Float32Array[]>();

function readWav(file: string): Float32Array {
  const b = readFileSync(file);
  let i = 12, fmtOk = false;
  while (i + 8 <= b.length) {
    const id = b.toString('ascii', i, i + 4), size = b.readUInt32LE(i + 4);
    if (id === 'fmt ') fmtOk = b.readUInt16LE(i + 8) === 1 && b.readUInt16LE(i + 10) === 1 && b.readUInt16LE(i + 22) === 16;
    if (id === 'data') {
      if (!fmtOk) throw new Error(`${file}: expected 16-bit mono PCM`);
      const n = Math.floor(size / 2), x = new Float32Array(n);
      for (let k = 0; k < n; k++) x[k] = b.readInt16LE(i + 8 + k * 2) / 32768;
      return x;
    }
    i += 8 + size + (size % 2);
  }
  throw new Error(`${file}: no data chunk`);
}

export function samples(kind: string): Float32Array[] {
  if (!cache.has(kind)) {
    let list: Float32Array[] = [];
    try { list = readdirSync(path.join(dir, kind)).filter((f) => f.endsWith('.wav')).sort().map((f) => readWav(path.join(dir, kind, f))); } catch { /* none */ }
    cache.set(kind, list);
  }
  return cache.get(kind)!;
}

// One take of a kind, chosen with R, or null when there are none (so callers keep their code-made sound).
export function sample(kind: string, R: () => number): Float32Array | null {
  const s = samples(kind);
  return s.length ? s[Math.floor(R() * s.length) % s.length] : null;
}
