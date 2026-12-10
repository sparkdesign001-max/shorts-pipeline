import { z } from 'zod';
import { generate, extractJson } from './gemini.js';
import type { Trend } from './trends.js';

export const ScriptSchema = z.object({
  topic: z.string(),
  title: z.string().max(100),
  hook: z.string(),
  beats: z
    .array(z.object({ text: z.string(), visual: z.string(), emphasis: z.string().optional() }))
    .min(3)
    .max(8),
  cta: z.string(),
  description: z.string(),
  hashtags: z.array(z.string()).max(8),
});
export type Script = z.infer<typeof ScriptSchema> & { sources: { title: string; url: string }[] };

const listTrends = (trends: Trend[]) => trends.slice(0, 15).map((t, i) =>
  `${i + 1}. ${t.title} (~${t.traffic} searches). Headlines: ${t.news.map((n) => n.title).join(' | ')}`,
).join('\n');
const RULES = 'Avoid tragedies, crime, politics, medical advice, and gossip about private people.';

// Picks `count` different trends for today's shorts, best first. Returns their exact titles.
export async function pickTopics(trends: Trend[], count: number, avoidTopics: string[] = []): Promise<string[]> {
  const prompt = `You plan a faceless YouTube Shorts / Instagram Reels channel for a general audience in India.

Today's trending searches in India:
${listTrends(trends)}

Recently covered (do not repeat): ${avoidTopics.join(', ') || 'none'}

Pick the ${count} trends that make the most interesting, positive or curious 35-45 second explainers. ${RULES}
Pick trends of different kinds (for example not two share prices, two matches or two films), so the shorts feel varied.
Return ONLY JSON: {"picks": ["exact trend title", ...]} with up to ${count} titles copied exactly from the list, best first.`;
  const res = await generate(prompt, { temperature: 0.4, json: true });
  const picks = z.object({ picks: z.array(z.string()) }).parse(extractJson(res.text ?? '')).picks;
  const titles = new Set(trends.map((t) => t.title));
  const valid = [...new Set(picks.filter((p) => titles.has(p)))].slice(0, count);
  return valid.length ? valid : trends.slice(0, count).map((t) => t.title);
}

// Writes one script. With `focus`, it must be about that trend; otherwise Gemini picks the best one.
export async function writeScript(trends: Trend[], avoidTopics: string[] = [], focus?: string): Promise<Script> {
  const chosen = focus ? trends.filter((t) => t.title === focus) : [];
  const candidates = listTrends(chosen.length ? chosen : trends);

  const prompt = `You write scripts for a faceless YouTube Shorts / Instagram Reels channel for a general audience in India.

${chosen.length ? 'Today\'s trend to cover' : 'Today\'s trending searches in India'}:
${candidates}

Recently covered (do not repeat): ${avoidTopics.join(', ') || 'none'}

1. ${chosen.length ? 'Write about the trend above (it was already picked for today).' : 'Pick the ONE trend that makes the most interesting, positive or curious 35-45 second explainer for a general audience.'} ${RULES}
2. Use Google Search to check the facts. Only state things you verified. If unsure, leave it out.
3. Write the script in simple, natural Indian English. Total spoken words: 90-120.

Return ONLY JSON with this shape:
{
  "topic": "the trend you picked",
  "title": "catchy title under 70 characters, no clickbait lies",
  "hook": "first sentence, under 12 words, makes people stop scrolling",
  "beats": [ { "text": "one or two spoken sentences", "visual": "2-4 word stock footage search term in English", "emphasis": "one key word from text to highlight" } ],
  "cta": "short closing line, e.g. follow for daily explainers",
  "description": "2 sentence description for the post",
  "hashtags": ["#shorts", "..."]
}
Use 4-6 beats. Do not include the hook or cta inside beats.`;

  const res = await generate(prompt, { search: true, temperature: 0.8 });
  const parsed = ScriptSchema.parse(extractJson(res.text ?? ''));
  const chunks = res.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources = chunks
    .map((c: any) => ({ title: c.web?.title ?? '', url: c.web?.uri ?? '' }))
    .filter((s: { url: string }) => s.url);
  return { ...parsed, sources };
}
