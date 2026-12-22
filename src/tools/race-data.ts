// Pulls yearly numbers out of a public CSV as the items for a data race plan, so nobody retypes them.
//   one place, several columns:   npm run race-data -- --csv energy --entity World --cols coal_electricity,solar_electricity --from 1985
//   one column, several places:   npm run race-data -- --csv co2 --col co2 --entities "United States,China,India" --from 1970
// --csv: energy | co2 | gdp | population, or a raw.githubusercontent.com CSV link. --total <column> adds the yearly total.
// --scale 1e-12 --decimals 1 turns dollars into trillions. --step 5 keeps every fifth year (and the last).
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const RAW = 'https://raw.githubusercontent.com/';
export const SETS: Record<string, { url: string; entity: string; year: string }> = {
  energy: { url: `${RAW}owid/energy-data/master/owid-energy-data.csv`, entity: 'country', year: 'year' },
  co2: { url: `${RAW}owid/co2-data/master/owid-co2-data.csv`, entity: 'country', year: 'year' },
  gdp: { url: `${RAW}datasets/gdp/main/data/gdp.csv`, entity: 'Country Name', year: 'Year' },
  population: { url: `${RAW}datasets/population/main/data/population.csv`, entity: 'Country Name', year: 'Year' },
};

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []; let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift() ?? [];
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

type Ask = { entityCol: string; yearCol: string; entity?: string; cols?: string[]; col?: string; entities?: string[]; total?: string; from?: number; to?: number; step?: number; scale?: number; decimals?: number };
export function series(rows: Record<string, string>[], o: Ask) {
  const wanted = o.entities ?? [o.entity ?? 'World'];
  const cols = o.cols ?? [o.col!];
  if (rows.length) for (const c of [o.entityCol, o.yearCol, ...cols, ...(o.total ? [o.total] : [])]) if (!(c in rows[0])) throw new Error(`no column "${c}"`);
  const cell = new Map<string, Record<string, string>>();
  const seen = new Set<number>();
  for (const r of rows) if (wanted.includes(r[o.entityCol])) { cell.set(`${r[o.entityCol]}|${r[o.yearCol]}`, r); seen.add(Number(r[o.yearCol])); }
  for (const e of wanted) if (![...cell.keys()].some((k) => k.startsWith(`${e}|`))) throw new Error(`no rows for "${e}"`);
  const k = 10 ** (o.decimals ?? 3);
  const get = (e: string, y: number, c: string) => { const v = cell.get(`${e}|${y}`)?.[c]; return v ? Math.round(Number(v) * (o.scale ?? 1) * k) / k : null; };
  const pairs = o.entities ? wanted.map((e) => [e, o.col!, e]) : cols.map((c) => [wanted[0], c, c]);
  let years = [...seen].filter((y) => y >= (o.from ?? -Infinity) && y <= (o.to ?? Infinity)).sort((a, b) => a - b);
  // Stop at the last year every item has a number for.
  while (years.length && pairs.some(([e, c]) => get(e, years.at(-1)!, c) == null)) years.pop();
  if (!years.length) throw new Error('no year has a number for every item');
  const last = years.at(-1)!;
  if (o.step && o.step > 1) years = years.filter((y) => y === last || (y - years[0]) % o.step! === 0);
  return { years, items: pairs.map(([e, c, id]) => ({ id: id.toLowerCase().replace(/[^a-z0-9]+/g, '-'), values: years.map((y) => get(e, y, c)) })),
    ...(o.total ? { total: years.map((y) => get(wanted[0], y, o.total!)) } : {}) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = { type: 'string' } as const;
  const { values: a } = parseArgs({ options: { csv: s, entity: s, cols: s, col: s, entities: s, total: s, from: s, to: s, step: s, scale: s, decimals: s, 'entity-col': s, 'year-col': s } });
  const set = SETS[a.csv ?? ''] ?? { url: a.csv ?? '', entity: 'country', year: 'year' };
  if (!set.url.startsWith(RAW) || (!a.cols && !(a.col && a.entities))) { console.error('usage: race-data --csv energy|co2|gdp|population|<raw GitHub CSV link> (--entity World --cols a,b,c | --col x --entities "A,B,C") [--total col] [--from 1985] [--to 2025] [--step 5] [--scale 1] [--decimals 3]'); process.exit(1); }
  const res = await fetch(set.url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${set.url}: ${res.status}`);
  const list = (v?: string) => v?.split(',').map((q) => q.trim()).filter(Boolean);
  const num = (v?: string) => (v == null ? undefined : Number(v));
  const out = series(parseCsv(await res.text()), { entityCol: a['entity-col'] ?? set.entity, yearCol: a['year-col'] ?? set.year, entity: a.entity, cols: list(a.cols), col: a.col, entities: list(a.entities), total: a.total, from: num(a.from), to: num(a.to), step: num(a.step), scale: num(a.scale), decimals: num(a.decimals) });
  console.log(JSON.stringify(out).replace(/\{"id"/g, '\n  {"id"'));
}
