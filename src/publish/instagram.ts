import { readFile } from 'node:fs/promises';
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

// Resumable upload: the video goes straight to Meta's upload server, so no public hosting is needed.
// https://developers.facebook.com/docs/instagram-platform/content-publishing/resumable-uploads/
export async function uploadToInstagram(file: string, _id: string, caption: string) {
  const { userId, accessToken } = config.instagram();
  const container = await call('POST', `${userId}/media`, { media_type: 'REELS', upload_type: 'resumable', caption, share_to_feed: 'true' });
  const uri: string = container.uri ?? `https://rupload.facebook.com/ig-api-upload/${process.env.IG_API_VERSION ?? 'v23.0'}/${container.id}`;
  const video = await readFile(file);
  const up = await fetch(uri, {
    method: 'POST',
    headers: { Authorization: `OAuth ${accessToken}`, offset: '0', file_size: String(video.length), 'Content-Type': 'application/octet-stream' },
    body: video,
  });
  const upBody = await up.json().catch(() => ({})) as any;
  if (!up.ok || upBody.success === false || upBody.error) throw new Error(`Instagram upload: ${up.status} ${JSON.stringify(upBody.error ?? upBody).slice(0, 300)}`);
  for (let i = 0; i < 60; i++) {
    const { status_code, status } = await call('GET', container.id, { fields: 'status_code,status' });
    if (status_code === 'FINISHED') break;
    if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error(`Instagram processing ${status_code}: ${status ?? ''}`);
    await sleep(10_000);
  }
  const published = await call('POST', `${userId}/media_publish`, { creation_id: container.id });
  const { permalink } = await call('GET', published.id, { fields: 'permalink' });
  return { id: published.id as string, url: permalink as string };
}
