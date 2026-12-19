// All settings come from environment variables so the same code runs on
// GitHub Actions and in Docker on a NAS. Secrets are never committed.
const env = (name: string, fallback?: string): string => {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === '') throw new Error(`Missing environment variable ${name}`);
  return v;
};
const opt = (name: string, fallback = ''): string => process.env[name] || fallback;

export const config = {
  region: opt('TRENDS_GEO', 'US').split(',')[0].trim(),
  languageCode: opt('TTS_LANGUAGE', 'en-IN'),
  voiceName: opt('TTS_VOICE', 'en-IN-Chirp3-HD-Charon'),
  speakingRate: Number(opt('TTS_RATE', '1.08')),
  geminiModel: opt('GEMINI_MODEL', 'gemini-3.5-flash'),
  // 'vertex' bills Gemini to the Google Cloud project (trial credit / card);
  // 'studio' uses a GEMINI_API_KEY from AI Studio.
  geminiBackend: opt('GEMINI_BACKEND', 'vertex') as 'vertex' | 'studio',
  vertexLocation: opt('VERTEX_LOCATION', 'global'),
  outputDir: opt('OUTPUT_DIR', 'output'),
  // 'animated' (default): the claude-animate-skills styles (animate/). 'remotion': the older stock-footage look.
  videoStyle: opt('VIDEO_STYLE', 'animated') as 'animated' | 'remotion',
  // Which animation styles Gemini may pick from, comma separated. FORCE_STYLE makes every short use one.
  animationStyles: opt('ANIMATION_STYLES', 'stick-figure,graph,minimal-graphics,breakdown,line-tree,line-steps,line-graph,diorama,paper-map,space-scale').split(',').map((s) => s.trim()).filter(Boolean),
  forceStyle: opt('FORCE_STYLE'),
  shortsPerDay: Math.max(1, Math.min(10, Number(opt('SHORTS_PER_DAY', '3')) || 3)),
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
