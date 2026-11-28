import {DUR} from './tokens';

/**
 * The beat sheet, in 30fps frames. Each beat has one caption and one piece of real footage (src/footage.ts). Captions
 * enter 3 frames into their beat and clear 7 frames before its end, so two never overlap (after gtm-tooling's films).
 */
export const FPS = 30;

export type BeatId = 'copy' | 'paste' | 'layers' | 'edit' | 'site' | 'choose' | 'pasted' | 'end';
const SHEET: readonly {id: BeatId; dur: number}[] = [
  {id: 'copy', dur: 150},
  {id: 'paste', dur: 105},
  {id: 'layers', dur: 120},
  {id: 'edit', dur: 105},
  {id: 'site', dur: 105},
  {id: 'choose', dur: 105},
  {id: 'pasted', dur: 120},
  {id: 'end', dur: 120},
];
export const BEATS = SHEET;
export const B = Object.fromEntries(SHEET.map((b, i) => [b.id, SHEET.slice(0, i).reduce((s, x) => s + x.dur, 0)])) as Record<BeatId, number>;
export const E = Object.fromEntries(SHEET.map((b) => [b.id, B[b.id] + b.dur])) as Record<BeatId, number>;
export const TOTAL = SHEET.reduce((s, b) => s + b.dur, 0);

/** Where a caption clears: 7 frames before the boundary, so the next one never overlaps it. */
const exitAt = (id: BeatId) => E[id] - DUR.exit - 1;

/**
 * On-screen words. `wide` is one line for 16:9; `square` breaks it for 1:1. `mark` is the one phrase the yellow marker
 * sweeps over, once in the film.
 */
export type Caption = {id: string; wide: string; square: string[]; in: number; out: number; mark?: string};
export const CAPTIONS: readonly Caption[] = [
  {id: 'click', wide: 'Click Lofting on any web page.', square: ['Click Lofting', 'on any web page.'], in: B.copy + 3, out: B.copy + 72},
  {id: 'copied', wide: 'The whole page is copied.', square: ['The whole page', 'is copied.'], in: B.copy + 80, out: exitAt('copy')},
  {id: 'paste', wide: 'Paste into Figma.', square: ['Paste into Figma.'], in: B.paste + 3, out: exitAt('paste')},
  {id: 'layers', wide: 'Real layers, named after their components.', square: ['Real layers, named', 'after their components.'], in: B.layers + 3, out: exitAt('layers')},
  {id: 'edit', wide: 'Every word is editable text.', square: ['Every word is', 'editable text.'], in: B.edit + 3, out: exitAt('edit')},
  {id: 'site', wide: 'Or copy the whole site.', square: ['Or copy the whole site.'], in: B.site + 3, out: exitAt('site'), mark: 'whole site'},
  {id: 'choose', wide: 'Pick the pages you want.', square: ['Pick the pages you want.'], in: B.choose + 3, out: exitAt('choose')},
  {id: 'pasted', wide: 'Each page lands as its own frame.', square: ['Each page lands', 'as its own frame.'], in: B.pasted + 3, out: exitAt('pasted')},
];

/** The end card's words, after the site's own (site/index.html). */
export const END = {name: 'Lofting', line: 'Free for Chrome and Firefox', url: 'lofting.dev'} as const;

/** Named moments, for the picture and the sound alike. */
export const T = {
  // The MUI page: the cursor reaches the toolbar button, clicks, the badge works, then "Copied" lands on the page.
  click: B.copy + 46,
  copied: B.copy + 74,
  // Figma: Cmd+V pressed, the frame lands.
  keys: B.paste + 18,
  land: B.paste + 26,
  // The layers panel: one row ringed after another.
  rings: [B.layers + 40, B.layers + 56, B.layers + 72] as const,
  // The text: typed in over the old word, then the whole screen settles on the edited shot.
  type: B.edit + 40,
  typed: B.edit + 62,
  // Tailwind: the pop-up offers the whole site, the cursor takes it.
  popup: B.site + 10,
  siteClick: B.site + 78,
  // The chooser: cards rise in, the cursor copies the pages.
  cards: B.choose + 6,
  copyClick: B.choose + 86,
  // The pasted site: the layers list, then up close.
  near: B.pasted + 50,
  // The end card enters as the last caption clears, so the frame is never empty.
  endIn: B.end - 2,
  stillness: TOTAL - 60,
} as const;

/** Every click, for the cursor and the sound. */
export const CLICKS = [T.click, T.siteClick, T.copyClick] as const;

/** The frame used for the posters: the layers panel ringed, which says the most in one picture. */
export const POSTER = T.rings[2] + 12;
