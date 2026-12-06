// Uploads a rendered video to the review folder of your Cloud Storage bucket
// and prints a private 7 day link you can play on your phone.
import { Storage } from '@google-cloud/storage';
import { appendFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

const id = process.argv[2];
const file = new Storage().bucket(config.gcsBucket()).file(`review/${id}.mp4`);
await file.save(await import('node:fs/promises').then((f) => f.readFile(path.resolve(config.outputDir, id, 'video.mp4'))), { contentType: 'video/mp4' });
const [url] = await file.getSignedUrl({ version: 'v4', action: 'read', expires: Date.now() + 7 * 24 * 3600_000 });
console.log(url);
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `review_url=${url}\n`);
