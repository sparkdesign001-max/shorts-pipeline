// Code-generated motion graphics for the background of every short.
// Everything is drawn with SVG/CSS from the frame number, so it is free,
// needs no downloads, and renders the same on GitHub Actions and the NAS.
import React from 'react';
import { AbsoluteFill, Easing, interpolate, random, spring, useVideoConfig } from 'remotion';
import type { Stat, Theme } from './types';

const W = 1080;
const H = 1920;

type Look = { bg: [string, string, string]; accent: string; accent2: string };
export const LOOKS: Record<Theme, Look> = {
  tech: { bg: ['#050b1f', '#0b1f4d', '#06283d'], accent: '#22d3ee', accent2: '#a78bfa' },
  finance: { bg: ['#03140d', '#0a2e22', '#0b1b2e'], accent: '#34d399', accent2: '#facc15' },
  sports: { bg: ['#1a0505', '#3b0a0a', '#0c1a3a'], accent: '#fb923c', accent2: '#facc15' },
  nature: { bg: ['#052e16', '#0f3d2e', '#0c3b4a'], accent: '#86efac', accent2: '#fde68a' },
  space: { bg: ['#02010a', '#120a2e', '#0a1030'], accent: '#c4b5fd', accent2: '#67e8f9' },
  entertainment: { bg: ['#1a0526', '#3b0a3f', '#150a33'], accent: '#f472b6', accent2: '#fbbf24' },
  general: { bg: ['#0b1020', '#1e1b4b', '#0f2a3d'], accent: '#60a5fa', accent2: '#f472b6' },
};

const r = (seed: string) => random(seed);
const loop = (frame: number, period: number) => (frame % period) / period;

/** Slowly moving gradient with two soft glows. Always the bottom layer. */
const Base: React.FC<{ look: Look; frame: number }> = ({ look, frame }) => {
  const angle = 160 + Math.sin(frame / 90) * 25;
  const g1x = 30 + Math.sin(frame / 70) * 20;
  const g1y = 25 + Math.cos(frame / 85) * 10;
  const g2x = 70 + Math.cos(frame / 60) * 20;
  const g2y = 75 + Math.sin(frame / 95) * 10;
  return (
    <AbsoluteFill style={{
      background: [
        `radial-gradient(circle at ${g1x}% ${g1y}%, ${look.accent}66 0%, transparent 42%)`,
        `radial-gradient(circle at ${g2x}% ${g2y}%, ${look.accent2}55 0%, transparent 45%)`,
        `linear-gradient(${angle}deg, ${look.bg[0]}, ${look.bg[1]} 55%, ${look.bg[2]})`,
      ].join(','),
    }} />
  );
};

/** Floating glowing dots. Shared by every theme. */
const Particles: React.FC<{ look: Look; frame: number; count?: number; seed: string }> = ({ look, frame, count = 40, seed }) => (
  <svg width={W} height={H} style={{ position: 'absolute' }}>
    {Array.from({ length: count }, (_, i) => {
      const speed = 0.4 + r(`${seed}s${i}`) * 1.4;
      const x = r(`${seed}x${i}`) * W + Math.sin(frame / 40 + i) * 30;
      const y = (((r(`${seed}y${i}`) * H - frame * speed) % H) + H) % H;
      const size = 2 + r(`${seed}r${i}`) * 6;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(frame / 25 + i * 1.7));
      return <circle key={i} cx={x} cy={y} r={size} fill={i % 3 ? look.accent : look.accent2} opacity={0.55 * tw}
        style={{ filter: `drop-shadow(0 0 ${size * 2}px ${look.accent})` }} />;
    })}
  </svg>
);

