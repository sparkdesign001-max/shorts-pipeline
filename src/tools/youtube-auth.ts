// One-time helper, run on your own computer: prints a YouTube refresh token.
// Scopes: upload (posting), readonly (view counts) and yt-analytics.readonly (retention, for src/tools/stats.ts).
// The YouTube Analytics API must be enabled in the same Google Cloud project as the OAuth client.
// Usage: YT_CLIENT_ID=... YT_CLIENT_SECRET=... npm run youtube-auth
import { google } from 'googleapis';
import http from 'node:http';

const PORT = 53682;
const auth = new google.auth.OAuth2(process.env.YT_CLIENT_ID, process.env.YT_CLIENT_SECRET, `http://localhost:${PORT}`);
const url = auth.generateAuthUrl({ access_type: 'offline', prompt: 'consent', scope: [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly',
  'https://www.googleapis.com/auth/yt-analytics.readonly',
] });
console.log(`Open this link and sign in with the YouTube channel account:\n\n${url}\n`);
http.createServer(async (req, res) => {
  const code = new URL(req.url!, `http://localhost:${PORT}`).searchParams.get('code');
  if (!code) return res.end('No code');
  const { tokens } = await auth.getToken(code);
  res.end('Done. You can close this tab.');
  console.log(`\nYT_REFRESH_TOKEN=${tokens.refresh_token}\n\nSave it as a GitHub secret. Do not share it.`);
  process.exit(0);
}).listen(PORT);
