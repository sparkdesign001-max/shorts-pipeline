import { writeFile } from 'node:fs/promises';
import path from 'node:path';

// Stock footage. Uses Pixabay if PIXABAY_API_KEY is set, else Pexels if
// PEXELS_API_KEY is set. With neither, segments get animated gradient
// backgrounds instead, so a missing key never breaks the run.
export type Clip = { file: string; credit: string; url: string; source: 'Pixabay' | 'Pexels' } | null;
type Found = { id: string; link: string; credit: string; url: string; source: 'Pixabay' | 'Pexels' };

export const stockSource = (): 'Pixabay' | 'Pexels' | null =>
  process.env.PIXABAY_API_KEY ? 'Pixabay' : process.env.PEXELS_API_KEY ? 'Pexels' : null;

type PixabayRendition = { url: string; width: number; height: number; size: number };
type PixabayHit = { id: number; pageURL: string; user: string; videos: Record<'large' | 'medium' | 'small' | 'tiny', PixabayRendition> };

async function searchPixabay(query: string, used: Set<string>): Promise<Found | null> {
  const qs = new URLSearchParams({
    key: process.env.PIXABAY_API_KEY!, q: query.slice(0, 100), video_type: 'film',
    safesearch: 'true', per_page: '20', min_height: '1080',
  });
  const res = await fetch(`https://pixabay.com/api/videos/?${qs}`);
  if (!res.ok) throw new Error(`Pixabay returned ${res.status}`);
  const { hits } = (await res.json()) as { hits: PixabayHit[] };
  // Most Pixabay clips are landscape; the renderer crops them to 9:16.
  // Prefer portrait clips when there are any.
  const sorted = [...hits].sort((a, b) =>
    Number(b.videos.medium.height > b.videos.medium.width) - Number(a.videos.medium.height > a.videos.medium.width));
  const hit = sorted.find((h) => !used.has(`pixabay-${h.id}`));
  if (!hit) return null;
  // 4K crops to a sharp 9:16 frame; fall back to 1080p if 4K is missing or huge.
  const large = hit.videos.large;
  const pick = large?.url && large.size > 0 && large.size < 80_000_000 ? large : hit.videos.medium;
  return { id: `pixabay-${hit.id}`, link: pick.url, credit: hit.user, url: hit.pageURL, source: 'Pixabay' };
}

type PexelsFile = { link: string; width: number; height: number; file_type: string };
type PexelsVideo = { id: number; url: string; user: { name: string }; video_files: PexelsFile[] };

async function searchPexels(query: string, used: Set<string>): Promise<Found | null> {
  const url = `https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&orientation=portrait&size=medium&per_page=15`;
  const res = await fetch(url, { headers: { Authorization: process.env.PEXELS_API_KEY! } });
  if (!res.ok) throw new Error(`Pexels returned ${res.status}`);
  const { videos } = (await res.json()) as { videos: PexelsVideo[] };
  const video = videos.find((v) => !used.has(`pexels-${v.id}`));
  if (!video) return null;
  const files = video.video_files
    .filter((f) => f.file_type === 'video/mp4' && f.height >= f.width)
    .sort((a, b) => Math.abs(a.height - 1920) - Math.abs(b.height - 1920));
  const pick = files[0] ?? video.video_files[0];
  return { id: `pexels-${video.id}`, link: pick.link, credit: video.user.name, url: video.url, source: 'Pexels' };
}

export async function findClip(query: string, dir: string, index: number, used: Set<string>): Promise<Clip> {
  const source = stockSource();
  if (!source) return null;
  const found = source === 'Pixabay' ? await searchPixabay(query, used) : await searchPexels(query, used);
  if (!found) return null;
  used.add(found.id);
  const res = await fetch(found.link);
  if (!res.ok) throw new Error(`Download from ${source} failed: ${res.status}`);
  const file = `clip-${String(index).padStart(2, '0')}.mp4`;
  await writeFile(path.join(dir, file), Buffer.from(await res.arrayBuffer()));
  return { file, credit: found.credit, url: found.url, source: found.source };
}
