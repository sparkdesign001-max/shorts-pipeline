import { XMLParser } from 'fast-xml-parser';
import { config } from './config.js';

export type Trend = {
  title: string;
  traffic: number;
  news: { title: string; url: string; source: string }[];
};

// Topics an unattended general-audience channel should not touch.
const BLOCKLIST = [
  'death', 'dies', 'died', 'killed', 'murder', 'rape', 'suicide', 'attack', 'blast',
  'accident', 'crash', 'arrest', 'election', 'poll', 'bjp', 'congress', 'vote',
  'riot', 'war', 'terror', 'funeral', 'obituary', 'scam', 'abuse',
];

const parseTraffic = (s: string): number => {
  const m = String(s ?? '').replace(/[,+]/g, '').match(/([\d.]+)\s*([KkMm]?)/);
  if (!m) return 0;
  const n = parseFloat(m[1]);
  return m[2].toLowerCase() === 'm' ? n * 1e6 : m[2].toLowerCase() === 'k' ? n * 1e3 : n;
};

const asArray = <T>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);

export function parseTrendsRss(xml: string): Trend[] {
  const doc = new XMLParser({ ignoreAttributes: true }).parse(xml);
  const items = asArray(doc?.rss?.channel?.item);
  return items.map((it: any) => ({
    title: String(it.title ?? '').trim(),
    traffic: parseTraffic(it['ht:approx_traffic']),
    news: asArray(it['ht:news_item']).map((n: any) => ({
      title: String(n['ht:news_item_title'] ?? ''),
      url: String(n['ht:news_item_url'] ?? ''),
      source: String(n['ht:news_item_source'] ?? ''),
    })),
  }));
}

export const isSafe = (t: Trend): boolean => {
  const text = [t.title, ...t.news.map((n) => n.title)].join(' ').toLowerCase();
  return !BLOCKLIST.some((w) => new RegExp(`\\b${w}\\b`).test(text));
};

export async function fetchTrends(geo = config.region): Promise<Trend[]> {
  const res = await fetch(`https://trends.google.com/trending/rss?geo=${geo}`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (shorts-pipeline)' },
  });
  if (!res.ok) throw new Error(`Google Trends RSS returned ${res.status}`);
  return parseTrendsRss(await res.text())
    .filter(isSafe)
    .sort((a, b) => b.traffic - a.traffic);
}
