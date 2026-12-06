import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.js';

type PexelsFile = { link: string; width: number; height: number; file_type: string };
type PexelsVideo = { id: number; url: string; user: { name: string }; video_files: PexelsFile[] };

export type Clip = { file: string; credit: string; pexelsUrl: string } | null;

export async function findClip(query: string, dir: string, index: number, usedIds: Set<number>): Promise<Clip> {
  const url = `https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&orientation=portrait&size=medium&per_page=15`;
  const res = await fetch(url, { headers: { Authorization: config.pexelsKey() } });
  if (!res.ok) throw new Error(`Pexels returned ${res.status}`);
  const { videos } = (await res.json()) as { videos: PexelsVideo[] };
  const video = videos.find((v) => !usedIds.has(v.id));
  if (!video) return null;
  usedIds.add(video.id);
  // Prefer an mp4 close to 1080x1920 to keep downloads small.
  const files = video.video_files
    .filter((f) => f.file_type === 'video/mp4' && f.height >= f.width)
    .sort((a, b) => Math.abs(a.height - 1920) - Math.abs(b.height - 1920));
  const pick = files[0] ?? video.video_files[0];
  const data = Buffer.from(await (await fetch(pick.link)).arrayBuffer());
  const file = `clip-${String(index).padStart(2, '0')}.mp4`;
  await writeFile(path.join(dir, file), data);
  return { file, credit: video.user.name, pexelsUrl: video.url };
}
