import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const FILE = path.join(process.env.STATE_DIR || 'state', 'history.json');
export type HistoryEntry = { id: string; topic: string; createdAt: string; publishedAt?: string; style?: string; kind?: string; youtube?: string; instagram?: string;
  title?: string; series?: string; hook?: string; hookScore?: number; titleScore?: number; seconds?: number; experiment?: string };

export async function readHistory(): Promise<HistoryEntry[]> {
  try { return JSON.parse(await readFile(FILE, 'utf8')); } catch { return []; }
}
export async function upsertHistory(entry: HistoryEntry) {
  // A retry of one platform must not wipe the other platform's link.
  entry = Object.fromEntries(Object.entries(entry).filter(([, v]) => v !== undefined)) as HistoryEntry;
  const all = await readHistory();
  const i = all.findIndex((e) => e.id === entry.id);
  if (i >= 0) all[i] = { ...all[i], ...entry }; else all.push(entry);
  await mkdir(path.dirname(FILE), { recursive: true });
  await writeFile(FILE, JSON.stringify(all, null, 2));
}
