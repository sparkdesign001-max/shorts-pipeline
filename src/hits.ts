// Finds our hits and flops, the way the "3,098 Shorts" study does: a reel's views next to the channel's own normal
// (the median of recent reels), so a hit means "3x our normal", whatever size the channel is. Pure functions here;
// src/tools/save-hits.ts fetches the numbers and saves plans/hits.json for the writing task.

export type Reel = {
  id: string;
  topic: string;
  url: string;
  publishedAt: string;
  views: number;
  kind?: string;
  series?: string;
  style?: string;
  title?: string;
  hook?: string;
  experiment?: string;
};

export type Rated = Reel & { ratio: number; verdict: 'hit' | 'flop' | 'normal' };

export const HIT = 3; // 3x the channel's normal
export const FLOP = 1 / 3;
// While the channel is small, 3x a normal of 6 views is noise, so a hit also needs this many views.
export const MIN_HIT_VIEWS = 100;

export function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Rates settled reels (newest first) against the median of the newest `window` of them. */
export function rate(reels: Reel[], window = 20): { normal: number; reels: Rated[] } {
  const newest = [...reels].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const normal = median(newest.slice(0, window).map((r) => r.views));
  const rated = newest.map((r): Rated => {
    const ratio = normal > 0 ? r.views / normal : 0;
    return { ...r, ratio: Math.round(ratio * 100) / 100, verdict: normal > 0 && ratio >= HIT && r.views >= MIN_HIT_VIEWS ? 'hit' : normal > 0 && ratio <= FLOP ? 'flop' : 'normal' };
  });
  return { normal, reels: rated };
}

/** What the writer should do next: copy the strongest hit of the newest 10 reels, or change the idea. */
export function advice(rated: Rated[]): string {
  const recent = rated.slice(0, 10);
  const hit = recent.filter((r) => r.verdict === 'hit').sort((a, b) => b.ratio - a.ratio)[0];
  if (hit) {
    return `"${hit.topic}" got ${hit.ratio}x our normal views. Make the next scripts like it: same kind (${hit.kind ?? '?'}), series (${hit.series ?? '?'}), style (${hit.style ?? '?'}), the same kind of idea and hook, with a new topic.`;
  }
  if (recent.length >= 10 && !recent.some((r) => r.verdict === 'hit')) {
    return 'No hit in the last 10 reels. Change the idea (a new kind of topic or hook inside "How It Works"), not the posting time or length.';
  }
  return 'No recent hit yet. Keep the core format and give every first frame a strong silent moment.';
}

export type ExperimentResult = { name: string; reels: number; hits: number; avgRatio: number; verdict: 'winning' | 'losing' | 'too early' };

/** How each named experiment is doing: 3+ reels to judge; a hit or an average of 2x normal is winning. */
export function experiments(rated: Rated[]): ExperimentResult[] {
  const by = new Map<string, Rated[]>();
  for (const r of rated) if (r.experiment) by.set(r.experiment, [...(by.get(r.experiment) ?? []), r]);
  return [...by].map(([name, rs]): ExperimentResult => {
    const hits = rs.filter((r) => r.verdict === 'hit').length;
    const avgRatio = Math.round((rs.reduce((a, r) => a + r.ratio, 0) / rs.length) * 100) / 100;
    const verdict = hits > 0 || (rs.length >= 3 && avgRatio >= 2) ? 'winning' : rs.length >= 3 ? 'losing' : 'too early';
    return { name, reels: rs.length, hits, avgRatio, verdict };
  }).sort((a, b) => b.avgRatio - a.avgRatio);
}
