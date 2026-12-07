import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { readFileSync } from 'node:fs';
import { config } from './config.js';
import type { Trend } from './trends.js';
import { FORMULAS, HOOK_RULES, rankHooks, type HookScore } from './hookscore.js';

const ModelSchema = z.object({
  topic: z.string(),
  title: z.string().max(100),
  hooks: z.array(z.object({ text: z.string(), formula: z.string() })).min(2).max(8),
  beats: z
    .array(z.object({ text: z.string(), visual: z.string(), emphasis: z.string().optional() }))
    .min(3)
    .max(8),
  cta: z.string(),
  description: z.string(),
  hashtags: z.array(z.string()).max(8),
});
export type Script = Omit<z.infer<typeof ModelSchema>, 'hooks'> & {
  hook: string;
  hookScores: HookScore[]; // every candidate, best first
  sources: { title: string; url: string }[];
};

// Below this, ask the model for one rewrite using the scorer's advice (yt-script: "WEAK").
const MIN_HOOK_SCORE = 55;
const formulaList = FORMULAS.map((f) => `- ${f.name}: ${f.shape} Fails when: ${f.fails_when}`).join('\n');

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

THE HOOK is the first line and the whole job. It must confirm the title, open a question the viewer cannot close, and promise a payoff. Write FIVE different hooks, each using a different formula from this list:
${formulaList}
Hook rules:
${HOOK_RULES.map((r) => `- ${r}`).join('\n')}
- 9 to 20 words. Say "you" in the first six words. Name what the viewer loses or risks. Prefer a verified number, name or date over adjectives. Never invent a number.
- Leave the question open: do not answer it inside the hook.

THE REST: the first beat says in one sentence what this short will explain and starts doing it (no intro, no "hey guys"). One idea per beat. The last beat delivers what the hook promised, explicitly. The cta is ONE ask.

Return ONLY JSON with this shape:
{
  "topic": "the trend you picked",
  "title": "catchy title under 70 characters, no clickbait lies",
  "hooks": [ { "text": "hook line", "formula": "formula name from the list" } ],
  "beats": [ { "text": "one or two spoken sentences", "visual": "2-4 word stock footage search term in English", "emphasis": "one key word from text to highlight" } ],
  "cta": "short closing line, e.g. follow for daily explainers",
  "description": "2 sentence description for the post",
  "hashtags": ["#shorts", "..."]
}
Exactly 5 hooks. Use 4-6 beats. Do not include the hook or cta inside beats.`;

  // Model names change over time; try the configured one, then newer aliases.
  const models = [...new Set([config.geminiModel, 'gemini-flash-latest', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3-flash', 'gemini-2.5-flash'])];
  const generate = async (model: string, search: boolean) =>
    ai.models.generateContent({
      model, contents: prompt,
      config: { temperature: 0.8, ...(search ? { tools: [{ googleSearch: {} }] } : {}) },
    });
  let res;
  let usedModel: string | undefined;
  let lastError: unknown;
  for (const model of models) {
    try {
      try {
        res = await generate(model, true);
      } catch (e) {
        if (/\b404\b|NOT_FOUND|not found/i.test((e as Error).message)) throw e;
        // Search grounding can be unavailable; retry without it.
        console.warn(`Gemini ${model} with Google Search failed (${(e as Error).message.slice(0, 200)}). Retrying without search.`);
        res = await generate(model, false);
      }
      console.log(`Script written with ${model}`);
      usedModel = model;
      break;
    } catch (e) {
      lastError = e;
      if (!/\b404\b|NOT_FOUND|not found/i.test((e as Error).message)) throw e;
      console.warn(`Model ${model} not available, trying the next one.`);
    }
  }
  if (!res) throw lastError;
  const parsed = ModelSchema.parse(extractJson(res.text ?? ''));
  const chunks = res.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources = chunks
    .map((c: any) => ({ title: c.web?.title ?? '', url: c.web?.uri ?? '' }))
    .filter((s: { url: string }) => s.url);

  let scores = rankHooks(parsed.hooks.map((h) => h.text));
  for (const h of scores) console.log(`  hook ${h.verdict} ${h.band}: ${h.hook}`);
  if (scores[0].verdict < MIN_HOOK_SCORE && usedModel) {
    console.log(`Best hook scored ${scores[0].verdict}; asking for rewrites.`);
    try {
      scores = rankHooks([...scores.map((s) => s.hook), ...(await reviseHooks(ai, usedModel, parsed.title, parsed.beats.map((b) => b.text).join(' '), scores.slice(0, 2)))]);
      for (const h of scores.slice(0, 3)) console.log(`  hook ${h.verdict} ${h.band}: ${h.hook}`);
    } catch (e) {
      console.warn(`Hook rewrite failed (${(e as Error).message.slice(0, 200)}); keeping the best original.`);
    }
  }
  const { hooks: _hooks, ...rest } = parsed;
  return { ...rest, hook: scores[0].hook, hookScores: scores, sources };
}

async function reviseHooks(ai: GoogleGenAI, model: string, title: string, body: string, best: HookScore[]): Promise<string[]> {
  const prompt = `Rewrite these hooks for a YouTube Short titled "${title}". Script body: ${body}

${best.map((h) => `Hook: ${h.hook}\nScore ${h.verdict}/100. Weakest: ${h.weakest}. Fix: ${h.fix}.`).join('\n\n')}

Write 3 improved hooks that fix the weakest property while keeping every fact true to the script body. 9 to 20 words each, say "you" early, name a cost or risk, leave the question open. Never invent a number.
Return ONLY JSON: { "hooks": ["...", "...", "..."] }`;
  const r = await ai.models.generateContent({ model, contents: prompt, config: { temperature: 0.9 } });
  return z.object({ hooks: z.array(z.string()).min(1).max(5) }).parse(extractJson(r.text ?? '')).hooks;
}