import React from 'react';
import {Composition, Still} from 'remotion';
import './fonts';
import {Film} from './Film';
import {HowTo, Thumb} from './HowToFilm';
import {HOWTO_TOTAL} from './howto';
import {LAYOUTS} from './layouts';
import {FPS, TOTAL} from './timeline';

/** Two cuts of the demo from one scene tree: 16:9 for the site, the stores and Product Hunt; 1:1 for feeds. Then the how-to and its thumbnail. */
export const Root: React.FC = () => (
  <>
    {(['16x9', '1x1'] as const).map((format) => (
      <Composition key={format} id={`Demo-${format}`} component={Film} width={LAYOUTS[format].width} height={LAYOUTS[format].height} fps={FPS} durationInFrames={TOTAL} defaultProps={{format, audio: true}} />
    ))}
    <Composition id="HowTo-16x9" component={HowTo} width={1920} height={1080} fps={FPS} durationInFrames={HOWTO_TOTAL} defaultProps={{audio: true}} />
    <Still id="HowTo-thumb" component={Thumb} width={1280} height={720} />
  </>
);
