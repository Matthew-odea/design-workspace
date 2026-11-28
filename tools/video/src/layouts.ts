import {Rect} from './camera';

/** Where things sit in each cut. 16:9 is the main one; 1:1 stacks the same pieces for feeds. */
export type Format = '16x9' | '1x1';
export type Layout = {
  width: number;
  height: number;
  /** The window the footage plays in, on screen. */
  stage: Rect;
  /** Caption: top of the first line, largest size, widest line. */
  caption: {top: number; size: number; measure: number};
  square: boolean;
};

export const LAYOUTS: Record<Format, Layout> = {
  '16x9': {width: 1920, height: 1080, stage: {x: 150, y: 196, w: 1620, h: 834}, caption: {top: 58, size: 78, measure: 1640}, square: false},
  '1x1': {width: 1080, height: 1080, stage: {x: 50, y: 232, w: 980, h: 798}, caption: {top: 44, size: 64, measure: 980}, square: true},
};

/** The smallest a caption may be set, as a share of the frame's height (gtm-tooling's legibility floor). */
export const CAPTION_FLOOR = 0.055;
/** The smallest footage text the viewer is asked to read, on screen, at 1080 high. */
export const READ_FLOOR = 18;
