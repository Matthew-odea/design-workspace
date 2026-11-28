import React from 'react';
import {Composition} from 'remotion';
import './fonts';
import {Film} from './Film';
import {LAYOUTS} from './layouts';
import {FPS, TOTAL} from './timeline';

/** Two cuts from one scene tree: 16:9 for the site, the stores and Product Hunt; 1:1 for feeds. */
export const Root: React.FC = () => (
  <>
    {(['16x9', '1x1'] as const).map((format) => (
      <Composition key={format} id={`Demo-${format}`} component={Film} width={LAYOUTS[format].width} height={LAYOUTS[format].height} fps={FPS} durationInFrames={TOTAL} defaultProps={{format, audio: true}} />
    ))}
  </>
);
