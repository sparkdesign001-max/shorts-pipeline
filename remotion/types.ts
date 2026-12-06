export type Word = { word: string; start: number; end: number };
export type SegmentProps = {
  kind: 'hook' | 'beat' | 'cta';
  audio: string;
  clip: string | null;
  startFrame: number;
  durationFrames: number;
  words: Word[];
  emphasis?: string;
};
export type ShortProps = { title: string; segments: SegmentProps[]; totalFrames: number };
