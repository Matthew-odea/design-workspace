import {Easing} from 'remotion';

/** lofting.dev's own look (site/style.css), so the film matches the site. */
export const C = {
  ink: '#14161a',
  soft: '#555b66',
  paper: '#ffffff',
  panel: '#f3f5f8',
  faint: '#e6e8ec',
  yellow: '#ffc93c',
  blue: '#8fb0ff',
  pink: '#ffb3c7',
  green: '#b4e3a0',
  /** Figma's selection purple, for the layer highlight. */
  figma: '#9747ff',
} as const;

/** Curves, durations (f30) and staggers, after gtm-tooling's motion tokens. */
export const EASE = {
  emphasised: Easing.bezier(0.16, 1, 0.3, 1),
  standard: Easing.bezier(0.4, 0.0, 0.2, 1),
  exit: Easing.bezier(0.4, 0.0, 1.0, 1),
  inOut: Easing.bezier(0.45, 0, 0.55, 1),
} as const;
export const DUR = {emphasised: 14, standard: 10, exit: 6} as const;
export const STAGGER = 3;
export const FOLLOW = 5;
