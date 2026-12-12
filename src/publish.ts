// Step 2 of 2: posts a finished video. Runs right after creation when AUTO_PUBLISH is on (default),
// or when the owner comments /publish on its issue.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.js';
import { uploadToYouTube } from './publish/youtube.js';
import { uploadToInstagram } from './publish/instagram.js';
import { upsertHistory } from './history.js';
import { cleanCaption, instagramCaption } from './igcaption.js';

async function main() {
  const id = process.argv[2];
  const targets = (process.argv[3] ?? 'youtube,instagram').split(',');
  if (!id) throw new Error('Usage: npm run publish -- <video-id> [youtube,instagram]');
  const dir = path.resolve(config.outputDir, id);
  const meta = JSON.parse(await readFile(path.join(dir, 'meta.json'), 'utf8'));
  const video = path.join(dir, 'video.mp4');
  // Keep links from earlier runs, so retrying one platform doesn't drop the other.
  const prev = JSON.parse(await readFile(path.join(dir, 'published.json'), 'utf8').catch(() => '{}'));
  const result: Record<string, unknown> = { youtube: prev.youtube, instagram: prev.instagram };
  const errors: string[] = [];

  if (targets.includes('youtube')) {
    try { result.youtube = await uploadToYouTube(video, meta); console.log('YouTube:', result.youtube); }
    catch (e) { errors.push(`YouTube: ${(e as Error).message}`); }
  }
  if (targets.includes('instagram')) {
    try { result.instagram = await uploadToInstagram(video, id, cleanCaption(meta.caption ?? instagramCaption(meta))); console.log('Instagram:', result.instagram); }
    catch (e) { errors.push(`Instagram: ${(e as Error).message}`); }
  }
  await writeFile(path.join(dir, 'published.json'), JSON.stringify({ ...result, errors, at: new Date().toISOString() }, null, 2));
  await upsertHistory({ id, topic: meta.topic, createdAt: meta.createdAt ?? new Date().toISOString(), publishedAt: new Date().toISOString(),
    youtube: (result.youtube as any)?.url, instagram: (result.instagram as any)?.url });
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
}

main().catch((e) => { console.error(e); process.exit(1); });
