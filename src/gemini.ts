import { GoogleGenAI, type GenerateContentResponse } from '@google/genai';
import { readFileSync } from 'node:fs';
import { config } from './config.js';

export const extractJson = (text: string): unknown => {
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

const notFound = (e: unknown) => /\b404\b|NOT_FOUND|not found/i.test((e as Error).message);
// Vertex sometimes answers a valid request with 403/429/5xx for a moment; those are worth a retry.
const transient = (e: unknown) => /\b(403|429|500|502|503|504)\b|PERMISSION_DENIED|RESOURCE_EXHAUSTED|UNAVAILABLE|INTERNAL|fetch failed/i.test((e as Error).message);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Calls Gemini, trying the configured model and then newer aliases (model names change over time).
// With search, Google Search grounding is used when available and dropped if it fails.
export async function generate(prompt: string, o: { search?: boolean; temperature?: number; json?: boolean } = {}): Promise<GenerateContentResponse> {
  const ai = makeClient();
  const models = [...new Set([config.geminiModel, 'gemini-flash-latest', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3-flash', 'gemini-2.5-flash'])];
  const once = (model: string, search: boolean, json: boolean) => ai.models.generateContent({
    model, contents: prompt,
    config: { temperature: o.temperature ?? 0.7, ...(search ? { tools: [{ googleSearch: {} }] } : {}), ...(json && !search ? { responseMimeType: 'application/json' } : {}) },
  });
  const call = async (model: string, search: boolean) => {
    for (let attempt = 1; ; attempt++) {
      try {
        // Later attempts drop JSON mode, in case that is what the endpoint refused.
        return await once(model, search, !!o.json && attempt < 3);
      } catch (e) {
        if (notFound(e) || !transient(e) || attempt >= 6) throw e;
        console.warn(`Gemini ${model} attempt ${attempt} failed (${(e as Error).message.slice(0, 160)}). Retrying in ${attempt * 20}s.`);
        await sleep(attempt * 20_000);
      }
    }
  };
  let lastError: unknown;
  for (const model of models) {
    try {
      let res: GenerateContentResponse;
      try {
        res = await call(model, !!o.search);
      } catch (e) {
        if (!o.search || notFound(e)) throw e;
        console.warn(`Gemini ${model} with Google Search failed (${(e as Error).message.slice(0, 200)}). Retrying without search.`);
        res = await call(model, false);
      }
      console.log(`Gemini answered with ${model}`);
      return res;
    } catch (e) {
      lastError = e;
      if (!notFound(e)) throw e;
      console.warn(`Model ${model} not available, trying the next one.`);
    }
  }
  throw lastError;
}
