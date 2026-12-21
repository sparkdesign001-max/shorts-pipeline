import { google } from 'googleapis';
import { createReadStream } from 'node:fs';
import { config } from '../config.js';

export async function uploadToYouTube(file: string, meta: { title: string; description: string; hashtags: string[]; tags?: string[]; sources?: { title?: string; url: string }[] }) {
  const yt = config.youtube();
  const auth = new google.auth.OAuth2(yt.clientId, yt.clientSecret);
  auth.setCredentials({ refresh_token: yt.refreshToken });
  const youtube = google.youtube({ version: 'v3', auth });
  const title = /#shorts\b/i.test(meta.title) ? meta.title : `${meta.title} #Shorts`.slice(0, 100);
  // yt-seo: the first two lines are what shows above "...more"; sources go below them.
  const sources = (meta.sources ?? []).slice(0, 3).map((s) => `${s.title ? `${s.title}: ` : ''}${s.url}`);
  const description = [meta.description, ...(sources.length ? ['', 'Sources:', ...sources] : []), '', meta.hashtags.join(' ')].join('\n').slice(0, 4900);
  // Plan tags (spellings and names people search) when given, else the hashtags.
  const tags = (meta.tags?.length ? meta.tags : meta.hashtags.map((h) => h.replace(/^#/, ''))).slice(0, 15);
  const res = await youtube.videos.insert({
    part: ['snippet', 'status'],
    requestBody: {
      snippet: {
        title,
        description,
        tags,
        categoryId: '27', // Education
        defaultLanguage: 'en',
      },
      status: { privacyStatus: yt.privacy, selfDeclaredMadeForKids: false, containsSyntheticMedia: true } as any,
    },
    media: { body: createReadStream(file) },
  });
  const id = res.data.id!;
  return { id, url: `https://youtube.com/shorts/${id}`, privacy: res.data.status?.privacyStatus };
}
