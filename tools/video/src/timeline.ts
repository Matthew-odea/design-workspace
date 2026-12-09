import {C, DUR} from './tokens';

/**
 * The beat sheet, in 30fps frames, on the music's grid: 120 bpm, so a beat is 15 frames and a bar 60. Every cut, every
 * selling point and every click lands on a beat (the tests check it), and scripts/audio.ts plays to the same grid.
 */
export const FPS = 30;
export const BPM = 120;
export const BEAT = (FPS * 60) / BPM; // 15 frames
export const BAR = BEAT * 4;

export type BeatId = 'intro' | 'copy' | 'paste' | 'layers' | 'edit' | 'site' | 'choose' | 'pasted' | 'cli' | 'end';
const SHEET: readonly {id: BeatId; dur: number}[] = [
  {id: 'intro', dur: 120},
  {id: 'copy', dur: 90},
  {id: 'paste', dur: 60},
  {id: 'layers', dur: 90},
  {id: 'edit', dur: 90},
  {id: 'site', dur: 60},
  {id: 'choose', dur: 90},
  {id: 'pasted', dur: 90},
  {id: 'cli', dur: 90},
  {id: 'end', dur: 75},
];
export const BEATS = SHEET;
export const B = Object.fromEntries(SHEET.map((b, i) => [b.id, SHEET.slice(0, i).reduce((s, x) => s + x.dur, 0)])) as Record<BeatId, number>;
export const E = Object.fromEntries(SHEET.map((b) => [b.id, B[b.id] + b.dur])) as Record<BeatId, number>;
export const TOTAL = SHEET.reduce((s, b) => s + b.dur, 0);

/** Where a caption clears: 7 frames before the cut, so the next one never overlaps it. */
const exitAt = (id: BeatId) => E[id] - DUR.exit - 1;

/**
 * The selling points, first thing in the film: big words, one a beat, then again on the end card. Each is true of
 * what ships: both stores are free with no account and no limit, and the `lofting` package has the command line and
 * the MCP server (tools/capture/cli).
 */
export const POINTS = ['Free.', 'No limit.', 'Whole sites.', 'Chrome and Firefox.', 'Command line and MCP.'] as const;
export const INTRO = {
  head: 0,
  points: POINTS.map((_, i) => B.intro + BEAT * (i + 1)),
  out: E.intro - BEAT,
  line: 'Web pages into Figma, as layers.',
};

/**
 * Captions: one a shot, landing on the cut. `wide` is one line for 16:9; `square` breaks it for 1:1. `mark` is the one
 * phrase the yellow marker sweeps over, once in the film.
 */
export type Caption = {id: string; wide: string; square: string[]; in: number; out: number; mark?: string};
const cap = (id: BeatId, wide: string, square: string[], mark?: string): Caption => ({id, wide, square, in: B[id], out: exitAt(id), mark});
export const CAPTIONS: readonly Caption[] = [
  cap('copy', 'Click Lofting: the whole page is copied.', ['Click Lofting: the whole', 'page is copied.']),
  cap('paste', 'Paste into Figma.', ['Paste into Figma.']),
  cap('layers', 'Real layers, named after their components.', ['Real layers, named', 'after their components.']),
  cap('edit', 'Every word is editable text.', ['Every word is', 'editable text.']),
  cap('site', 'Or copy the whole site.', ['Or copy the whole site.'], 'whole site'),
  cap('choose', 'Pick the pages you want.', ['Pick the pages you want.']),
  cap('pasted', 'Each page lands as its own frame.', ['Each page lands', 'as its own frame.']),
  cap('cli', 'Also a command line and MCP server.', ['Also a command line', 'and MCP server.']),
];

/** The end card's words, after the site's own (site/index.html), with the selling points again. */
export const END = {name: 'Lofting', url: 'lofting.dev', npx: 'npx lofting'} as const;

/** Named moments, for the picture and the sound alike. */
export const T = {
  // The MUI page: the pointer reaches the toolbar button and clicks; the badge works, then ticks; cut close, ringed.
  click: B.copy + 30,
  copied: B.copy + 45,
  doneRing: B.copy + 60,
  // Figma: Cmd+V pressed, the frame lands.
  keys: B.paste + 15,
  land: B.paste + 22,
  // The layers panel: one row ringed a beat after another.
  rings: [B.layers + 15, B.layers + 30, B.layers + 45, B.layers + 60] as const,
  // The text: selected on the beat, typed over, settled.
  select: B.edit + 15,
  type: B.edit + 27,
  typed: B.edit + 60,
  // Tailwind: the pop-up offers the whole site on the beat, the pointer takes it on the next but one.
  popup: B.site + 15,
  siteClick: B.site + 45,
  // The chooser: cards rise in, the pointer copies the pages.
  cards: B.choose + 3,
  copyClick: B.choose + 60,
  // The pasted site: the page list ringed, then the cut to the tops of the pages, each ringed in turn.
  listRing: B.pasted + 15,
  near: B.pasted + 45,
  // The terminal: the command typed, Enter, the real output line by line, then the MCP command typed.
  enter: B.cli + 30,
  out: [B.cli + 31, B.cli + 45, B.cli + 52, B.cli + 60] as const,
  mcp: B.cli + 63,
  // The end card: everything has arrived by `stillness`, then it holds.
  endIn: B.end,
  stillness: B.end + 33,
} as const;

/** Every click, for the pointer and the sound. */
export const CLICKS = [T.click, T.siteClick, T.copyClick] as const;

/** The frame used for the posters: the layers panel ringed, which says the most in one picture. */
export const POSTER = T.rings[3] + 14;

/**
 * The background behind the window: the site's own colours (site/style.css), one a beat of the story, changing on the
 * cut (so on the music's beat) and easing over `BG_FADE` frames, never flashing.
 */
export const BG: Record<BeatId, string> = {intro: C.yellow, copy: C.blue, paste: C.green, layers: C.pink, edit: C.yellow, site: C.blue, choose: C.green, pasted: C.pink, cli: C.yellow, end: C.blue};
export const BG_FADE = 12;
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
/** The colour at frame f, for a list of cuts in order: each one's colour eases in from the last over `BG_FADE` frames. */
export const fade = (cuts: readonly {at: number; bg: string}[], f: number): string => {
  let k = 0;
  while (k + 1 < cuts.length && f >= cuts[k + 1].at) k++;
  if (k === 0) return cuts[0].bg;
  const t = Math.min(1, (f - cuts[k].at) / BG_FADE);
  return mix(cuts[k - 1].bg, cuts[k].bg, t * t * (3 - 2 * t));
};
const CUTS = BEATS.map((b) => ({at: B[b.id], bg: BG[b.id]}));
export const bgAt = (f: number): string => fade(CUTS, f);
