// Renders one shot with one of the animation templates in animate/<style>/template.html
// (from github.com/maverickmaltin/claude-animate-skills, MIT). Same method as the skills' own render.py:
// the spec is inlined into the page, the page is served on localhost, and every frame is drawn with
// window.render(t), screenshotted and piped into ffmpeg.
import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from 'playwright';

// The first five are from maverickmaltin/claude-animate-skills; the line-* ones are GSAP (HyperFrames) templates
// from artemnovitckii/claude-animation-skills (MIT), drawn by seeking their timeline. diorama is our own 3D world (animate/diorama);
// its shots can also be rendered realistically in Blender first (animate/realistic).
// paper-map (Vox-style paper collage map) and space-scale (Kurzgesagt-style flat space) are built on the same repo's
// vox and kurzgesagt skills, with scenes rewritten to take any place or any set of objects.
export const STYLES = ['stick-figure', 'graph', 'minimal-graphics', 'map-route', 'breakdown', 'line-tree', 'line-steps', 'line-graph', 'diorama', 'paper-map', 'space-scale'] as const;
export type Style = (typeof STYLES)[number];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const animateDir = path.join(root, 'animate');

export async function launchBrowser(): Promise<Browser> {
  const exe = process.env.CHROME || process.env.REMOTION_BROWSER || undefined;
  // WebGL (breakdown, map-route) runs on SwiftShader in headless CI machines.
  const args = ['--force-color-profile=srgb', '--font-render-hinting=none', '--hide-scrollbars', '--mute-audio',
    '--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  return chromium.launch({ headless: true, executablePath: exe, args, ...(proxy ? { proxy: { server: proxy, bypass: '127.0.0.1,localhost' } } : {}) });
}

// One tiny server for all pages: /<id>.html is a template with its spec inlined.
const pages = new Map<string, string>();
let server: Server | null = null;
let port = 0;
async function serve(): Promise<number> {
  if (server) return port;
  server = createServer(async (req, res) => {
    const url = (req.url ?? '').split('?')[0];
    const html = pages.get(url);
    if (html) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(html); return; }
    // Pictures rendered in Blender for a realistic reel (src/animate/realistic.ts): /photo/<shot>-<frame>.jpg
    const photo = url.match(/^\/photo\/(\d+-\d+\.jpg)$/);
    if (photo && process.env.REALISTIC_FRAMES) { try { const body = await readFile(path.join(process.env.REALISTIC_FRAMES, photo[1])); res.writeHead(200, { 'content-type': 'image/jpeg' }).end(body); } catch { res.writeHead(404).end(); } return; }
    if (url === '/paper-map/world.json') { res.writeHead(200, { 'content-type': 'application/json' }).end(await readFile(path.join(animateDir, 'paper-map', 'world.json'))); return; }
    if (url === '/vendor/gsap.min.js') { res.writeHead(200, { 'content-type': 'text/javascript' }).end(await readFile(path.join(root, 'node_modules/gsap/dist/gsap.min.js'))); return; }
    const font = url.match(/^\/fonts\/([\w.-]+\.(woff2|ttf))$/);
    if (font) { try { res.writeHead(200, { 'content-type': font[2] === 'ttf' ? 'font/ttf' : 'font/woff2' }).end(await readFile(path.join(animateDir, 'fonts', font[1]))); } catch { res.writeHead(404).end(); } return; }
    // three.js and MapLibre come from node_modules instead of a CDN, so renders don't depend on one.
    const m = url.match(/^\/vendor\/(three|maplibre-gl)\/(.+)$/);
    const file = m && path.resolve(root, 'node_modules', m[1], m[2]);
    if (!file || !file.startsWith(path.join(root, 'node_modules', m![1]) + path.sep)) { res.writeHead(404).end(); return; }
    try {
      const body = await readFile(file);
      const type = file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'application/octet-stream';
      res.writeHead(200, { 'content-type': type }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise<void>((r) => server!.listen(0, '127.0.0.1', r));
  port = (server.address() as { port: number }).port;
  return port;
}
export function stopServer() { server?.close(); server = null; }

// Sound cues a template can list in window.EVENTS (the satisfying scenes do).
export type ClipEvent = { t: number; type: string; v: number };

let counter = 0;
export async function renderClip(browser: Browser, style: Style, spec: Record<string, unknown>, out: string,
  o: { fps?: number; still?: number; maxSeconds?: number } = {}): Promise<{ seconds: number; events: ClipEvent[] }> {
  const fps = o.fps ?? 30;
  const template = await readFile(path.join(animateDir, style, 'template.html'), 'utf8');
  const id = `/${style}-${++counter}.html`;
  let html: string;
  if (template.includes('__SPEC__')) {
    // HyperFrames template: fill in the spec and length, then drive its GSAP timeline with window.render(t).
    const defaults = JSON.parse(await readFile(path.join(animateDir, style, 'defaults.json'), 'utf8'));
    const dur = Number(spec.duration) || 4;
    const merged = { ...defaults, ...spec };
    const blob = JSON.stringify(merged).replace(/<\//g, '<\\/');
    const shim = `<script>window.DURATION=${dur};window.render=(t)=>{window.__timelines.main.seek(t,false);};` +
      `document.fonts.ready.then(()=>{window.render(0);window.ready=true;});</script>`;
    html = template.replace('__SPEC__', () => blob).replace(/__DURATION__/g, dur.toFixed(3)).replace('</body>', `${shim}</body>`);
    if (!html.includes(shim)) html += shim;
  } else {
    if (!template.includes('/*SPEC*/null')) throw new Error(`${style} template has no /*SPEC*/null placeholder`);
    const blob = JSON.stringify({ size: '1080x1920', ...spec }).replace(/<\//g, '<\\/');
    html = template
      .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//g, '/vendor/three/')
      .replace(/https:\/\/unpkg\.com\/maplibre-gl@[\d.]+\//g, '/vendor/maplibre-gl/')
      .replace('/*SPEC*/null', () => blob);
  }
  pages.set(id, html);
  const p = await serve();
  const context = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1, ignoreHTTPSErrors: true });
  const page = await context.newPage();
  page.setDefaultTimeout(180_000);
  await page.addInitScript('window.__RENDERER__ = true;');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(`http://127.0.0.1:${p}${id}`);
    await page.waitForFunction('window.ready === true || !!window.renderError', undefined, { timeout: 180_000 });
    const err = await page.evaluate('window.renderError || null');
    if (err) throw new Error(`${style} page could not start: ${err}`);
    const duration = Number(await page.evaluate('window.DURATION || 6'));
    const frame = async (t: number, type: 'jpeg' | 'png' = 'jpeg') => {
      await page.evaluate((tt) => Promise.resolve((window as any).render(tt)), t);
      return page.screenshot(type === 'jpeg' ? { type, quality: 92 } : { type });
    };
    if (o.still != null) {
      const { writeFile } = await import('node:fs/promises');
      await writeFile(out, await frame(Math.min(o.still, duration), 'png'));
      return { seconds: duration, events: [] };
    }
    // The 3D map waits for map tiles on every frame, which is slow on CPU-only machines: draw it at 15 fps
    // and let ffmpeg repeat frames. Every style gets a time cap so one slow shot can't sink the whole run.
    // paper-map moves its paper in 12-a-second stop-motion steps anyway, so it is drawn at 15 fps too.
    const drawFps = style === 'map-route' || style === 'paper-map' ? Math.min(15, fps) : fps;
    const n = Math.round(duration * drawFps);
    const deadline = Date.now() + (o.maxSeconds ?? 600) * 1000;
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(drawFps), '-c:v', 'mjpeg', '-i', '-',
      '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-r', String(fps), out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise<number>((r) => ff.on('close', r));
    for (let i = 0; i < n; i++) {
      if (Date.now() > deadline) { ff.stdin.destroy(); ff.kill(); throw new Error(`${style} shot took longer than ${o.maxSeconds ?? 600}s`); }
      const buf = await frame(i / drawFps);
      if (i && i % (drawFps * 2) === 0 && style === 'map-route') console.log(`    map frame ${i}/${n}, ${((Date.now() - deadline) / 1000 + (o.maxSeconds ?? 600)).toFixed(0)}s`);
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    }
    ff.stdin.end();
    if ((await done) !== 0) throw new Error(`ffmpeg failed for ${out}`);
    if (errors.length) console.warn(`  ${style} page warnings: ${errors.slice(0, 3).join(' | ')}`);
    const events = (await page.evaluate('window.EVENTS || []')) as ClipEvent[];
    return { seconds: n / drawFps, events };
  } finally {
    pages.delete(id);
    await context.close();
  }
}
