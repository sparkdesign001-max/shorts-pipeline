import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ShortProps } from '../remotion/types.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function renderShort(props: ShortProps, jobDir: string, outFile: string) {
  let lastPct = -1;
  const serveUrl = await bundle({ entryPoint: path.join(root, 'remotion/index.ts'), publicDir: jobDir });
  // Optional: point at an installed Chrome instead of letting Remotion download one.
  const browserExecutable = process.env.REMOTION_BROWSER || null;
  const composition = await selectComposition({ serveUrl, id: 'Short', inputProps: props, browserExecutable });
  await renderMedia({
    composition, serveUrl, codec: 'h264', outputLocation: outFile, inputProps: props,
    audioCodec: 'aac', crf: 20, concurrency: null, browserExecutable,
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 10) * 10;
      if (pct > lastPct) { lastPct = pct; console.log(`Rendering ${pct}%`); }
    },
  });
}
