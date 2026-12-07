import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { readFileSync } from 'node:fs';
import { config } from './config.js';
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

const extractJson = (text: string): unknown => {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  return JSON.parse(raw);
};

function makeClient(): GoogleGenAI {
  if (config.geminiBackend === 'studio') return new GoogleGenAI({ apiKey: config.geminiKey() });
  // Vertex AI: uses the service account in GOOGLE_APPLICATION_CREDENTIALS.
  const project = process.env.GOOGLE_CLOUD_PROJECT
    || JSON.parse(readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS!, 'utf8')).project_id;
  return new GoogleGenAI({ vertexai: true, project, location: config.vertexLocation });
}

export async function writeScript(trends: Trend[], avoidTopics: string[] = []): Promise<Script> {
  const ai = makeClient();
  const candidates = trends.slice(0, 15).map((t, i) =>
    `${i + 1}. ${t.title} (~${t.traffic} searches). Headlines: ${t.news.map((n) => n.title).join(' | ')}`,
  ).join('\n');

  const prompt = `You write scripts for a faceless YouTube Shorts / Instagram Reels channel for a general audience in India.

Today's trending searches in India:
${candidates}

Recently covered (do not repeat): ${avoidTopics.join(', ') || 'none'}

1. Pick the ONE trend that makes the most interesting, positive or curious 35-45 second explainer for a general audience. Avoid tragedies, crime, politics, medical advice, and gossip about private people.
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

  let res;
  try {
    res = await ai.models.generateContent({
      model: config.geminiModel,
      contents: prompt,
      config: { tools: [{ googleSearch: {} }], temperature: 0.8 },
    });
  } catch (e) {
    // Search grounding can be unavailable on some tiers. Retry without it so the
    // run still produces a video; the review issue then says facts are unchecked.
    console.warn(`Gemini with Google Search failed (${(e as Error).message.slice(0, 200)}). Retrying without search.`);
    res = await ai.models.generateContent({ model: config.geminiModel, contents: prompt, config: { temperature: 0.8 } });
  }
  const parsed = ScriptSchema.parse(extractJson(res.text ?? ''));
  const chunks = res.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources = chunks
    .map((c: any) => ({ title: c.web?.title ?? '', url: c.web?.uri ?? '' }))
    .filter((s: { url: string }) => s.url);
  return { ...parsed, sources };
}
