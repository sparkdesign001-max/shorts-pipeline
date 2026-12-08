// Background scenes ported from Artem Novitckii's claude-animation-skills
// (https://github.com/artemnovitckii/claude-animation-skills, MIT licence, see
// remotion/ANIMATION-SKILLS-LICENSE). The originals are GSAP/HyperFrames
// templates; these are Remotion versions of the 2D ones, drawn from the frame
// number, recoloured to the topic's theme and without their on-screen text
// (the short has its own captions):
//   KurzSpace  <- /kurzgesagt  flat planets with a night side, glow, twinkling stars
//   GrowthTree <- /dan-koe     one dot grows into a hairline tree that splits at every step
//   Steps      <- /minimalistic-graphics  steps rise, a dot hops up them, orbit at the top
//   LineGraph  <- /graph       a smooth line draws itself with a glowing tip
import React, { useMemo } from 'react';
import { AbsoluteFill } from 'remotion';

const W = 1080;
const H = 1920;
const TAU = Math.PI * 2;

export type SceneLook = { bg: [string, string, string]; accent: string; accent2: string };
type SceneProps = { frame: number; look: SceneLook; seed: number };

// The skills' own seeded random (mulberry32), so every scene is stable between frames.
const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const out3 = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const out2 = (x: number) => 1 - Math.pow(1 - clamp(x), 2);
const in2 = (x: number) => Math.pow(clamp(x), 2);
const backOut = (x: number, s = 1.70158) => { const t = clamp(x) - 1; return 1 + (s + 1) * t * t * t + s * t * t; };

/* ------------------------------------------------------------------ /kurzgesagt */

type PlanetSpec = { cx: number; cy: number; r: number; cols: string[]; rings?: boolean; earth?: boolean; delay: number; side: number };

const Planet: React.FC<{ p: PlanetSpec; id: string; t: number; seed: number }> = ({ p, id, t, seed }) => {
  const { cx, cy, r, cols } = p;
  const blotches = useMemo(() => { const rand = rng(seed); return Array.from({ length: 5 }, () => [rand(), rand(), rand(), rand()]); }, [seed]);
  const k = backOut((t - p.delay) / 0.34, 1.25 * 1.70158);
  if (t < p.delay) return null;
  const q = 1 - k;
  return (
    <g transform={`translate(${p.side * 760 * q} 0) rotate(${p.side * 40 * q} ${cx} ${cy})`}>
      <clipPath id={id}><circle cx={cx} cy={cy} r={r} /></clipPath>
      <circle cx={cx} cy={cy} r={r * 1.12} fill={cols[0]} opacity={0.5} filter="url(#kglow)" />
      {p.rings && <ellipse cx={cx} cy={cy} rx={r * 2.15} ry={r * 0.42} fill="none" stroke="#e7c98d" strokeWidth={r * 0.2} opacity={0.85} transform={`rotate(-14 ${cx} ${cy})`} />}
      <g clipPath={`url(#${id})`}>
        <circle cx={cx} cy={cy} r={r} fill={cols[0]} />
        {cols.length > 2
          ? Array.from({ length: 7 }, (_, b) => {
            const yy = cy - r + (b + 0.5) * ((2 * r) / 7);
            return <rect key={b} x={cx - r} y={yy - r * 0.06 - (b % 2) * r * 0.03} width={2 * r} height={r * (0.1 + (b % 3) * 0.05)} fill={cols[1 + (b % (cols.length - 1))]} opacity={0.8} />;
          })
          : blotches.map(([a, b, c, d], i) => <ellipse key={i} cx={cx + (a - 0.3) * r * 1.2} cy={cy + (b - 0.5) * r * 1.4} rx={r * (0.18 + c * 0.2)} ry={r * (0.1 + d * 0.12)} fill={cols[1]} opacity={0.75} />)}
        {p.earth && [[-0.3, -0.2, 0.5, 0.35], [0.35, 0.25, 0.4, 0.3], [0.1, -0.55, 0.3, 0.18]].map(([dx, dy, a, b], i) =>
          <ellipse key={`e${i}`} cx={cx + dx * r} cy={cy + dy * r} rx={a * r} ry={b * r} fill="#3fd28f" />)}
        {/* night side, lit from the right */}
        <ellipse cx={cx - r * 0.55} cy={cy} rx={r * 1.02} ry={r * 1.25} fill="#1c1653" opacity={0.78} />
        <circle cx={cx + r * 0.35} cy={cy - r * 0.38} r={r * 0.22} fill="#fff" opacity={0.16} filter="url(#ksoft)" />
      </g>
      {p.rings && <path d={`M${cx - r * 2.15},${cy} A${r * 2.15},${r * 0.42} 0 0 0 ${cx + r * 2.15},${cy}`} fill="none" stroke="#f3dca7" strokeWidth={r * 0.2} opacity={0.95} transform={`rotate(-14 ${cx} ${cy})`} />}
    </g>
  );
};

