import {
  AbsoluteFill, Audio, OffthreadVideo, Sequence, interpolate, spring,
  staticFile, useCurrentFrame, useVideoConfig, Loop,
} from 'remotion';
import { LOOKS, MotionBackground, MotionOverlay, StatCallout, Wipe } from './motion';
import { SCENES, type SceneName } from './skillStyles';
import type { BackgroundStyle, SegmentProps, ShortProps, Theme, Word } from './types';

const ACCENT = '#FFD43B';
// Stock footage for one segment, faded in, with on-brand graphics laid over it.
const ClipBackground: React.FC<{ clip: string; frames: number; theme: Theme; globalFrame: number }> = ({ clip, frames, theme, globalFrame }) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, frames], [1.05, 1.18]);
  const fade = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ opacity: fade }}>
      <AbsoluteFill style={{ transform: `scale(${scale})` }}>
        <Loop durationInFrames={Math.max(frames, 1)}>
          <OffthreadVideo src={staticFile(clip)} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        </Loop>
      </AbsoluteFill>
      <MotionOverlay theme={theme} frame={globalFrame} />
    </AbsoluteFill>
  );
};

// Which animation-skill scene each beat gets, in turn. null = the theme's own motion graphics
// (or, in mix mode, the stock clip with graphics over it).
const SCENE_ROTATION: Record<Theme, (SceneName | null)[]> = {
  space: ['kurzgesagt', null, 'dan-koe', 'kurzgesagt'],
  finance: ['graph', null, 'steps'],
  tech: ['steps', null, 'graph'],
  sports: ['steps', null, 'graph'],
  nature: ['dan-koe', null],
  entertainment: [null, 'dan-koe', null, 'steps'],
  general: ['dan-koe', null, 'steps', 'graph'],
};

export const sceneFor = (seg: SegmentProps, beatIndex: number, theme: Theme, style: BackgroundStyle): SceneName | null => {
  if (seg.kind !== 'beat' || style === 'stock') return null;
  const rot = SCENE_ROTATION[theme];
  return rot[beatIndex % rot.length];
};

const showClip = (seg: SegmentProps, style: BackgroundStyle, scene: SceneName | null) =>
  Boolean(seg.clip) && !scene && (style === 'stock' || (style === 'mix' && seg.kind === 'beat'));

const SceneBackground: React.FC<{ scene: SceneName; theme: Theme; seed: number }> = ({ scene, theme, seed }) => {
  const frame = useCurrentFrame();
  const Scene = SCENES[scene];
  const fade = interpolate(frame, [0, 6], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ opacity: fade }}>
      <Scene frame={frame} look={LOOKS[theme]} seed={seed} />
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

const Segment: React.FC<{ seg: SegmentProps; index: number; title: string; theme: Theme; style: BackgroundStyle; scene: SceneName | null }> = ({ seg, index, title, theme, style, scene }) => {
  const frame = useCurrentFrame();
  const globalFrame = seg.startFrame + frame;
  return (
    <AbsoluteFill>
      {scene && <SceneBackground scene={scene} theme={theme} seed={index} />}
      {showClip(seg, style, scene) && <ClipBackground clip={seg.clip!} frames={seg.durationFrames} theme={theme} globalFrame={globalFrame} />}
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.45) 100%)' }} />
      {seg.kind === 'hook' && <TitleCard title={title} />}
      {seg.kind === 'beat' && seg.stat && <StatCallout stat={seg.stat} theme={theme} frame={frame} frames={seg.durationFrames} />}
      <Captions words={seg.words} emphasis={seg.emphasis} />
      {index > 0 && <Wipe theme={theme} frame={frame} />}
      <Audio src={staticFile(seg.audio)} />
    </AbsoluteFill>
  );
};

// The motion graphics run for the whole video so they flow across cuts.
const GlobalBackground: React.FC<{ theme: Theme }> = ({ theme }) => {
  const frame = useCurrentFrame();
  return <MotionBackground theme={theme} frame={frame} />;
};

const Progress: React.FC<{ total: number }> = ({ total }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end' }}>
      <div style={{ height: 12, width: `${(frame / total) * 100}%`, background: ACCENT }} />
    </AbsoluteFill>
  );
};

export const Short: React.FC<ShortProps> = ({ title, segments, totalFrames, theme = 'general', backgroundStyle = 'mix' }) => (
  <AbsoluteFill style={{ background: 'black' }}>
    <GlobalBackground theme={theme} />
    {segments.map((seg, i) => (
      <Sequence key={i} from={seg.startFrame} durationInFrames={seg.durationFrames}>
        <Segment seg={seg} index={i} title={title} theme={theme} style={backgroundStyle}
          scene={sceneFor(seg, segments.slice(0, i).filter((s) => s.kind === 'beat').length, theme, backgroundStyle)} />
      </Sequence>
    ))}
    <Progress total={totalFrames} />
  </AbsoluteFill>
);
