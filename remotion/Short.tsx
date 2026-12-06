import {
  AbsoluteFill, Audio, OffthreadVideo, Sequence, interpolate, spring,
  staticFile, useCurrentFrame, useVideoConfig, Loop,
} from 'remotion';
import type { SegmentProps, ShortProps, Word } from './types';

const ACCENT = '#FFD43B';
const palette = ['#1e3a8a', '#7c2d12', '#14532d', '#581c87', '#0f766e', '#9d174d'];

const Background: React.FC<{ clip: string | null; index: number; frames: number }> = ({ clip, index, frames }) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, frames], [1.05, 1.18]);
  if (!clip) {
    const a = palette[index % palette.length];
    const b = palette[(index + 2) % palette.length];
    const angle = interpolate(frame, [0, frames], [120, 200]);
    return <AbsoluteFill style={{ background: `linear-gradient(${angle}deg, ${a}, ${b})` }} />;
  }
  return (
    <AbsoluteFill style={{ transform: `scale(${scale})` }}>
      <Loop durationInFrames={Math.max(frames, 1)}>
        <OffthreadVideo src={staticFile(clip)} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </Loop>
    </AbsoluteFill>
  );
};

// Group words into chunks of up to 3 for punchy captions.
const chunk = (words: Word[]) => {
  const out: Word[][] = [];
  for (let i = 0; i < words.length; i += 3) out.push(words.slice(i, i + 3));
  return out;
};
const clean = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

const Captions: React.FC<{ words: Word[]; emphasis?: string }> = ({ words, emphasis }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const groups = chunk(words);
  const group = groups.find((g) => t >= g[0].start && t < g[g.length - 1].end) ?? (t >= (words.at(-1)?.end ?? 0) ? groups.at(-1) : groups[0]);
  if (!group) return null;
  const groupStart = Math.round(group[0].start * fps);
  const pop = spring({ frame: frame - groupStart, fps, config: { damping: 12, stiffness: 180 } });
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', padding: '0 70px', top: 380 }}>
      <div style={{ transform: `scale(${0.8 + 0.2 * pop})`, textAlign: 'center', lineHeight: 1.15 }}>
        {group.map((w, i) => {
          const active = t >= w.start && t < w.end;
          const emph = emphasis && clean(w.word) === clean(emphasis);
          return (
            <span key={i} style={{
              fontFamily: 'Montserrat, Arial Black, Arial, sans-serif', fontWeight: 900, fontSize: 96,
              color: active || emph ? ACCENT : 'white', textTransform: 'uppercase',
              WebkitTextStroke: '4px black', paintOrder: 'stroke fill',
              textShadow: '0 8px 24px rgba(0,0,0,0.6)', margin: '0 12px', display: 'inline-block',
            }}>{w.word}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const TitleCard: React.FC<{ title: string }> = ({ title }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const y = spring({ frame, fps, config: { damping: 14 } });
  return (
    <AbsoluteFill style={{ alignItems: 'center', paddingTop: 260 }}>
      <div style={{
        transform: `translateY(${(1 - y) * -200}px)`, background: ACCENT, color: '#111', padding: '24px 40px',
        borderRadius: 24, fontFamily: 'Arial Black, Arial, sans-serif', fontSize: 64, fontWeight: 900,
        maxWidth: 900, textAlign: 'center', boxShadow: '0 12px 40px rgba(0,0,0,0.4)',
      }}>{title}</div>
    </AbsoluteFill>
  );
};

const Segment: React.FC<{ seg: SegmentProps; index: number; title: string }> = ({ seg, index, title }) => (
  <AbsoluteFill>
    <Background clip={seg.clip} index={index} frames={seg.durationFrames} />
    <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.1) 40%, rgba(0,0,0,0.6) 100%)' }} />
    {seg.kind === 'hook' && <TitleCard title={title} />}
    <Captions words={seg.words} emphasis={seg.emphasis} />
    <Audio src={staticFile(seg.audio)} />
  </AbsoluteFill>
);

const Progress: React.FC<{ total: number }> = ({ total }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end' }}>
      <div style={{ height: 12, width: `${(frame / total) * 100}%`, background: ACCENT }} />
    </AbsoluteFill>
  );
};

export const Short: React.FC<ShortProps> = ({ title, segments, totalFrames }) => (
  <AbsoluteFill style={{ background: 'black' }}>
    {segments.map((seg, i) => (
      <Sequence key={i} from={seg.startFrame} durationInFrames={seg.durationFrames}>
        <Segment seg={seg} index={i} title={title} />
      </Sequence>
    ))}
    <Progress total={totalFrames} />
  </AbsoluteFill>
);
