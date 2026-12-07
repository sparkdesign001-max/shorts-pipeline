// Step 2 of 2: run ONLY after a human approved this specific video.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.js';
import { uploadToYouTube } from './publish/youtube.js';
import { uploadToInstagram } from './publish/instagram.js';
import { upsertHistory } from './history.js';

// Google/Meta errors often say only "Unauthorized"; the response body names the real cause
// (e.g. invalid_client = wrong client ID/secret, invalid_grant = expired or revoked refresh token).
function describe(e: unknown): string {
  const err = e as { message?: string; response?: { data?: any } };
  const d = err.response?.data;
  const detail = d?.error_description ?? d?.error?.message ?? (typeof d?.error === 'string' ? d.error : undefined);
  const code = typeof d?.error === 'string' ? d.error : undefined;
  return [err.message, code && code !== detail ? code : undefined, detail].filter(Boolean).join(' | ');
}

async function main() {
  const id = process.argv[2];
  const targets = (process.argv[3] ?? 'youtube,instagram').split(',');
  if (!id) throw new Error('Usage: npm run publish -- <video-id> [youtube,instagram]');
  const dir = path.resolve(config.outputDir, id);
  const meta = JSON.parse(await readFile(path.join(dir, 'meta.json'), 'utf8'));
  const video = path.join(dir, 'video.mp4');
  const result: Record<string, unknown> = {};
  const errors: string[] = [];

  if (targets.includes('youtube')) {
    try { result.youtube = await uploadToYouTube(video, meta); console.log('YouTube:', result.youtube); }
    catch (e) { errors.push(`YouTube: ${describe(e)}`); }
  }
  if (targets.includes('instagram')) {
    try { result.instagram = await uploadToInstagram(video, id, meta.caption); console.log('Instagram:', result.instagram); }
    catch (e) { errors.push(`Instagram: ${describe(e)}`); }
  }
  await writeFile(path.join(dir, 'published.json'), JSON.stringify({ ...result, errors, at: new Date().toISOString() }, null, 2));
  await upsertHistory({ id, topic: meta.topic, createdAt: meta.createdAt ?? new Date().toISOString(), publishedAt: new Date().toISOString(),
    youtube: (result.youtube as any)?.url, instagram: (result.instagram as any)?.url });
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
}

main().catch((e) => { console.error(e); process.exit(1); });
