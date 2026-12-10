// The Instagram caption, following the ig-caption skill (.claude/skills/ig-caption, MIT, Jake Schincariol).
// A Reel carries its own hook, so the caption's job is the context, one ask and the words people search
// ("Job A" in the skill). Its hard rules are checked here; the full linter is
//   python3 .claude/skills/ig-caption/caption.py caption.txt --keywords "how a dam works"
//
//   npm run igcaption -- caption.txt [--keywords "a,b"]     (or pass the caption text itself)

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const LIMIT = 2200;        // Instagram's hard caption limit.
export const TRUNCATE = 125;      // Roughly where the feed cuts to "... more".
export const HASHTAG_LIMIT = 5;   // Instagram's cap per post since 18 Dec 2025 (was 30).

const HASHTAG_RE = /(?:^|\s)(#[A-Za-z0-9_]+)/g;
const LINK_RE = /https?:\/\/\S+|\bwww\.\S+|\b[a-z0-9-]+\.(?:com|co|io|net|org|ai|app)\/\S*/gi;
// #shorts is YouTube's label; on Instagram it, like the rest, describes nothing.
export const FILLER_TAGS = new Set(['#viral', '#fyp', '#explore', '#explorepage', '#foryou', '#foryoupage', '#trending',
  '#instagood', '#love', '#follow', '#like4like', '#reels', '#reelsinstagram', '#viralreels', '#instadaily', '#shorts', '#youtubeshorts', '#short']);
const ASKS: [RegExp, string][] = [
  [/\bcomment (?:the word |")?[A-Z0-9]{2,}\b/i, 'comment a keyword'],
  [/\b(?:dm|message) me\b/i, 'DM me'],
  [/\bsave (?:this|it)\b/i, 'save this'],
  [/\b(?:share|send) (?:this|it)\b/i, 'send this'],
  [/\bfollow (?:me|for)\b/i, 'follow'],
  [/\blink in (?:my )?bio\b/i, 'link in bio'],
  [/\btell me\b|\bwhat would you\b|\bwhich one\b/i, 'answer a question'],
];

export const hashtagsIn = (text: string) => [...text.matchAll(HASHTAG_RE)].map((m) => m[1]);

export type CaptionCheck = { check: string; status: 'PASS' | 'WARN' | 'FAIL'; detail: string };

export function lintCaption(text: string, keywords: string[] = []): { checks: CaptionCheck[]; verdict: 'READY' | 'FIX' } {
  const t = text.trim();
  const checks: CaptionCheck[] = [];
  const add = (check: string, ok: boolean, detail: string, warnOnly = false) =>
    checks.push({ check, status: ok ? 'PASS' : warnOnly ? 'WARN' : 'FAIL', detail });
  add('LENGTH', t.length <= LIMIT, `${t.length} / ${LIMIT} characters`);
  const first = t.split('\n')[0] ?? '';
  add('FIRST LINE', first.length <= TRUNCATE && !/^[#@]/.test(first) && !/^(hey|hi|hello)\b/i.test(first),
    first.length > TRUNCATE ? `${first.length} characters, cut by "... more" at about ${TRUNCATE}` : /^[#@]/.test(first) ? 'opens on a hashtag or mention' : /^(hey|hi|hello)\b/i.test(first) ? 'opens on a greeting' : `${first.length} characters, lands whole`);
  const tags = hashtagsIn(t);
  const filler = tags.filter((x) => FILLER_TAGS.has(x.toLowerCase()));
  add('HASHTAGS', tags.length <= HASHTAG_LIMIT && !filler.length,
    tags.length > HASHTAG_LIMIT ? `${tags.length} tags, Instagram allows ${HASHTAG_LIMIT}` : filler.length ? `filler tags: ${filler.join(' ')}` : `${tags.length} tag(s)`);
  const links = t.match(LINK_RE) ?? [];
  add('LINKS', !links.length, links.length ? `captions aren't clickable: ${links.join(' ')}` : 'no dead links');
  const asks = ASKS.filter(([re]) => re.test(t)).map(([, n]) => n);
  add('ONE ASK', asks.length === 1, asks.length ? asks.join(', ') : 'no call to action', true);
  if (keywords.length) {
    const body = t.replace(HASHTAG_RE, ' ').toLowerCase();
    const missing = keywords.filter((k) => !body.includes(k.toLowerCase()));
    add('SEARCH TERMS', !missing.length, missing.length ? `missing: ${missing.join(', ')}` : `${keywords.length}/${keywords.length} present`, true);
  }
  return { checks, verdict: checks.some((c) => c.status === 'FAIL') ? 'FIX' : 'READY' };
}

// The caption the Reel is posted with: the plan's own igCaption when written, otherwise the description and the
// hashtags without YouTube-only or filler ones. Always cleaned so Instagram can't refuse it.
export function instagramCaption(p: { description: string; hashtags: string[]; igCaption?: string }): string {
  if (p.igCaption?.trim()) return cleanCaption(p.igCaption);
  const tags = p.hashtags.filter((h) => !FILLER_TAGS.has(h.toLowerCase()));
  return cleanCaption(`${p.description.trim()}${tags.length ? `\n\n${tags.join(' ')}` : ''}`);
}

// Last line of defence at publish time (also for videos made before igCaption existed): keep the first 5 hashtags,
// drop links, and stay inside the character limit.
export function cleanCaption(text: string): string {
  let seen = 0;
  let out = text.replace(LINK_RE, '').replace(/(^|\s)(#[A-Za-z0-9_]+)/g, (m, sp: string) => (++seen <= HASHTAG_LIMIT ? m : sp));
  out = out.split('\n').map((l) => l.replace(/[ \t]+$/g, '').replace(/ {2,}/g, ' ')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return out.length > LIMIT ? out.slice(0, LIMIT).replace(/\s+\S*$/, '') : out;
}

export function formatLint(r: ReturnType<typeof lintCaption>): string {
  return [...r.checks.map((c) => `${c.status.padEnd(4)}  ${c.check.padEnd(12)}  ${c.detail}`), `VERDICT  ${r.verdict}`].join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const k = args.indexOf('--keywords');
  const keywords = k >= 0 ? (args.splice(k, 2)[1] ?? '').split(',').map((s) => s.trim()).filter(Boolean) : [];
  const input = args.join(' ');
  const text = await readFile(input, 'utf8').catch(() => input);
  if (!text.trim()) { console.error('Usage: npm run igcaption -- caption.txt [--keywords "a,b"]'); process.exit(2); }
  const r = lintCaption(text, keywords);
  console.log(formatLint(r));
  process.exit(r.verdict === 'READY' ? 0 : 1);
}