const PLANET_SETS: Omit<PlanetSpec, 'delay' | 'side'>[][] = [
  [
    { cx: 760, cy: 1330, r: 230, cols: ['#f7cf9b', '#e39b67', '#f8e6c4', '#c97c58'] },
    { cx: 300, cy: 720, r: 105, cols: ['#f7dfa6', '#e3b871', '#f8ecc8'], rings: true },
    { cx: 830, cy: 470, r: 62, cols: ['#3aa0ff', '#2b7fe0'], earth: true },
    { cx: 200, cy: 1560, r: 44, cols: ['#ddd7f0', '#b5adcf'] },
  ],
  [
    { cx: 300, cy: 1400, r: 200, cols: ['#9ff0ee', '#62cfd8'] },
    { cx: 780, cy: 820, r: 120, cols: ['#ff7a5c', '#c4433b'] },
    { cx: 260, cy: 470, r: 70, cols: ['#ffd98a', '#e9a45a'] },
    { cx: 860, cy: 1580, r: 90, cols: ['#6d93ff', '#3d5fe0'] },
  ],
];

export const KurzSpace: React.FC<SceneProps> = ({ frame, seed }) => {
  const t = frame / 30;
  const stars = useMemo(() => {
    const rand = rng(11 + seed);
    const dots = Array.from({ length: 170 }, (_, i) => ({ x: rand() * W, y: rand() * H, r: rand() < 0.85 ? 1 + rand() * 2.2 : 3 + rand() * 1.5,
      fill: rand() < 0.6 ? '#6f5fd6' : '#d9d2ff', o: 0.35 + rand() * 0.6, tw: i % 4 === 0 ? 0.5 + rand() * 0.6 : 0, ph: rand() * 6 }));
    const sparkles = Array.from({ length: 14 }, () => ({ x: rand() * W, y: rand() * H, s: 6 + rand() * 7, ph: rand() * 6 }));
    return { dots, sparkles };
  }, [seed]);
  const planets = PLANET_SETS[seed % PLANET_SETS.length].map((p, i) => ({ ...p, delay: 0.1 + i * 0.29, side: i % 2 ? 1 : -1 }));
  const drift = 14 - (24 * (t % 8)) / 8;
  return (
    <AbsoluteFill>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <defs>
          <linearGradient id="kbg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#140c3f" /><stop offset=".55" stopColor="#0c0830" /><stop offset="1" stopColor="#26103f" />
          </linearGradient>
          <radialGradient id="khaze" cx=".5" cy=".55" r=".6"><stop offset="0" stopColor="#3a1f86" stopOpacity=".45" /><stop offset="1" stopColor="#3a1f86" stopOpacity="0" /></radialGradient>
          <filter id="kglow" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="18" /></filter>
          <filter id="ksoft" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="6" /></filter>
        </defs>
        <rect width={W} height={H} fill="url(#kbg)" />
        <rect width={W} height={H} fill="url(#khaze)" />
        {stars.dots.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.fill}
            opacity={s.tw ? 0.12 + (s.o - 0.12) * (0.5 + 0.5 * Math.cos((t / s.tw) * Math.PI + s.ph)) : s.o} />
        ))}
        {stars.sparkles.map(({ x, y, s, ph }, i) => (
          <path key={i} d={`M${x},${y - s} Q${x},${y} ${x + s},${y} Q${x},${y} ${x},${y + s} Q${x},${y} ${x - s},${y} Q${x},${y} ${x},${y - s}Z`}
            fill="#b9aaff" opacity={0.2 + 0.5 * (0.5 + 0.5 * Math.cos((t / 0.7) * Math.PI + ph))} />
        ))}
        <g transform={`translate(0 ${drift})`}>
          {planets.map((p, i) => <Planet key={i} p={p} id={`kp${seed}-${i}`} t={t} seed={29 + seed * 10 + i} />)}
        </g>
      </svg>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ /dan-koe */

