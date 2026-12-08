// All settings come from environment variables so the same code runs on
// GitHub Actions and in Docker on a NAS. Secrets are never committed.
const env = (name: string, fallback?: string): string => {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === '') throw new Error(`Missing environment variable ${name}`);
  return v;
};
const opt = (name: string, fallback = ''): string => process.env[name] || fallback;

export const config = {
  region: opt('TRENDS_GEO', 'IN'),
  languageCode: opt('TTS_LANGUAGE', 'en-IN'),
  voiceName: opt('TTS_VOICE', 'en-IN-Chirp3-HD-Charon'),
  speakingRate: Number(opt('TTS_RATE', '1.08')),
  geminiModel: opt('GEMINI_MODEL', 'gemini-3.5-flash'),
  // 'vertex' bills Gemini to the Google Cloud project (trial credit / card);
  // 'studio' uses a GEMINI_API_KEY from AI Studio.
  geminiBackend: opt('GEMINI_BACKEND', 'vertex') as 'vertex' | 'studio',
  vertexLocation: opt('VERTEX_LOCATION', 'global'),
  outputDir: opt('OUTPUT_DIR', 'output'),
  // Background look: 'mix' (motion graphics + animation-skill scenes, with some stock clips),
  // 'graphics' (no stock footage at all) or 'stock' (stock footage on every segment).
  backgroundStyle: opt('BACKGROUND_STYLE', 'mix') as 'mix' | 'graphics' | 'stock',
  fps: 30,
  width: 1080,
  height: 1920,
  // Lazily read secrets so steps that do not need them still run.
  geminiKey: () => env('GEMINI_API_KEY'),
  gcsBucket: () => env('GCS_BUCKET'),
  youtube: () => ({
    clientId: env('YT_CLIENT_ID'),
    clientSecret: env('YT_CLIENT_SECRET'),
    refreshToken: env('YT_REFRESH_TOKEN'),
    privacy: opt('YT_PRIVACY', 'public') as 'public' | 'private' | 'unlisted',
  }),
  instagram: () => ({
    userId: env('IG_USER_ID'),
    accessToken: env('IG_ACCESS_TOKEN'),
  }),
};
