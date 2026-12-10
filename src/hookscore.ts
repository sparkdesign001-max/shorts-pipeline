// TypeScript port of hookscore.py from the yt-script skill
// (github.com/Jakeschincariol/youtube-agent-skill, MIT). Same five properties,
// same weights: verdict = 60% mean + 40% weakest property.
// The formulas live in .claude/skills/yt-script/hooks.json so the skill and
// the pipeline share one copy.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

type Formula = { id: string; name: string; shape: string; example: string; fails_when: string; match: string[] };
const hooksFile = fileURLToPath(new URL('../.claude/skills/yt-script/hooks.json', import.meta.url));
const data = JSON.parse(readFileSync(hooksFile, 'utf8')) as { rules: string[]; hooks: Formula[] };
export const HOOK_RULES = data.rules;
export const FORMULAS = data.hooks;

const FILLER = new Set(['basically', 'actually', 'literally', 'just', 'really', 'very', 'so', 'kind', 'sort', 'like',
  'guys', 'hey', 'welcome', 'today', 'video', 'subscribe', 'channel']);
const VAGUE = new Set(['amazing', 'incredible', 'insane', 'crazy', 'huge', 'massive', 'game', 'changer', 'secret',
  'powerful', 'ultimate', 'best', 'revolutionary', 'mind', 'blowing', 'unbelievable']);
const CONCRETE = /\b(\d[\d,.]*\s?(%|k|m|x|s|m|h)?|\$\d|\d+\s?(second|minute|hour|day|week|month|year)s?)\b/gi;
const YOU = /\b(you|your|you're|youre|yourself)\b/gi;
const STAKE = /\b(lose|lost|wasting|waste|quit|fail|broke|cost|risk|before|stop|never|die|dying|dead)\b/gi;
const CURIOSITY = /\b(why|how|what|which|until|before|but|nobody|almost|except|reason|actually)\b/gi;

const clamp = (n: number) => Math.max(0, Math.min(100, n));
const count = (re: RegExp, t: string) => (t.match(re) ?? []).length;
const words = (t: string) => t.toLowerCase().match(/[a-z0-9'%$.]+/g) ?? [];

function specificity(t: string) {
  const w = words(t);
  if (!w.length) return 0;
  let s = 34 + count(CONCRETE, t) * 22 - w.filter((x) => VAGUE.has(x)).length * 16 - w.filter((x) => FILLER.has(x)).length * 5;
  // Capitalised words that are not sentence-initial read as named things.
  const named = t.split(/\s+/).filter(Boolean).slice(1).filter((x) => /^[A-Z]/.test(x)).length;
  s += Math.min(18, 6 * named);
  return clamp(s);
}
function address(t: string) {
  const first = /\b(you|your|you're|youre|yourself)\b/i.test(t.split(/\s+/).filter(Boolean).slice(0, 6).join(' ')) ? 30 : 0;
  return clamp(26 + count(YOU, t) * 20 + first);
}
const stakes = (t: string) => clamp(22 + count(STAKE, t) * 26 + (count(CONCRETE, t) ? 14 : 0));
function curiosity(t: string) {
  const q = t.trim().endsWith('?') ? 18 : 0;
  const closed = /\b(because|so that|which means)\b/i.test(t) ? -18 : 0; // a hook that answers itself
  return clamp(24 + count(CURIOSITY, t) * 17 + q + closed);
}
function brevity(t: string) {
  const n = words(t).length;
  if (n === 0) return 0;
  if (n >= 9 && n <= 24) return 100;
  return n < 9 ? Math.max(30, 100 - (9 - n) * 11) : Math.max(10, 100 - (n - 24) * 7);
}

export const FIX = {
  SPECIFICITY: 'swap one adjective for a number, a name or a date',
  ADDRESS: "say 'you' in the first six words",
  STAKES: 'name what it costs them to keep doing it the current way',
  CURIOSITY: 'cut the half of the sentence that answers itself',
  BREVITY: '9 to 24 words. Read it out loud and stop where you run out of breath',
} as const;
type Prop = keyof typeof FIX;
const PROPS: [Prop, (t: string) => number][] = [
  ['SPECIFICITY', specificity], ['ADDRESS', address], ['STAKES', stakes], ['CURIOSITY', curiosity], ['BREVITY', brevity],
];

export type HookScore = {
  hook: string; properties: Record<Prop, number>; verdict: number;
  band: 'STRONG' | 'WORKABLE' | 'WEAK'; formula: string; weakest: Prop; fix: string;
};

export function scoreHook(hook: string): HookScore {
  const t = hook.trim();
  const properties = Object.fromEntries(PROPS.map(([n, fn]) => [n, fn(t)])) as Record<Prop, number>;
  const vals = Object.values(properties);
  const verdict = Math.round(0.6 * (vals.reduce((a, b) => a + b, 0) / vals.length) + 0.4 * Math.min(...vals));
  let formula = 'Unclassified';
  let hits = 0;
  for (const f of FORMULAS) {
    const n = f.match.filter((p) => new RegExp(p, 'i').test(t)).length;
    if (n > hits) { formula = f.name; hits = n; }
  }
  const weakest = (Object.keys(properties) as Prop[]).reduce((a, b) => (properties[b] < properties[a] ? b : a));
  const band = verdict >= 72 ? 'STRONG' : verdict >= 55 ? 'WORKABLE' : 'WEAK';
  return { hook: t, properties, verdict, band, formula, weakest, fix: FIX[weakest] };
}

export const rankHooks = (hooks: string[]) => hooks.map(scoreHook).sort((a, b) => b.verdict - a.verdict);

export const formatScore = (s: HookScore) =>
  `${s.verdict} ${s.band} (${s.formula}) · ` +
  Object.entries(s.properties).map(([k, v]) => `${k.slice(0, 4)} ${v}`).join(' · ');

// CLI for the writing task: npm run hookscore -- "hook one" "hook two" ...
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const hooks = process.argv.slice(2).filter((h) => h.trim());
  if (!hooks.length) { console.error('usage: npm run hookscore -- "hook one" "hook two" ...'); process.exit(1); }
  for (const s of rankHooks(hooks)) console.log(`${formatScore(s)}\n    "${s.hook}"${s.band === 'STRONG' ? '' : `\n    fix: ${s.fix}`}`);
}
