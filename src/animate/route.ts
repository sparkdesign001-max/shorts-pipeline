// Finds two places and the route between them for the map-route style.
// A port of the skill's scripts/route.py: Nominatim (Photon as fallback) for places, OSRM on the FOSSGIS
// servers for walk/bike/drive routes, a great-circle arc for flights. These are free community servers:
// one request at a time, about one a second, a few per video.
const UA = 'shorts-pipeline-map-route/1.0 (a few routes per day)';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(url: string): Promise<any> {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(40_000) });
  const text = await res.text();
  try { return JSON.parse(text); } catch { throw new Error(`${new URL(url).host} returned ${res.status}`); }
}

type Place = { name: string; lat: number; lon: number; display: string };

async function geocode(q: string): Promise<Place> {
  const m = q.replace(/\s/g, '').match(/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/);
  if (m) return { name: q, lat: Number(m[1]), lon: Number(m[2]), display: q };
  try {
    const r = await get('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ q, format: 'jsonv2', limit: '1' }));
    if (Array.isArray(r) && r[0]) return { name: r[0].name || q.split(',')[0].trim(), lat: Number(r[0].lat), lon: Number(r[0].lon), display: r[0].display_name ?? '' };
  } catch (e) { console.warn(`  Nominatim failed (${(e as Error).message}), trying Photon`); }
  const r = await get('https://photon.komoot.io/api/?' + new URLSearchParams({ q, limit: '1' }));
  const f = r.features?.[0];
  if (!f) throw new Error(`No place found for "${q}"`);
  const [lon, lat] = f.geometry.coordinates;
  return { name: f.properties?.name || q.split(',')[0].trim(), lat, lon, display: [f.properties?.name, f.properties?.city, f.properties?.country].filter(Boolean).join(', ') };
}

const rad = (d: number) => (d * Math.PI) / 180;
function haversine(a: [number, number], b: [number, number]) {
  const [lo1, la1, lo2, la2] = [rad(a[0]), rad(a[1]), rad(b[0]), rad(b[1])];
  const h = Math.sin((la2 - la1) / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin((lo2 - lo1) / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
}
function greatCircle(a: [number, number], b: [number, number], n = 160): [number, number][] {
  const [lo1, la1, lo2, la2] = [rad(a[0]), rad(a[1]), rad(b[0]), rad(b[1])];
  const d = 2 * Math.asin(Math.sqrt(Math.sin((la2 - la1) / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin((lo2 - lo1) / 2) ** 2));
  if (d < 1e-9) return [a, b];
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(la1) * Math.cos(lo1) + B * Math.cos(la2) * Math.cos(lo2);
    const y = A * Math.cos(la1) * Math.sin(lo1) + B * Math.cos(la2) * Math.sin(lo2);
    const z = A * Math.sin(la1) + B * Math.sin(la2);
    out.push([(Math.atan2(y, x) * 180) / Math.PI, (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI]);
  }
  for (let i = 1; i < out.length; i++) {
    while (out[i][0] - out[i - 1][0] > 180) out[i][0] -= 360;
    while (out[i][0] - out[i - 1][0] < -180) out[i][0] += 360;
  }
  return out;
}
async function osrm(profile: 'foot' | 'bike' | 'car', a: [number, number], b: [number, number]) {
  const coords = `${a[0].toFixed(6)},${a[1].toFixed(6)};${b[0].toFixed(6)},${b[1].toFixed(6)}`;
  const urls = [`https://routing.openstreetmap.de/routed-${profile}/route/v1/driving/${coords}?overview=full&geometries=geojson`];
  if (profile === 'car') urls.push(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`);
  for (const u of urls) {
    try {
      const r = await get(u);
      if (r.code === 'Ok' && r.routes?.length) return { coords: r.routes[0].geometry.coordinates as [number, number][], dist: Number(r.routes[0].distance), dur: Number(r.routes[0].duration) };
      return null;
    } catch (e) { console.warn(`  ${new URL(u).host}: ${(e as Error).message}`); }
  }
  throw new Error('The routing servers could not be reached');
}
const thin = <T,>(c: T[], keep = 1500) => c.length <= keep ? c : Array.from({ length: keep }, (_, i) => c[Math.round((i * (c.length - 1)) / (keep - 1))]);

export type RouteAsk = { from: string; to: string; fromLabel?: string; toLabel?: string; mode?: 'auto' | 'walk' | 'bike' | 'drive' | 'fly'; title?: string; style?: 'light' | 'dark' | 'color' };

export async function routeSpec(ask: RouteAsk): Promise<Record<string, unknown>> {
  const A = await geocode(ask.from);
  await sleep(1100); // Nominatim fair use: one request a second
  const B = await geocode(ask.to);
  console.log(`  map: ${A.display} -> ${B.display}`);
  const pa: [number, number] = [A.lon, A.lat], pb: [number, number] = [B.lon, B.lat];
  const straight = haversine(pa, pb);
  let mode = ask.mode ?? 'auto';
  if (mode === 'auto') mode = straight < 4000 ? 'walk' : straight < 900_000 ? 'drive' : 'fly';
  let route: Awaited<ReturnType<typeof osrm>> = null;
  if (mode !== 'fly') {
    route = await osrm(({ walk: 'foot', bike: 'bike', drive: 'car' } as const)[mode], pa, pb);
    if (route && route.dist > 4 * Math.max(straight, 1) && straight > 50_000) route = null;
    if (!route) mode = 'fly';
  }
  const coords = route ? route.coords : greatCircle(pa, pb);
  const dist = route ? route.dist : straight;
  const dur = route ? route.dur : dist / (850 / 3.6) + 1800;
  const r6 = (x: number) => Math.round(x * 1e6) / 1e6;
  return {
    style: ask.style ?? 'light', mode, units: 'metric',
    from: { name: ask.fromLabel || A.name, lon: r6(pa[0]), lat: r6(pa[1]) },
    to: { name: ask.toLabel || B.name, lon: r6(pb[0]), lat: r6(pb[1]) },
    distance_m: Math.round(dist * 10) / 10, duration_s: Math.round(dur * 10) / 10,
    route: thin(coords).map(([x, y]) => [r6(x), r6(y)]),
    ...(ask.title ? { title: ask.title } : {}),
  };
}
