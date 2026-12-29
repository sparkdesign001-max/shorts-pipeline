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

const aiParam = (ai: boolean): Record<string, string> => (ai ? { is_ai_generated: 'true' } : {});

async function waitAndPublish(userId: string, containerId: string, ai: boolean) {
  for (let i = 0; i < 60; i++) {
    const { status_code, status } = await call('GET', containerId, { fields: 'status_code,status' });
    if (status_code === 'FINISHED') break;
    if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error(`Instagram processing ${status_code}: ${status ?? ''}`);
    await sleep(10_000);
  }
  const published = await call('POST', `${userId}/media_publish`, { creation_id: containerId });
  const { permalink } = await call('GET', published.id, { fields: 'permalink' });
  // Read the label back; a failed read must not look like a failed post.
  const aiLabel = ai ? await call('GET', published.id, { fields: 'is_ai_generated' }).then((r) => r.is_ai_generated ?? 'unknown', () => 'unknown') : undefined;
  return { id: published.id as string, url: permalink as string, ...(ai ? { aiLabel } : {}) };
}

// Resumable upload: the video goes straight to Meta's upload server, so no public hosting is needed.
// https://developers.facebook.com/docs/instagram-platform/content-publishing/resumable-uploads/
async function resumableUpload(file: string, caption: string, ai: boolean) {
  const { userId, accessToken } = config.instagram();
  const container = await call('POST', `${userId}/media`, { media_type: 'REELS', upload_type: 'resumable', caption, share_to_feed: 'true', ...aiParam(ai) });
  const uri: string = container.uri ?? `https://rupload.facebook.com/ig-api-upload/${process.env.IG_API_VERSION ?? 'v23.0'}/${container.id}`;
  const video = await readFile(file);
  const up = await fetch(uri, {
    method: 'POST',
    headers: { Authorization: `OAuth ${accessToken}`, offset: '0', file_size: String(video.length), 'Content-Type': 'application/octet-stream' },
    body: video,
  });
  const upBody = await up.json().catch(() => ({})) as any;
  if (!up.ok || upBody.success === false || upBody.error) throw new Error(`Instagram upload: ${up.status} ${JSON.stringify(upBody.error ?? upBody).slice(0, 300)}`);
  return waitAndPublish(userId, container.id, ai);
}

// Fallback: Meta fetches the video from a public URL instead. On GitHub Actions in a public repo the
// video is put on a prerelease ("ig-uploads") as an asset, and the asset is removed after publishing.
async function gh(pathOrUrl: string, init: RequestInit = {}) {
  const url = pathOrUrl.startsWith('https://') ? pathOrUrl : `https://api.github.com/${pathOrUrl}`;
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${process.env.GH_TOKEN}`, Accept: 'application/vnd.github+json', ...(init.headers ?? {}) } });
  if (!res.ok && res.status !== 404) throw new Error(`GitHub ${init.method ?? 'GET'} ${url}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.status === 404 || res.status === 204 ? null : res.json() as Promise<any>;
}

async function hostOnGitHub(file: string, name: string) {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo || !process.env.GH_TOKEN) return null;
  const tag = process.env.IG_UPLOAD_TAG ?? 'ig-uploads';
  let rel = await gh(`repos/${repo}/releases/tags/${tag}`);
  rel ??= await gh(`repos/${repo}/releases`, { method: 'POST', body: JSON.stringify({ tag_name: tag, name: 'Instagram uploads (temporary)', prerelease: true, body: 'Videos are parked here only while Instagram fetches them.' }) });
  for (const a of rel.assets ?? []) if (a.name === name) await gh(`repos/${repo}/releases/assets/${a.id}`, { method: 'DELETE' });
  const asset = await gh(`https://uploads.github.com/repos/${repo}/releases/${rel.id}/assets?name=${encodeURIComponent(name)}`, {
    method: 'POST', headers: { 'Content-Type': 'video/mp4' }, body: await readFile(file),
  });
  return { url: asset.browser_download_url as string, remove: () => gh(`repos/${repo}/releases/assets/${asset.id}`, { method: 'DELETE' }).catch(() => null) };
}

async function urlUpload(file: string, id: string, caption: string, ai: boolean) {
  const hosted = await hostOnGitHub(file, `${id}.mp4`);
  if (!hosted) throw new Error('no public host for the video (needs GITHUB_REPOSITORY and GH_TOKEN)');
  try {
    const { userId } = config.instagram();
    const container = await call('POST', `${userId}/media`, { media_type: 'REELS', video_url: hosted.url, caption, share_to_feed: 'true', ...aiParam(ai) });
    return await waitAndPublish(userId, container.id, ai);
  } finally { await hosted.remove(); }
}

// IG_UPLOAD_MODE: auto (resumable, then URL fallback; default), resumable, or url.
// ai: true adds Instagram's "AI info" label. It can only be set before publishing, not afterwards.
export async function uploadToInstagram(file: string, id: string, caption: string, ai = false) {
  const mode = process.env.IG_UPLOAD_MODE ?? 'auto';
  if (mode === 'url') return urlUpload(file, id, caption, ai);
  try { return await resumableUpload(file, caption, ai); }
  catch (e) {
    const msg = (e as Error).message;
    // Only fall back when the upload step itself was refused, not when the account or token is blocked.
    if (mode === 'resumable' || !msg.startsWith('Instagram upload:')) throw e;
    console.warn(`${msg}\nRetrying Instagram with a public video URL instead.`);
    try { return await urlUpload(file, id, caption, ai); }
    catch (e2) { throw new Error(`${msg}; URL fallback: ${(e2 as Error).message}`); }
  }
}