const Tech: React.FC<{ look: Look; frame: number }> = ({ look, frame }) => {
  const traces = Array.from({ length: 12 }, (_, i) => {
    let x = Math.round(r(`tx${i}`) * 10) * 108;
    let y = Math.round(r(`ty${i}`) * 16) * 120;
    const pts = [[x, y]];
    for (let s = 0; s < 5; s++) {
      if (s % 2 === 0) x += (r(`tdx${i}${s}`) > 0.5 ? 1 : -1) * 108 * (1 + Math.floor(r(`tl${i}${s}`) * 3));
      else y += 120 * (1 + Math.floor(r(`tl${i}${s}`) * 3));
      pts.push([x, y]);
    }
    return pts;
  });
  return (
    <AbsoluteFill>
      {/* Perspective floor grid rushing toward the viewer */}
      <div style={{
        position: 'absolute', left: -W, right: -W, bottom: -200, height: 1100,
        transform: 'perspective(600px) rotateX(62deg)', transformOrigin: 'center bottom',
        backgroundImage: `linear-gradient(${look.accent}55 2px, transparent 2px), linear-gradient(90deg, ${look.accent}55 2px, transparent 2px)`,
        backgroundSize: '120px 120px', backgroundPosition: `0 ${(frame * 4) % 120}px`,
        maskImage: 'linear-gradient(to top, black 30%, transparent 95%)', WebkitMaskImage: 'linear-gradient(to top, black 30%, transparent 95%)',
      }} />
      <svg width={W} height={H} style={{ position: 'absolute' }}>
        {traces.map((pts, i) => {
          const d = pts.map(([px, py], k) => `${k ? 'L' : 'M'}${px},${py}`).join(' ');
          const offset = -((frame * (6 + (i % 4) * 2) + i * 300) % 1800);
          return (
            <g key={i}>
              <path d={d} stroke={look.accent} strokeOpacity={0.18} strokeWidth={3} fill="none" />
              <path d={d} stroke={i % 2 ? look.accent : look.accent2} strokeWidth={5} fill="none" strokeLinecap="round"
                strokeDasharray="90 1800" strokeDashoffset={offset} style={{ filter: `drop-shadow(0 0 10px ${look.accent})` }} />
              <circle cx={pts[0][0]} cy={pts[0][1]} r={9 + 3 * Math.sin(frame / 8 + i)} fill="none" stroke={look.accent} strokeWidth={3} opacity={0.7} />
            </g>
          );
        })}
        {/* Rotating HUD rings */}
        <g transform={`translate(${W / 2}, 620)`} opacity={0.5}>
          <circle r={260} fill="none" stroke={look.accent} strokeWidth={3} strokeDasharray="40 22" transform={`rotate(${frame * 0.6})`} />
          <circle r={210} fill="none" stroke={look.accent2} strokeWidth={2} strokeDasharray="4 14" transform={`rotate(${-frame * 1.1})`} />
          <circle r={310} fill="none" stroke={look.accent} strokeWidth={8} strokeDasharray="160 820" transform={`rotate(${frame * 1.8})`} />
        </g>
      </svg>
    </AbsoluteFill>
  );
};

