// The realistic look: diorama shots are rendered in Blender (animate/realistic) from the same spec, spread over many
// GitHub runners, and this side only draws labels and captions over the finished pictures. Two steps around that render:
//   writeScene    before it: one scene.json with every diorama shot's spec, start and length on the reel's clock
//   photoShots    after it: which picture each frame of a shot shows, or null when too much is missing (then the reel keeps
//                 the toy look, so a failed render never stops a post)
import { readdir, writeFile } from 'node:fs/promises';
import type { Storyboard } from './storyboard.js';

export const SCENE_FPS = 30;
export type SceneShot = { t0: number; len: number; spec?: Record<string, unknown> };

export function sceneShots(board: Storyboard, starts: number[], lengths: number[]): SceneShot[] {
  return board.shots.map((s, i) => ({ t0: starts[i], len: lengths[i], ...(s.style === 'diorama' ? { spec: s.spec } : {}) }));
}
export async function writeScene(file: string, shots: SceneShot[]): Promise<number> {
  await writeFile(file, JSON.stringify({ fps: SCENE_FPS, shots }));
  return shots.reduce((n, s) => n + (s.spec ? Math.round(s.len * SCENE_FPS) : 0), 0);
}

// Every frame gets its own picture or the nearest one. Up to MAX_MISSING of a shot may be bridged, never more than
// MAX_GAP frames in a row.
const MAX_MISSING = 0.35, MAX_GAP = 3;
export function bridge(have: Set<number>, n: number): number[] | null {
  const out: number[] = []; let missing = 0;
  for (let f = 0; f < n; f++) {
    let d = 0; while (d <= MAX_GAP && !have.has(f - d) && !have.has(f + d)) d++;
    if (d > MAX_GAP) return null;
    if (d) missing++;
    out.push(have.has(f - d) ? f - d : f + d);
  }
  return missing > n * MAX_MISSING ? null : out;
}
export async function photoShots(dir: string, shots: SceneShot[]): Promise<({ urls: string[]; fps: number } | null)[] | null> {
  const files = await readdir(dir).catch(() => [] as string[]);
  const have = shots.map(() => new Set<number>());
  for (const f of files) { const m = f.match(/^(\d+)-(\d+)\.jpg$/); if (m) have[Number(m[1])]?.add(Number(m[2])); }
  const out: ({ urls: string[]; fps: number } | null)[] = [];
  for (const [i, s] of shots.entries()) {
    if (!s.spec) { out.push(null); continue; }
    const n = Math.round(s.len * SCENE_FPS), pick = bridge(have[i], n);
    if (!pick) { console.warn(`Realistic frames: shot ${i + 1} has only ${have[i].size} of ${n}. Using the toy look for this reel.`); return null; }
    if (have[i].size < n) console.log(`Realistic frames: shot ${i + 1} has ${have[i].size} of ${n}, bridging the rest.`);
    out.push({ fps: SCENE_FPS, urls: pick.map((f) => `/photo/${String(i).padStart(2, '0')}-${String(f).padStart(4, '0')}.jpg`) });
  }
  return out;
}
