// Picks the look of the animated background graphics from the script's words,
// and finds numbers worth showing as animated callouts. Pure functions, no API.
import type { Stat, Theme } from '../remotion/types.js';

const KEYWORDS: Record<Exclude<Theme, 'general'>, string[]> = {
  finance: ['share', 'stock', 'sensex', 'nifty', 'market', 'price', 'ipo', 'rupee', '₹', 'crore', 'lakh', 'bank', 'rbi',
    'budget', 'tax', 'gold', 'invest', 'economy', 'gdp', 'inflation', 'profit', 'revenue', 'salary', 'fund', 'crypto', 'bitcoin'],
  sports: ['cricket', 'match', 'ipl', 'wicket', 'six', 'sixes', 'century', 'football', 'goal', 'hockey', 'kabaddi', 'tennis',
    'badminton', 'olympic', 'medal', 'cup', 'league', 'team', 'player', 'tournament', 'score', 'runs', 'fifa', 'race', 'chess'],
  tech: ['ai', 'app', 'phone', 'iphone', 'android', 'google', 'apple', 'software', 'chip', 'robot', 'internet', 'launch',
    'smartphone', 'laptop', 'tech', 'technology', 'cyber', 'data', 'computer', 'gaming', 'update', 'samsung', 'openai', '5g', 'ev'],
  space: ['isro', 'nasa', 'space', 'moon', 'mars', 'rocket', 'satellite', 'planet', 'star', 'galaxy', 'eclipse', 'asteroid',
    'comet', 'orbit', 'astronaut', 'gaganyaan', 'chandrayaan', 'telescope', 'meteor', 'sun', 'solar'],
  nature: ['park', 'cheetah', 'tiger', 'wildlife', 'forest', 'animal', 'bird', 'river', 'ocean', 'sea', 'monsoon', 'rain',
    'weather', 'climate', 'mountain', 'cyclone', 'earthquake', 'flood', 'tree', 'elephant', 'leopard', 'snow', 'environment'],
  entertainment: ['film', 'movie', 'song', 'actor', 'actress', 'bollywood', 'trailer', 'box office', 'music', 'album', 'concert',
    'netflix', 'series', 'show', 'award', 'festival', 'celebrity', 'singer', 'release', 'ott', 'dance', 'diwali', 'holi', 'wedding'],
};

const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}₹]+/gu) ?? [];

/** Scores every theme by keyword hits; the topic and title count triple. */
export function pickTheme(input: { topic: string; title: string; text: string[]; hashtags?: string[] }): Theme {
  const strong = ` ${words(`${input.topic} ${input.title} ${(input.hashtags ?? []).join(' ')}`).join(' ')} `;
  const weak = ` ${words(input.text.join(' ')).join(' ')} `;
  let best: Theme = 'general';
  let bestScore = 0;
  for (const [theme, keys] of Object.entries(KEYWORDS) as [Theme, string[]][]) {
    let score = 0;
    for (const k of keys) {
      const needle = ` ${k} `;
      if (strong.includes(needle)) score += 3;
      if (weak.includes(needle)) score += 1;
    }
    if (score > bestScore) { best = theme; bestScore = score; }
  }
  return best;
}

export type { Stat } from '../remotion/types.js';

const UNITS = 'crore|lakh|million|billion|trillion|thousand|percent|%|km|kilometres|kilometers|metres|meters|kg|tonnes|years|year|days|hours|minutes|runs|sixes|wickets|goals|medals|points|people|species|times|x';

const STOP = new Set(['a', 'an', 'the', 'of', 'in', 'on', 'at', 'to', 'for', 'and', 'or', 'with', 'by', 'from', 'is', 'was', 'are', 'it', 'its', 'every', 'than', 'that', 'this']);

/** Finds the first number in a line (with ₹/$ and a unit if present), for an animated callout. */
export function findStat(text: string): Stat | null {
  const re = new RegExp(`([₹$])?\\s?(\\d[\\d,]*(?:\\.\\d+)?)\\s?(${UNITS})?(?![\\p{L}\\p{N}])`, 'iu');
  const m = text.match(re);
  if (!m) return null;
  const raw = m[2].replace(/,/g, '');
  const value = Number(raw);
  if (!Number.isFinite(value)) return null;
  const unit = (m[3] ?? '').toLowerCase();
  const isYear = !m[1] && !unit && value >= 1800 && value <= 2100 && !raw.includes('.');
  // A lone small number ("1 thing", "2 reasons") is not worth a callout.
  if (!m[1] && !unit && !isYear && value < 10) return null;
  const decimals = raw.includes('.') ? raw.split('.')[1].length : 0;
  const suffix = unit === '%' || unit === 'percent' ? '%' : unit ? ` ${unit.toUpperCase()}` : '';
  // A few words after the number give the callout context, e.g. "5 SIXES in one over".
  const tail = text.slice((m.index ?? 0) + m[0].length).split(/[.,!?;:]/)[0].trim().split(/\s+/).slice(0, 4);
  while (tail.length && STOP.has(tail.at(-1)!.toLowerCase())) tail.pop();
  const after = tail.join(' ');
  return { prefix: m[1] ?? '', value, decimals, suffix, label: isYear ? '' : after, count: !isYear };
}
