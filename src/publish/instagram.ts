import { Storage } from '@google-cloud/storage';
import path from 'node:path';
import { config } from '../config.js';

// Tokens from "API setup with Instagram login" start with IG and use
// graph.instagram.com. Newer apps only offer "Unified login", whose tokens
// (EAA...) work on graph.facebook.com with the same endpoints.
function apiBase(token: string) {
  const host = token.startsWith('IG') ? 'graph.instagram.com' : 'graph.facebook.com';
  const version = process.env.IG_API_VERSION ?? (host === 'graph.facebook.com' ? 'v23.0' : '');
  return `https://${host}${version ? '/' + version : ''}`;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function call(method: 'GET' | 'POST', p: string, params: Record<string, string>) {
  const { accessToken } = config.instagram();
  const qs = new URLSearchParams({ ...params, access_token: accessToken });
  const res = await fetch(`${apiBase(accessToken)}/${p}?${qs}`, { method });
  const body = (await res.json()) as any;
  if (!res.ok || body.error) throw new Error(`Instagram API: ${JSON.stringify(body.error ?? body)}`);
  return body;
}

// Instagram fetches the video from a URL, so host it briefly on Google Cloud
// Storage behind a 1 hour signed link and delete it after publishing.
export async function uploadToInstagram(file: string, id: string, caption: string) {
  const { userId } = config.instagram();
  const bucket = new Storage().bucket(config.gcsBucket());
  const object = bucket.file(`reels/${id}${path.extname(file)}`);
  await bucket.upload(file, { destination: object.name, contentType: 'video/mp4' });
  try {
    const [videoUrl] = await object.getSignedUrl({ version: 'v4', action: 'read', expires: Date.now() + 3600_000 });
    const container = await call('POST', `${userId}/media`, { media_type: 'REELS', video_url: videoUrl, caption, share_to_feed: 'true' });
    for (let i = 0; i < 60; i++) {
      const { status_code } = await call('GET', container.id, { fields: 'status_code' });
      if (status_code === 'FINISHED') break;
      if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error(`Instagram processing ${status_code}`);
      await sleep(10_000);
    }
    const published = await call('POST', `${userId}/media_publish`, { creation_id: container.id });
    const { permalink } = await call('GET', published.id, { fields: 'permalink' });
    return { id: published.id as string, url: permalink as string };
  } finally {
    await object.delete({ ignoreNotFound: true });
  }
}
