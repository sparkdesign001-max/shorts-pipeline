// The queue of written scripts lives in GitHub issues labelled "queued": the Claude writing task opens one issue
// per short, with the plan as a ```json block in the body (see plans/WRITING.md). Create daily shorts takes the
// oldest valid one every 3 hours.
//   tsx src/tools/queue.ts next [count]        prints the issue numbers to make next; writes plans=[...] for Actions
//   tsx src/tools/queue.ts fetch <n> <file>    saves issue n's plan to file
//   tsx src/tools/queue.ts check               checks every queued issue (for the writing task)
import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { PlanSchema } from '../plans.js';

const repo = process.env.GITHUB_REPOSITORY || 'sparkdesign001-max/shorts-pipeline';
const run = promisify(execFile);
type Issue = { number: number; title: string; body: string | null; pull_request?: unknown };

// Through the gh CLI, so it works the same on GitHub Actions (GH_TOKEN) and in Claude's sessions.
async function api<T>(url: string): Promise<T> {
  const { stdout } = await run('gh', ['api', `repos/${repo}/${url}`], { maxBuffer: 64 * 1024 * 1024 });
  return JSON.parse(stdout) as T;
}

export function planFromBody(body: string): unknown {
  const m = body.match(/```json\s*\n([\s\S]*?)\n```/);
  if (!m) throw new Error('no ```json block in the issue body');
  return JSON.parse(m[1]);
}

async function queued(): Promise<Issue[]> {
  const list = await api<Issue[]>('issues?labels=queued&state=open&sort=created&direction=asc&per_page=100');
  return list.filter((i) => !i.pull_request);
}

function check(i: Issue): string | null {
  try { PlanSchema.parse(planFromBody(i.body ?? '')); return null; }
  catch (e) { return e instanceof Error && 'issues' in e ? (e as { issues: { path: unknown[]; message: string }[] }).issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; ') : String(e); }
}

const [cmd, a, b] = process.argv.slice(2);
if (cmd === 'next') {
  const want = Number(a || 1);
  const picks: number[] = [];
  for (const i of await queued()) {
    if (picks.length >= want) break;
    const bad = check(i);
    if (bad) console.error(`Skipping #${i.number} (${i.title}): ${bad}`);
    else picks.push(i.number);
  }
  if (!picks.length) throw new Error('No usable scripts queued. Is the Claude writing task running?');
  console.log(`Next: ${picks.map((n) => '#' + n).join(', ')}`);
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `plans=${JSON.stringify(picks)}\n`);
} else if (cmd === 'fetch') {
  const i = await api<Issue>(`issues/${a}`);
  await mkdir(path.dirname(path.resolve(b)), { recursive: true });
  await writeFile(b, JSON.stringify(planFromBody(i.body ?? ''), null, 2));
  console.log(`Saved #${a} (${i.title}) to ${b}`);
} else if (cmd === 'check') {
  const list = await queued();
  let bad = 0;
  for (const i of list) {
    const err = check(i);
    if (err) bad++;
    console.log(`${err ? 'BAD' : 'OK '} #${i.number} ${i.title}${err ? `\n    ${err}` : ''}`);
  }
  console.log(`${list.length} queued, ${list.length - bad} usable`);
} else {
  console.error('usage: queue.ts next [count] | fetch <n> <file> | check');
  process.exit(1);
}
