import { Composition } from 'remotion';
import { Short } from './Short';
import type { ShortProps } from './types';

const demo: ShortProps = { title: 'Demo', segments: [], totalFrames: 90 };

export const Root = () => (
  <Composition
    id="Short"
    component={Short as any}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={90}
    defaultProps={demo}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.max(30, (props as ShortProps).totalFrames) })}
  />
);