type Seg = { x: number; y: number; ang: number; len: number; d: number; parent: number; idx: number };

export const GrowthTree: React.FC<SceneProps> = ({ frame, look, seed }) => {
  const DEPTH = 8;
  const X0 = 540, Y0 = 1400;
  const segs = useMemo(() => {
    const rand = rng(5 + seed);
    const out: Seg[] = [];
    const grow = (x: number, y: number, ang: number, len: number, d: number, parent: number) => {
      const idx = out.length;
      out.push({ x, y, ang, len, d, parent, idx });
      if (d >= DEPTH - 1) return;
      const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
      for (const side of [-1, 1]) {
        const a = ang + side * (0.27 + rand() * 0.17) + (rand() - 0.5) * 0.1;
        grow(ex, ey, a, len * (0.72 + rand() * 0.06), d + 1, idx);
      }
    };
    grow(X0, Y0, -Math.PI / 2, 250, 0, -1);
    return out;
  }, [seed]);
  const sparks = useMemo(() => { const rand = rng(77 + seed); return Array.from({ length: 40 }, () => [rand() * TAU, 90 + rand() * 240, rand() < 0.3 ? 5 : 3]); }, [seed]);
  const t = frame / 30;
  const T0 = 0.3, STEP = 0.25, GROW = 0.27;
  const TP = T0 + (DEPTH - 1) * STEP + GROW;
  const dt = t - TP;
  const sway = dt > 0 ? Math.sin(dt * 2.4) * 0.045 * Math.exp(-dt * 0.6) * clamp(dt * 3) + Math.sin(dt * 0.9) * 0.012 : 0;
  const pos: [number, number][] = [];
  const lines: React.ReactNode[] = [];
  const tips: [number, number, number][] = [];
  for (const s of segs) {
    const k = out3((t - (T0 + s.d * STEP)) / GROW);
    if (k <= 0) continue;
    const base = s.parent >= 0 ? pos[s.parent] : [s.x, s.y];
    if (!base) continue;
    const a = s.ang + sway * s.d * 0.35;
    const ex = base[0] + Math.cos(a) * s.len * k, ey = base[1] + Math.sin(a) * s.len * k;
    pos[s.idx] = [ex, ey];
    lines.push(<line key={s.idx} x1={base[0]} y1={base[1]} x2={ex} y2={ey} stroke="#f2f2f2" strokeLinecap="round"
      strokeWidth={Math.max(1.2, 3.4 - s.d * 0.28)} opacity={dt > 0 ? 1 - 0.5 * out3((dt - 0.1) / 0.6) : 1} />);
    if (k < 1 || s.d === DEPTH - 1) tips.push([ex, ey, s.d]);
  }
  const q = dt;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 60%, ${look.bg[1]} 0%, #000 70%)` }}>
      <svg width={W} height={H}>
        {lines}
        {tips.map(([x, y, d], i) => {
          let r = Math.max(2.2, 16 * Math.pow(0.74, d));
          if (dt > 0) r *= 1 + 1.4 * Math.exp(-dt * 5) * clamp(dt * 14);
          return <circle key={i} cx={x} cy={y} r={r} fill={dt > 0 ? look.accent : '#fff'} style={dt > 0 ? { filter: `drop-shadow(0 0 8px ${look.accent})` } : undefined} />;
        })}
        {t < T0 && <circle cx={X0} cy={Y0} r={16 * out3(t / 0.2)} fill="#fff" />}
        {dt > 0 && (
          <g>
            <circle cx={X0} cy={Y0} r={20 + out3(q / 0.8) * 260} fill="none" stroke={look.accent} strokeWidth={3} opacity={clamp(1 - q / 0.8) * 0.8} />
            {sparks.map(([a, d, r], i) => {
              const e = out3(q / 0.9);
              return <circle key={i} cx={540 + Math.cos(a) * d * 1.7 * e} cy={760 + Math.sin(a) * d * e - Math.min(q, 3) * 40} r={r}
                fill={i % 3 ? '#fff' : look.accent2} opacity={clamp(q * 6) * (1 - 0.6 * clamp((q - 0.5) / 0.8))} />;
            })}
          </g>
        )}
      </svg>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ /minimalistic-graphics */

export const Steps: React.FC<SceneProps> = ({ frame, look }) => {
  const t = frame / 30;
  const N = 5, LX = 137, RX = 853;
  const BW = Math.min(116, ((RX - LX) / N) * 0.77);
  const pitch = (RX - LX - BW) / (N - 1);
  const BX = Array.from({ length: N }, (_, k) => LX + BW / 2 + k * pitch);
  const TOP = Array.from({ length: N }, (_, k) => 1240 - k * (720 / (N - 1)));
  const R = 31;
  const STEP = Math.min(0.5, Math.max(0.3, 1.6 / (N - 1)));
  const TP = 0.42 + STEP * (N - 2) + 0.58;
  const OX = BX[N - 1], OY = TOP[N - 1] - R;
  const barStart = (k: number) => (k === 0 ? 0.18 : 0.42 + STEP * (k - 1));
  const barY = (k: number) => 1960 + (TOP[k] - 1960) * out3((t - barStart(k)) / 0.3);

  // The dot: arrives, settles, then hops onto each new step.
  let bx = BX[0], by = TOP[0] - R, sx = 1, sy = 1;
  const arrive = t < 0.16 ? 2.1 * out2(t / 0.16) : t < 0.42 ? 2.1 - 1.1 * out3((t - 0.16) / 0.26) : 1;
  sx = sy = arrive;
  for (let k = 1; k < N; k++) {
    const th = barStart(k) + 0.2;
    if (t < th - 0.05) break;
    const y0 = TOP[k - 1] - R, y1 = TOP[k] - R, peak = Math.min(y0, y1) - 120;
    const u = t - th;
    if (u < 0) { sx = 1.18; sy = 0.78; continue; }
    bx = BX[k - 1] + (BX[k] - BX[k - 1]) * clamp(u / 0.3);
    by = u < 0.15 ? y0 + (peak - y0) * out2(u / 0.15) : u < 0.3 ? peak + (y1 - peak) * in2((u - 0.15) / 0.15) : y1;
    if (u < 0.2) { sx = 0.9; sy = 1.12; } else if (u >= 0.3 && u < 0.35) { sx = 1.22; sy = 0.74; } else { sx = 1; sy = 1; }
    if (u >= 0.35) { const b = backOut((u - 0.35) / 0.18, 3); sx = 1.22 - 0.22 * b; sy = 0.74 + 0.26 * b; }
  }
  const p = t - TP;
  const bars = p > 0 ? 1 - 0.68 * out2((p - 0.1) / 0.5) : 1;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 70%, ${look.bg[1]} 0%, #000 75%)` }}>
      <svg width={W} height={H}>
        <g fill="none" stroke="#f2f2f2" strokeWidth={3.5} opacity={bars}>
          {BX.map((x, k) => <rect key={k} x={x - BW / 2} y={barY(k)} width={BW} height={1700} />)}
        </g>
        {p > 0 && (
          <g>
            <circle cx={OX} cy={OY} r={140} fill="none" stroke={look.accent} strokeWidth={2} strokeDasharray="5 9"
              transform={`rotate(${-90 + 40 * clamp(p / 1.6) + p * 6} ${OX} ${OY})`}
              opacity={clamp((p - 0.05) / 0.55)} />
            <ellipse cx={OX} cy={OY} rx={220} ry={46} fill="none" stroke="#f2f2f2" strokeWidth={2}
              pathLength={1} strokeDasharray={`${out2((p - 0.18) / 0.6)} 1`} />
            <circle cx={OX} cy={OY} r={34 * (1 + 3.2 * out2(p / 0.6))} fill="none" stroke={look.accent} strokeWidth={3} opacity={0.9 * (1 - clamp(p / 0.6))} />
            {Array.from({ length: 22 }, (_, i) => {
              const a = (i / 22) * TAU + (i % 2) * 0.12;
              const d = 190 + (i % 4) * 34;
              const e = out3((p - 0.05) / 0.5);
              const o = p < 0.55 ? clamp((p - 0.05) / 0.5) : 1 - (1 - (i % 3 ? 0.35 : 0.8)) * out2((p - 0.55) / 0.5);
              return <circle key={i} cx={OX + Math.cos(a) * d * e} cy={OY + Math.sin(a) * d * e} r={i % 3 ? 4 : 6} fill={i % 3 ? '#fff' : look.accent} opacity={o} />;
            })}
          </g>
        )}
        {t < 0.6 && <circle cx={BX[0]} cy={TOP[0] - R} r={34 * (1 + 2.2 * out2((t - 0.2) / 0.5))} fill="none" stroke="#fff" strokeWidth={3} opacity={t > 0.2 ? 0.9 * (1 - clamp((t - 0.2) / 0.5)) : 0} />}
        <ellipse cx={bx} cy={by + R - R * sy} rx={R * sx} ry={R * sy} fill={look.accent} style={{ filter: `drop-shadow(0 0 16px ${look.accent})` }} />
      </svg>
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ /graph */

type Pt = [number, number];
// Catmull-Rom -> cubic beziers, as in the /graph template.
const bezierSegs = (P: Pt[]) => {
  const segs: [Pt, Pt, Pt, Pt][] = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    const k = 0.5 / 3;
    segs.push([p1, [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k], [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k], p2]);
  }
  return segs;
};
const lerp = (a: Pt, b: Pt, u: number): Pt => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
const splitAt = ([a, b, c, d]: [Pt, Pt, Pt, Pt], u: number): [Pt, Pt, Pt, Pt] => {
  const ab = lerp(a, b, u), bc = lerp(b, c, u), cd = lerp(c, d, u);
  const abc = lerp(ab, bc, u), bcd = lerp(bc, cd, u);
  return [a, ab, abc, lerp(abc, bcd, u)];
};

export const LineGraph: React.FC<SceneProps> = ({ frame, look, seed }) => {
  const t = frame / 30;
  const X0 = 120, X1 = 940, Y0 = 1330, Y1 = 770;
  // Decorative only: no axis values or numbers are shown, so no data is implied.
  const P = useMemo(() => {
    const rand = rng(3 + seed);
    const V = Array.from({ length: 9 }, (_, i) => Math.pow(1.45, i) * (0.85 + rand() * 0.3));
    const vmax = Math.max(...V);
    return V.map((v, i) => [X0 + (i * (X1 - X0)) / (V.length - 1), Y0 - (v / vmax) * (Y0 - Y1)] as Pt);
  }, [seed]);
  const segs = useMemo(() => bezierSegs(P), [P]);
  const T0 = 0.3, TD = 2.7, TE = T0 + TD;
  const raw = clamp((t - T0) / TD);
  const prog = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2; // power1.inOut
  const pos = prog * segs.length;
  const full = Math.floor(pos);
  let d = `M${P[0][0]},${P[0][1]}`;
  let tip: Pt = P[0];
  for (let i = 0; i < Math.min(full, segs.length); i++) { const [, c1, c2, e] = segs[i]; d += ` C${c1} ${c2} ${e}`; tip = e; }
  if (full < segs.length && pos > full) {
    const [, c1, c2, e] = splitAt(segs[full], pos - full);
    d += ` C${c1} ${c2} ${e}`; tip = e;
  }
  const grid = (i: number) => X0 + (X1 - X0) * out3((t - i * 0.06) / 0.45);
  const e = t - TE;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, #000 0%, ${look.bg[1]} 100%)` }}>
      <svg width={W} height={H}>
        {[Y0, (Y0 + Y1) / 2, Y1].map((y, i) => <line key={i} x1={X0} x2={grid(i)} y1={y} y2={y} stroke="#ffffff" strokeOpacity={0.18} strokeWidth={2} />)}
        {prog > 0 && <path d={d} fill="none" stroke={look.accent} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 12px ${look.accent})` }} />}
        {t > T0 && <circle cx={tip[0]} cy={tip[1]} r={13} fill="#000" stroke={look.accent} strokeWidth={5} />}
        {e > 0 && (
          <g>
            <circle cx={tip[0]} cy={tip[1]} r={13 + 47 * out2(e / 0.7)} fill={look.accent} opacity={0.18 * (1 - clamp(e / 0.7))} />
            <line x1={tip[0]} x2={tip[0]} y1={tip[1] + 22} y2={tip[1] + 22 + (Y0 - tip[1] - 22) * out2((e - 0.05) / 0.45)}
              stroke="#fff" strokeWidth={2} strokeDasharray="3 9" />
          </g>
        )}
      </svg>
    </AbsoluteFill>
  );
};

export const SCENES = { kurzgesagt: KurzSpace, 'dan-koe': GrowthTree, steps: Steps, graph: LineGraph };
export type SceneName = keyof typeof SCENES;
