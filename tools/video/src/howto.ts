import {CHOOSE} from './footage';
import {Layout} from './layouts';
import {B, E, fade, T} from './timeline';
import {C} from './tokens';

/**
 * The how-to's timeline: "How to copy a website into Figma", a slower, numbered walk through the demo's footage. Each
 * step plays stretches of the demo film (src/timeline.ts frames) and holds on others, so the camera stays still and the
 * viewer has time to read the caption twice. Every step starts on the 120 bpm grid (15 frames), for the sound.
 */

/** A stretch of the demo: play its frames `at` to `at + len`, or hold on frame `at` for `len` frames. */
export type Clip = {at: number; len: number; hold?: true};
const play = (from: number, to: number): Clip => ({at: from, len: to - from});
const hold = (at: number, len: number): Clip => ({at, len, hold: true});

/** The chooser's cut from its cards to its button (src/footage.ts, CHOOSE.shots). */
const CUT = CHOOSE.shots[1].f;

type Def = {id: string; lines?: string[]; dur?: number; clips?: Clip[]};
const DEFS: Def[] = [
  {id: 'title', dur: 90},
  {id: 'store', lines: ['Add Lofting to Chrome or Firefox', 'from its store page.'], dur: 165},
  // The MUI page before the pointer comes in.
  {id: 'open', lines: ['Open the page you want to copy.', 'Pages behind a login work too.'], clips: [hold(B.copy + 1, 195)]},
  // The pointer clicks, the badge works and ticks, the cut close on the ticked button, ringed.
  {id: 'click', lines: ['Click the Lofting button', 'and wait for the tick.'], clips: [hold(B.copy + 1, 20), play(B.copy + 2, E.copy), hold(E.copy - 1, 57)]},
  // The empty canvas, the key pressed, the frame lands.
  {id: 'paste', lines: ['In Figma, press ⌘V.', "On Windows it's Ctrl+V."], clips: [hold(B.paste + 2, 24), play(B.paste + 2, E.paste), hold(E.paste - 1, 83)]},
  // The layers panel, four rows ringed one after another.
  {id: 'layers', lines: ['The page lands as a frame, with layers', 'named after their components.'], clips: [hold(B.layers, 24), play(B.layers, T.rings[3] + 16), hold(T.rings[3] + 15, 80)]},
  // "Overview" selected and typed over.
  {id: 'edit', lines: ['The text stays editable.'], clips: [hold(B.edit, 24), play(B.edit, T.typed + 15), hold(T.typed + 14, 51)]},
  // tailwindcss.com, the pop-up's offer; the pointer rests on its button, then takes it.
  {id: 'site', lines: ['To copy more than one page, right-click', 'the button and choose Copy the whole site.'], clips: [hold(B.site, 30), play(B.site, T.siteClick - 2), hold(T.siteClick - 3, 45), play(T.siteClick - 2, E.site), hold(E.site - 1, 75)]},
  // The chooser's cards rise in and hold; the cut to the button, the pointer rests, then clicks "Copy 7 pages".
  {id: 'choose', lines: ['Pick the pages you want from the previews.'], clips: [play(B.choose, CUT), hold(CUT - 1, 50), play(CUT, T.copyClick - 2), hold(T.copyClick - 3, 25), play(T.copyClick - 2, E.choose)]},
  // The Figma page list, ringed; the cut to the tops of the pages, the slow push-in, then held.
  {id: 'pasted', lines: ['Each page pastes as its own frame.'], clips: [play(B.pasted, T.near), hold(T.near - 1, 30), play(T.near, E.pasted), hold(E.pasted - 1, 45)]},
  // The command typed, Enter, its real output; held before the demo's `npx lofting mcp`.
  {id: 'cli', lines: ['It also runs from a terminal:', 'npx lofting followed by the address.'], clips: [play(B.cli, T.mcp), hold(T.mcp - 1, 117)]},
  {id: 'end', dur: 120},
];

export type Step = {id: string; n?: number; lines: string[]; from: number; dur: number; clips: (Clip & {start: number})[]; capOut: number};
let n = 0;
let from = 0;
export const STEPS: readonly Step[] = DEFS.map((d) => {
  let at = from;
  const clips = (d.clips ?? []).map((c) => {
    const clip = {...c, start: at};
    at += c.len;
    return clip;
  });
  const dur = d.dur ?? clips.reduce((s, c) => s + c.len, 0);
  const step = {id: d.id, n: d.lines ? ++n : undefined, lines: d.lines ?? [], from, dur, clips, capOut: from + dur - 7};
  from += dur;
  return step;
});
export const HOWTO_TOTAL = from;
export const STEP = Object.fromEntries(STEPS.map((s) => [s.id, s])) as Record<string, Step>;

/** The layout: the demo's window, a little smaller and lower, to leave room for two lines of caption and the number. */
export const HOWTO: Layout = {width: 1920, height: 1080, stage: {x: 175, y: 228, w: 1570, h: 808}, caption: {top: 44, size: 68, measure: 1500}, square: false};

/** The background: the site's colours, one a step, easing on each cut as in the demo. */
const PALETTE = [C.yellow, C.blue, C.green, C.pink];
const CUTS = STEPS.map((s, i) => ({at: s.from, bg: PALETTE[i % PALETTE.length]}));
export const howtoBg = (f: number): string => fade(CUTS, f);

/** The frame each step is shown by in the contact sheet: once its action has played. */
export const SHEET = STEPS.map((s) => s.from + Math.min(s.dur - 10, s.id === 'title' ? 40 : Math.round(s.dur * 0.8)));
