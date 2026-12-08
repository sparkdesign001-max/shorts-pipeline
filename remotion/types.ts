export type Word = { word: string; start: number; end: number };
export type Theme = 'tech' | 'finance' | 'sports' | 'nature' | 'space' | 'entertainment' | 'general';
// graphics: animated motion graphics only. stock: stock footage only (graphics if no clip).
// mix: graphics for the hook and closing line, stock footage with a graphic overlay in between.
export type BackgroundStyle = 'graphics' | 'mix' | 'stock';
export type Stat = { prefix: string; value: number; decimals: number; suffix: string; label: string; count: boolean };
export type SegmentProps = {
  kind: 'hook' | 'beat' | 'cta';
  audio: string;
  clip: string | null;
  startFrame: number;
  durationFrames: number;
  words: Word[];
  emphasis?: string;
  stat?: Stat | null;
};
export type ShortProps = {
  title: string;
  segments: SegmentProps[];
  totalFrames: number;
  theme?: Theme;
  backgroundStyle?: BackgroundStyle;
};
