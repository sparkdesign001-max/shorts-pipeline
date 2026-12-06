import { google } from 'googleapis';
import { createReadStream } from 'node:fs';
import { config } from '../config.js';

export async function uploadToYouTube(file: string, meta: { title: string; description: string; hashtags: string[] }) {
  const yt = config.youtube();
  const auth = new google.auth.OAuth2(yt.clientId, yt.clientSecret);
  auth.setCredentials({ refresh_token: yt.refreshToken });
  const youtube = google.youtube({ version: 'v3', auth });
  const title = meta.title.includes('#Shorts') ? meta.title : `${meta.title} #Shorts`.slice(0, 100);
  const res = await youtube.videos.insert({
    part: ['snippet', 'status'],
    requestBody: {
      snippet: {
        title,
        description: `${meta.description}\n\n${meta.hashtags.join(' ')}`,
        tags: meta.hashtags.map((h) => h.replace(/^#/, '')),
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
