// TypeScript port of title.py from the yt-package skill
// (github.com/Jakeschincariol/youtube-agent-skill, MIT), plus yt-seo's "query test".
// Same rules and score: 100 - 14 per issue + 4 per good point.
// Shorts get no custom thumbnail from the API, so the "thumbnail" here is the big hook text on the first frame,
// which is what the Shorts shelf and the feed show. It should say what the title doesn't.
//   npm run titlecheck -- "title one" "title two" ...          ranks titles
//   npm run titlecheck -- --thumb "first frame text" "title"   also checks the pairing
import { fileURLToPath } from 'node:url';

const DESKTOP = 60, MOBILE = 40, HARD = 100;
const VAGUE = new Set(['amazing', 'incredible', 'insane', 'crazy', 'huge', 'massive', 'ultimate', 'best', 'powerful',
  'secret', 'revolutionary', 'mindblowing', 'epic', 'perfect', 'complete', 'everything']);
export const STOP = new Set(['the', 'a', 'an', 'of', 'for', 'to', 'in', 'on', 'and', 'or', 'is', 'are', 'with', 'your', 'you',
  'my', 'i', 'this', 'that', 'it', 'how', 'what', 'why']);

const words = (t: string) => t.toLowerCase().match(/[a-z0-9']+/g) ?? [];
// Hashtags don't count toward what a viewer reads: YouTube shows them as links above the title.
export const stripTags = (t: string) => t.replace(/(^|\s)#\w+/g, ' ').replace(/\s+/g, ' ').trim();

export type TitleCheck = { title: string; chars: number; score: number; issues: [string, string][]; good: string[] };

export function checkTitle(title: string, thumb?: string): TitleCheck {
  const t = stripTags(title);
  const n = t.length;
  const issues: [string, string][] = [];
  const good: string[] = [];
  if (n > HARD) issues.push(['length', `${n} characters - YouTube's hard limit is ${HARD}`]);
  else if (n > DESKTOP) issues.push(['length', `${n} characters - desktop search cuts near ${DESKTOP}`]);
  else good.push(`${n} characters, inside the ${DESKTOP}-character desktop cut`);
  if (n > MOBILE) {
    const head = t.slice(0, MOBILE).split(' ').slice(0, -1).join(' ');
    issues.push(['mobile', `a mobile feed shows about "${head}..." - check the subject survives`]);
  }
  const caps = t.split(/\s+/).filter((w) => w.length > 2 && w === w.toUpperCase() && /[A-Z]/.test(w));
  if (caps.length > 2) issues.push(['shouting', `${caps.length} all-caps words - two is the ceiling before it reads as spam`]);
  else if (caps.length) good.push(`${caps.length} all-caps word for emphasis`);
  const v = [...new Set(words(t).filter((w) => VAGUE.has(w)))].sort();
  if (v.length) issues.push(['vague', `${v.join(', ')} - swap for a number, a name or a date`]);
  const nums = t.match(/\d[\d,.]*%?/g) ?? [];
  if (nums.length) good.push(`carries a concrete figure (${nums.slice(0, 3).join(', ')})`);
  else issues.push(['no-number', 'no number, date or name - the most reliable single fix']);
  if (t.endsWith('?')) good.push('open question in the title');
  if (!words(t).slice(0, 3).some((w) => !STOP.has(w))) issues.push(['front-load', 'the first three words are all filler - move the subject forward']);
  if (thumb) {
    const tw = new Set(words(t).filter((w) => !STOP.has(w)));
    const shared = [...new Set(words(thumb).filter((w) => !STOP.has(w) && tw.has(w)))].sort();
    if (shared.length) issues.push(['duplicate', `first-frame text repeats the title on ${shared.join(', ')} - it should say what the title does not`]);
    else good.push('first-frame text and title carry different words');
    if (words(thumb).length > 4) issues.push(['thumb-length', `${words(thumb).length} words of first-frame text - three is the ceiling at feed size`]);
  }
  const score = Math.max(0, Math.min(100, 100 - 14 * issues.length + 4 * good.length));
  return { title: t, chars: n, score, issues, good };
}

export const rankTitles = (titles: string[], thumb?: string) => titles.map((t) => checkTitle(t, thumb)).sort((a, b) => b.score - a.score);

// yt-seo's query test: each search query this short should win must have its words in the title or the first
// two lines of the description (what shows above "...more" and in the search snippet).
export function queryTest(queries: string[], title: string, description: string) {
  const fold = new Set(words(`${stripTags(title)} ${description.split(/\n/).slice(0, 2).join(' ')}`));
  // Loose plural match: "dams" covers "dam".
  const has = (w: string) => fold.has(w) || fold.has(`${w}s`) || fold.has(w.replace(/s$/, ''));
  return queries.map((q) => {
    const need = words(q).filter((w) => !STOP.has(w));
    const missing = need.filter((w) => !has(w));
    return { query: q, missing };
  });
}

export const formatTitle = (r: TitleCheck) => [
  `${r.score} "${r.title}" (${r.chars} chars)`,
  ...r.issues.map(([k, m]) => `    x  ${k.padEnd(12)} ${m}`),
  ...r.good.map((m) => `    ok              ${m}`),
].join('\n');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const ti = a.indexOf('--thumb');
  const thumb = ti >= 0 ? a[ti + 1] : undefined;
  const titles = a.filter((x, i) => x.trim() && i !== ti && i !== ti + 1);
  if (!titles.length) { console.error('usage: npm run titlecheck -- [--thumb "first frame text"] "title one" "title two" ...'); process.exit(1); }
  for (const r of rankTitles(titles, thumb)) console.log(formatTitle(r));
}
