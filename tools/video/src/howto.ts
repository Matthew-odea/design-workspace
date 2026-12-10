import {Rect} from './camera';
import {CHOOSE} from './footage';
import {Layout} from './layouts';
import {B, E, fade, T} from './timeline';
import {C} from './tokens';

/**
 * The how-to's timeline: "How to copy a website into Figma", a slower, numbered walk through the demo's footage. Each
 * step plays stretches of the demo film (src/timeline.ts frames) and holds on others, so the camera stays still and the
 * viewer has time to read the caption twice. Every step starts on the 120 bpm grid (15 frames), for the sound.
 * Two cuts: the 16:9 YouTube how-to, and a 9:16 YouTube Short of its main steps (no store card or terminal).
 */
export type HowToFormat = '16x9' | '9x16';

/** A stretch of the demo: play its frames `at` to `at + len`, or hold on frame `at` for `len` frames. */
export type Clip = {at: number; len: number; hold?: true};
const play = (from: number, to: number): Clip => ({at: from, len: to - from});
const hold = (at: number, len: number): Clip => ({at, len, hold: true});

/** The chooser's cut from its cards to its button (src/footage.ts, CHOOSE.shots). */
const CUT = CHOOSE.shots[1].f;

type Def = {id: string; lines?: string[]; dur?: number; clips?: Clip[]};
const DEFS_16x9: Def[] = [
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

/** The Short: the same footage and words, cut shorter, in lines of at most about 21 characters for the narrow frame. */
const DEFS_9x16: Def[] = [
  {id: 'title', dur: 60},
  {id: 'click', lines: ['On any page, click', 'the Lofting button.'], clips: [hold(B.copy + 1, 30), play(B.copy + 2, E.copy), hold(E.copy - 1, 32)]},
  {id: 'paste', lines: ['In Figma, press ⌘V.', "On Windows it's Ctrl+V."], clips: [hold(B.paste + 2, 15), play(B.paste + 2, E.paste), hold(E.paste - 1, 62)]},
  {id: 'layers', lines: ['A frame lands, with', 'layers named after', 'their components.'], clips: [hold(B.layers, 15), play(B.layers, T.rings[3] + 16), hold(T.rings[3] + 15, 59)]},
  {id: 'edit', lines: ['The text stays', 'editable.'], clips: [hold(B.edit, 15), play(B.edit, T.typed + 15), hold(T.typed + 14, 30)]},
  {id: 'site', lines: ['After two pages,', 'it offers to copy', 'the whole site.'], clips: [hold(B.site, 15), play(B.site, T.siteClick - 2), hold(T.siteClick - 3, 30), play(T.siteClick - 2, E.site), hold(E.site - 1, 45)]},
  {id: 'choose', lines: ['Pick the pages', 'you want.'], clips: [play(B.choose, CUT), hold(CUT - 1, 25), play(CUT, T.copyClick - 2), hold(T.copyClick - 3, 20), play(T.copyClick - 2, E.choose)]},
  {id: 'pasted', lines: ['Each page pastes as', 'its own frame.'], clips: [play(B.pasted, T.near), hold(T.near - 1, 15), play(T.near, E.pasted), hold(E.pasted - 1, 30)]},
  {id: 'end', dur: 90},
];

export type Step = {id: string; n?: number; lines: string[]; from: number; dur: number; clips: (Clip & {start: number})[]; capOut: number};

/**
 * A cut of the how-to: its layout, `safe` (the box the title, captions and end card are centred in, clear of a Short's
 * buttons), its title's lines, sound, steps and the frames its contact sheet shows.
 */
export type Cut = {layout: Layout; safe: Rect; title: string[]; audio: string; steps: readonly Step[]; step: Record<string, Step>; total: number; bg: (f: number) => string; sheet: number[]};

/** The background: the site's colours, one a step, easing on each cut as in the demo. */
const PALETTE = [C.yellow, C.blue, C.green, C.pink];

const cut = (layout: Layout, safe: Rect, title: string[], audio: string, defs: Def[]): Cut => {
  let n = 0;
  let from = 0;
  const steps = defs.map((d) => {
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
  const cuts = steps.map((s, i) => ({at: s.from, bg: PALETTE[i % PALETTE.length]}));
  return {
    layout,
    safe,
    title,
    audio,
    steps,
    step: Object.fromEntries(steps.map((s) => [s.id, s])),
    total: from,
    bg: (f) => fade(cuts, f),
    // The frame each step is shown by in the contact sheet: once its action has played.
    sheet: steps.map((s) => s.from + Math.min(s.dur - 10, s.id === 'title' ? 40 : Math.round(s.dur * 0.8))),
  };
};

/**
 * 16:9: the demo's window, a little smaller and lower, to leave room for two lines of caption and the number.
 * 9:16: everything inside the Short's safe area, as YouTube's buttons cover about the right 15% (x over 918) and the
 * bottom 20% (y over 1536): the window, with its 3px border and 10px shadow, ends at 917 and 1533, and the number sits
 * above up to three lines of caption. `square` picks the demo's 1:1 crops, which suit a window this shape.
 */
export const HOWTO_CUTS: Record<HowToFormat, Cut> = {
  '16x9': cut(
    {width: 1920, height: 1080, stage: {x: 175, y: 228, w: 1570, h: 808}, caption: {top: 44, size: 68, measure: 1500}, square: false},
    {x: 0, y: 0, w: 1920, h: 1080},
    ['How to copy a website into Figma'],
    'audio/lofting-howto.wav',
    DEFS_16x9,
  ),
  '9x16': cut(
    {width: 1080, height: 1920, stage: {x: 44, y: 540, w: 870, h: 980}, caption: {top: 120, size: 80, measure: 870}, square: true},
    {x: 44, y: 0, w: 870, h: 1536},
    ['How to copy', 'a website', 'into Figma'],
    'audio/lofting-howto-short.wav',
    DEFS_9x16,
  ),
};
