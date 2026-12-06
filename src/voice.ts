import { TextToSpeechClient } from '@google-cloud/text-to-speech';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from './config.js';

export type Segment = { text: string; file: string; seconds: number; words: { word: string; start: number; end: number }[] };

const SAMPLE_RATE = 24000;

// Rough per-word timing inside a segment: each word gets time in proportion
// to its length. Good enough for 2-3 word caption chunks, and needs no extra model.
export function estimateWordTimes(text: string, seconds: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const weights = words.map((w) => w.length + 2);
  const total = weights.reduce((a, b) => a + b, 0);
  let t = 0;
  return words.map((word, i) => {
    const d = (weights[i] / total) * seconds;
    const item = { word, start: t, end: t + d };
    t += d;
    return item;
  });
}

// Uses Google Cloud credentials from GOOGLE_APPLICATION_CREDENTIALS.
export async function synthesize(texts: string[], dir: string): Promise<Segment[]> {
  const client = new TextToSpeechClient();
  const out: Segment[] = [];
  for (const [i, text] of texts.entries()) {
    const [res] = await client.synthesizeSpeech({
      input: { text },
      voice: { languageCode: config.languageCode, name: config.voiceName },
      audioConfig: { audioEncoding: 'LINEAR16', sampleRateHertz: SAMPLE_RATE, speakingRate: config.speakingRate },
    });
    const audio = Buffer.from(res.audioContent as Uint8Array);
    const file = `voice-${String(i).padStart(2, '0')}.wav`;
    await writeFile(path.join(dir, file), audio);
    // 16-bit mono PCM with a 44 byte WAV header.
    const seconds = (audio.length - 44) / (2 * SAMPLE_RATE);
    out.push({ text, file, seconds, words: estimateWordTimes(text, seconds) });
  }
  return out;
}