const Finance: React.FC<{ look: Look; frame: number }> = ({ look, frame }) => {
  const n = 36;
  const pts: [number, number][] = [];
  let v = 0;
  for (let i = 0; i < n; i++) {
    v += (r(`fv${i}`) - 0.38) * 70;
    pts.push([40 + (i / (n - 1)) * (W - 80), 1250 - v]);
  }
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const progress = interpolate(loop(frame, 150), [0, 0.8, 1], [0, 1, 1], { easing: Easing.out(Easing.cubic) });
  const shown = Math.max(2, Math.ceil(progress * n));
  const area = `${pts.slice(0, shown).map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ')} L${pts[shown - 1][0]},1700 L${pts[0][0]},1700 Z`;
  const [hx, hy] = pts[shown - 1];
  return (
    <AbsoluteFill>
      <svg width={W} height={H} style={{ position: 'absolute' }}>
        <defs>
          <linearGradient id="fa" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={look.accent} stopOpacity={0.35} />
            <stop offset="1" stopColor={look.accent} stopOpacity={0} />
          </linearGradient>
        </defs>
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1={0} x2={W} y1={300 + i * 120} y2={300 + i * 120} stroke="#ffffff" strokeOpacity={0.06} strokeWidth={2} />
        ))}
        {/* Candlesticks growing in */}
        {Array.from({ length: 16 }, (_, i) => {
          const up = r(`cu${i}`) > 0.35;
          const h = 60 + r(`ch${i}`) * 220;
          const grow = spring({ frame: frame - i * 3, fps: 30, config: { damping: 15 } });
          const x = 50 + i * 63;
          const base = 1820 - r(`cb${i}`) * 120;
          return (
            <g key={i} opacity={0.55}>
              <line x1={x + 18} x2={x + 18} y1={base - h * grow - 30} y2={base + 30} stroke={up ? look.accent : '#f87171'} strokeWidth={3} />
              <rect x={x} y={base - h * grow} width={36} height={h * grow} rx={4} fill={up ? look.accent : '#f87171'} />
            </g>
          );
        })}
        <path d={area} fill="url(#fa)" />
        <path d={line} fill="none" stroke={look.accent} strokeWidth={7} strokeLinejoin="round"
          pathLength={1} strokeDasharray={`${progress} 1`} style={{ filter: `drop-shadow(0 0 14px ${look.accent})` }} />
        <circle cx={hx} cy={hy} r={14 + 6 * Math.sin(frame / 4)} fill={look.accent2} style={{ filter: `drop-shadow(0 0 20px ${look.accent2})` }} />
        {Array.from({ length: 14 }, (_, i) => {
          const sym = ['₹', '%', '▲', '₹', '$'][i % 5];
          const y = (((r(`sy${i}`) * H - frame * (1 + r(`ss${i}`) * 2)) % H) + H) % H;
          return <text key={i} x={r(`sx${i}`) * W} y={y} fontSize={40 + r(`sz${i}`) * 50} fill={i % 2 ? look.accent : look.accent2}
            opacity={0.22} fontFamily="Arial Black, Arial, sans-serif" fontWeight={900}>{sym}</text>;
        })}
      </svg>
    </AbsoluteFill>
  );
};

const Sports: React.FC<{ look: Look; frame: number }> = ({ look, frame }) => (
  <AbsoluteFill>
    <svg width={W} height={H} style={{ position: 'absolute' }}>
      <defs>
        <linearGradient id="ray" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity={0.45} />
          <stop offset="1" stopColor="#ffffff" stopOpacity={0} />
        </linearGradient>
      </defs>
      {/* Stadium floodlights sweeping */}
      {[[-40, 0], [W + 40, 0]].map(([x, y], k) => {
        const swing = Math.sin(frame / 35 + k * 2) * 14 + (k ? -28 : 28);
        return (
          <g key={k} transform={`translate(${x},${y}) rotate(${swing})`}>
            <polygon points="0,0 -170,1900 170,1900" fill="url(#ray)" opacity={0.5} />
            <circle r={60} fill="#fff" opacity={0.85} style={{ filter: 'blur(14px)' }} />
          </g>
        );
      })}
      {/* Speed streaks */}
      {Array.from({ length: 26 }, (_, i) => {
        const len = 160 + r(`sl${i}`) * 340;
        const speed = 28 + r(`sp${i}`) * 34;
        const x = ((r(`sx${i}`) * (W + 1400) + frame * speed) % (W + 1400)) - 700;
        const y = r(`sy${i}`) * H;
        return <line key={i} x1={x} y1={y} x2={x + len} y2={y - len * 0.35} stroke={i % 3 ? look.accent : look.accent2}
          strokeWidth={3 + r(`sw${i}`) * 6} strokeLinecap="round" opacity={0.45} />;
      })}
      {/* Pulse rings */}
      {[0, 1, 2].map((k) => {
        const t = loop(frame + k * 20, 60);
        return <circle key={k} cx={W / 2} cy={1150} r={80 + t * 620} fill="none" stroke={look.accent} strokeWidth={10 * (1 - t)} opacity={1 - t} />;
      })}
      {/* Ball arc */}
      {(() => {
        const t = loop(frame, 75);
        const x = -60 + t * (W + 120);
        const y = 1500 - Math.sin(t * Math.PI) * 900;
        return <circle cx={x} cy={y} r={26} fill={look.accent2} style={{ filter: `drop-shadow(0 0 24px ${look.accent2})` }} />;
      })()}
    </svg>
  </AbsoluteFill>
);

