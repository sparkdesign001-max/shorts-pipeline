import { TextToSpeechClient } from '@google-cloud/text-to-speech';
import { readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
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

// VOICE_ENGINE=kokoro (default): the free Kokoro voice via tools/tts_kokoro.py (Python, runs on the CPU).
// VOICE_ENGINE=google: Google Cloud Text-to-Speech with GOOGLE_APPLICATION_CREDENTIALS (needs billing).
export async function synthesize(texts: string[], dir: string): Promise<Segment[]> {
  return (process.env.VOICE_ENGINE ?? 'kokoro') === 'google' ? synthesizeGoogle(texts, dir) : synthesizeKokoro(texts, dir);
}

async function synthesizeKokoro(texts: string[], dir: string): Promise<Segment[]> {
  const py = process.env.PYTHON || 'python3';
  const script = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../tools/tts_kokoro.py');
  await new Promise<void>((resolve, reject) => {
    const p = spawn(py, [script, dir], { stdio: ['pipe', 'inherit', 'inherit'] });
    p.on('error', reject);
    p.on('close', (code) => code === 0 ? resolve() : reject(new Error(`Kokoro voice failed (exit ${code})`)));
    p.stdin.end(JSON.stringify(texts));
  });
  const out: Segment[] = [];
  for (const [i, text] of texts.entries()) {
    const file = `voice-${String(i).padStart(2, '0')}.wav`;
    const audio = await readFile(path.join(dir, file));
    const seconds = (audio.length - 44) / (2 * SAMPLE_RATE);
    out.push({ text, file, seconds, words: estimateWordTimes(text, seconds) });
  }
  return out;
}

async function synthesizeGoogle(texts: string[], dir: string): Promise<Segment[]> {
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