const Nature: React.FC<{ look: Look; frame: number }> = ({ look, frame }) => {
  const wave = (yBase: number, amp: number, len: number, speed: number) => {
    let d = `M0,${H}`;
    for (let x = 0; x <= W; x += 20) d += ` L${x},${yBase + Math.sin(x / len + frame * speed) * amp}`;
    return `${d} L${W},${H} Z`;
  };
  return (
    <AbsoluteFill>
      <svg width={W} height={H} style={{ position: 'absolute' }}>
        <circle cx={W * 0.72} cy={420} r={170 + 10 * Math.sin(frame / 20)} fill={look.accent2} opacity={0.35} style={{ filter: 'blur(30px)' }} />
        <circle cx={W * 0.72} cy={420} r={110} fill={look.accent2} opacity={0.5} />
        {Array.from({ length: 10 }, (_, i) => (
          <line key={i} x1={W * 0.72} y1={420} x2={W * 0.72 + Math.cos(i * 0.628 + frame / 120) * 330}
            y2={420 + Math.sin(i * 0.628 + frame / 120) * 330} stroke={look.accent2} strokeWidth={6} strokeLinecap="round" opacity={0.18} />
        ))}
        <path d={wave(1480, 40, 140, 0.05)} fill={look.accent} opacity={0.16} />
        <path d={wave(1580, 50, 180, -0.04)} fill={look.accent} opacity={0.22} />
        <path d={wave(1700, 35, 110, 0.07)} fill={look.bg[0]} opacity={0.8} />
        {Array.from({ length: 22 }, (_, i) => {
          const fall = 1 + r(`lf${i}`) * 2;
          const y = (((r(`ly${i}`) * H + frame * fall) % H) + H) % H;
          const x = r(`lx${i}`) * W + Math.sin(frame / 30 + i) * 60;
          const rot = frame * (1 + r(`lr${i}`) * 3) + i * 40;
          return <ellipse key={i} cx={0} cy={0} rx={22} ry={9} fill={i % 3 ? look.accent : look.accent2} opacity={0.5}
            transform={`translate(${x},${y}) rotate(${rot})`} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

const Space: React.FC<{ look: Look; frame: number }> = ({ look, frame }) => {
  const shoot = loop(frame, 110);
  return (
    <AbsoluteFill>
      <svg width={W} height={H} style={{ position: 'absolute' }}>
        {Array.from({ length: 170 }, (_, i) => {
          const x = (r(`stx${i}`) * W + frame * 0.3 * (i % 3)) % W;
          const tw = 0.3 + 0.7 * Math.abs(Math.sin(frame / (12 + (i % 7) * 4) + i));
          return <circle key={i} cx={x} cy={r(`sty${i}`) * H} r={0.8 + r(`str${i}`) * 2.6} fill="#fff" opacity={tw} />;
        })}
        <g transform={`translate(${W / 2}, 900)`}>
          <circle r={90} fill={look.accent2} opacity={0.25} style={{ filter: 'blur(28px)' }} />
          <circle r={60} fill={look.accent} opacity={0.8} />
          {[200, 320, 450].map((rad, k) => {
            const a = frame * (0.03 - k * 0.008) + k * 2;
            return (
              <g key={k}>
                <ellipse rx={rad} ry={rad * 0.38} fill="none" stroke={look.accent} strokeOpacity={0.3} strokeWidth={4} />
                <circle cx={Math.cos(a) * rad} cy={Math.sin(a) * rad * 0.38} r={18 + k * 6} fill={k % 2 ? look.accent2 : '#fff'} />
              </g>
            );
          })}
        </g>
        {shoot < 0.25 && (() => {
          const t = shoot / 0.25;
          const x = 900 - t * 900;
          const y = 200 + t * 500;
          return <line x1={x} y1={y} x2={x + 220} y2={y - 120} stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={1 - t} />;
        })()}
      </svg>
    </AbsoluteFill>
  );
};

const Entertainment: React.FC<{ look: Look; frame: number }> = ({ look, frame }) => (
  <AbsoluteFill>
    <svg width={W} height={H} style={{ position: 'absolute' }}>
      <defs>
        <linearGradient id="spot" x1="0" x2="0" y1="1" y2="0">
          <stop offset="0" stopColor={look.accent2} stopOpacity={0.55} />
          <stop offset="1" stopColor={look.accent2} stopOpacity={0} />
        </linearGradient>
      </defs>
      {[0.2, 0.5, 0.8].map((fx, k) => (
        <g key={k} transform={`translate(${W * fx}, ${H + 40}) rotate(${Math.sin(frame / 30 + k * 2.1) * 24})`}>
          <polygon points="0,0 -220,-2000 220,-2000" fill="url(#spot)" opacity={0.55} />
        </g>
      ))}
      {Array.from({ length: 18 }, (_, i) => (
        <circle key={`b${i}`} cx={r(`bx${i}`) * W + Math.sin(frame / 50 + i) * 40} cy={r(`by${i}`) * H}
          r={30 + r(`br${i}`) * 70} fill={i % 2 ? look.accent : look.accent2} opacity={0.12 + 0.08 * Math.sin(frame / 20 + i)} />
      ))}
      {Array.from({ length: 70 }, (_, i) => {
        const y = ((r(`cy${i}`) * H + frame * (3 + r(`cs${i}`) * 5)) % (H + 100)) - 50;
        const x = r(`cx${i}`) * W + Math.sin(frame / 15 + i) * 25;
        const colors = [look.accent, look.accent2, '#ffffff', '#60a5fa'];
        return <rect key={i} x={-9} y={-5} width={18} height={10} fill={colors[i % 4]} opacity={0.8}
          transform={`translate(${x},${y}) rotate(${frame * 8 + i * 30}) scale(1, ${Math.cos(frame / 6 + i)})`} />;
      })}
    </svg>
  </AbsoluteFill>
);

const General: React.FC<{ look: Look; frame: number }> = ({ look, frame }) => (
  <AbsoluteFill>
    <svg width={W} height={H} style={{ position: 'absolute' }}>
      {Array.from({ length: 13 * 22 }, (_, i) => {
        const cx = (i % 13) * 90 + 0;
        const cy = Math.floor(i / 13) * 90;
        const pulse = 0.1 + 0.25 * Math.max(0, Math.sin(frame / 12 - (cx + cy) / 220));
        return <circle key={i} cx={cx} cy={cy} r={4} fill={look.accent} opacity={pulse} />;
      })}
      <g transform={`translate(${W / 2}, 760)`}>
        {[180, 260, 340, 420].map((rad, k) => (
          <circle key={k} r={rad} fill="none" stroke={k % 2 ? look.accent2 : look.accent} strokeWidth={k === 3 ? 10 : 4}
            strokeDasharray={k === 3 ? '200 900' : `${12 + k * 10} ${18 + k * 8}`} opacity={0.7}
            transform={`rotate(${frame * (k % 2 ? -0.7 : 0.9) * (1 + k * 0.3)})`} />
        ))}
      </g>
      {Array.from({ length: 12 }, (_, i) => {
        const x = r(`gx${i}`) * W;
        const y = ((r(`gy${i}`) * H - frame * (0.8 + r(`gs${i}`))) % H + H) % H;
        const s = 40 + r(`gz${i}`) * 60;
        const rot = frame * (r(`gr${i}`) - 0.5) * 4;
        const shape = i % 3;
        const color = i % 2 ? look.accent : look.accent2;
        return (
          <g key={i} transform={`translate(${x},${y}) rotate(${rot})`} opacity={0.75}>
            {shape === 0 && <polygon points={`0,${-s} ${s * 0.87},${s / 2} ${-s * 0.87},${s / 2}`} fill="none" stroke={color} strokeWidth={5} />}
            {shape === 1 && <rect x={-s / 2} y={-s / 2} width={s} height={s} fill="none" stroke={color} strokeWidth={5} />}
            {shape === 2 && <circle r={s / 2} fill="none" stroke={color} strokeWidth={5} />}
          </g>
        );
      })}
    </svg>
  </AbsoluteFill>
);

const LAYERS: Record<Theme, React.FC<{ look: Look; frame: number }>> = {
  tech: Tech, finance: Finance, sports: Sports, nature: Nature, space: Space, entertainment: Entertainment, general: General,
};

/** The full animated background: gradient base, theme graphics and particles. */
export const MotionBackground: React.FC<{ theme: Theme; frame: number }> = ({ theme, frame }) => {
  const look = LOOKS[theme];
  const Layer = LAYERS[theme];
  return (
    <AbsoluteFill>
      <Base look={look} frame={frame} />
      <Layer look={look} frame={frame} />
      <Particles look={look} frame={frame} seed={theme} />
    </AbsoluteFill>
  );
};

/** A lighter version laid over stock footage so clips still feel on-brand. */
export const MotionOverlay: React.FC<{ theme: Theme; frame: number }> = ({ theme, frame }) => {
  const look = LOOKS[theme];
  const Layer = LAYERS[theme];
  return (
    <AbsoluteFill style={{ mixBlendMode: 'screen', opacity: 0.45 }}>
      <Layer look={look} frame={frame} />
      <Particles look={look} frame={frame} seed={`${theme}o`} count={24} />
    </AbsoluteFill>
  );
};

/** A quick diagonal accent wipe at the start of each new segment. */
export const Wipe: React.FC<{ theme: Theme; frame: number }> = ({ theme, frame }) => {
  if (frame > 14) return null;
  const look = LOOKS[theme];
  const x = interpolate(frame, [0, 14], [-1.6 * W, 1.6 * W], { easing: Easing.inOut(Easing.cubic) });
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', top: -400, bottom: -400, width: 260, left: W / 2 - 130, background: look.accent,
        transform: `translateX(${x}px) skewX(-18deg)`, opacity: 0.9, boxShadow: `0 0 80px ${look.accent}` }} />
      <div style={{ position: 'absolute', top: -400, bottom: -400, width: 90, left: W / 2 + 180, background: look.accent2,
        transform: `translateX(${x * 1.15}px) skewX(-18deg)`, opacity: 0.9 }} />
    </AbsoluteFill>
  );
};

const fmt = (n: number, decimals: number) =>
  n.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** Animated number callout for beats that mention a figure. */
export const StatCallout: React.FC<{ stat: Stat; theme: Theme; frame: number; frames: number }> = ({ stat, theme, frame, frames }) => {
  const { fps } = useVideoConfig();
  const look = LOOKS[theme];
  const pop = spring({ frame: frame - 4, fps, config: { damping: 12, stiffness: 160 } });
  const out = interpolate(frame, [frames - 8, frames], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const t = interpolate(frame, [4, 34], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  const shown = stat.count ? fmt(stat.value * t, stat.decimals) : String(stat.value);
  return (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: 250, opacity: out }}>
      <div style={{
        transform: `scale(${pop}) rotate(${(1 - pop) * -8}deg)`, padding: '22px 48px 26px', borderRadius: 28,
        background: 'rgba(5, 8, 20, 0.72)', border: `5px solid ${look.accent}`, boxShadow: `0 0 50px ${look.accent}88`,
        textAlign: 'center', maxWidth: 900,
      }}>
        <div style={{ fontFamily: 'Montserrat, Arial Black, Arial, sans-serif', fontWeight: 900, fontSize: 120, lineHeight: 1,
          color: look.accent, textShadow: `0 0 30px ${look.accent}aa` }}>
          {stat.prefix}{shown}{stat.suffix === '%' ? '%' : stat.suffix && <span style={{ fontSize: 64 }}>{stat.suffix}</span>}
        </div>
        {stat.label && (
          <div style={{ marginTop: 10, fontFamily: 'Arial Black, Arial, sans-serif', fontSize: 40, fontWeight: 900, color: 'white',
            textTransform: 'uppercase', letterSpacing: 2 }}>{stat.label}</div>
        )}
        <div style={{ margin: '14px auto 0', height: 8, borderRadius: 4, width: `${t * 100}%`, background: look.accent2 }} />
      </div>
    </AbsoluteFill>
  );
};
