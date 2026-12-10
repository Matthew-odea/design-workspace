import {describe, expect, it} from 'vitest';
import {fit, rectAt, Shot} from '../camera';
import {BROWSER, CHOOSE, CHOOSER, EDIT, FIGMA, LAYERS, PASTED, SITE} from '../footage';
import {HOWTO_CUTS, HowToFormat} from '../howto';
import {CAPTION_FLOOR, READ_FLOOR} from '../layouts';
import {B, BEAT, E, FPS} from '../timeline';
import {C, DUR} from '../tokens';

const {layout: HOWTO, total: HOWTO_TOTAL, steps: STEPS} = HOWTO_CUTS['16x9'];
const WORDING = [
  'Add Lofting to Chrome or Firefox from its store page.',
  'Open the page you want to copy. Pages behind a login work too.',
  'Click the Lofting button and wait for the tick.',
  "In Figma, press ⌘V. On Windows it's Ctrl+V.",
  'The page lands as a frame, with layers named after their components.',
  'The text stays editable.',
  'To copy more than one page, right-click the button and choose Copy the whole site.',
  'Pick the pages you want from the previews.',
  'Each page pastes as its own frame.',
  'It also runs from a terminal: npx lofting followed by the address.',
];
const numbered = STEPS.filter((s) => s.n);
const words = (s: string) => s.trim().split(/\s+/).length;

describe('how-to timeline', () => {
  it('opens on a 3 s title card, numbers the steps 1 to 10 in order, and ends on a 4 s end card', () => {
    expect(STEPS[0].id).toBe('title');
    expect(STEPS[0].dur).toBe(3 * FPS);
    expect(numbered.map((s) => s.n)).toEqual(WORDING.map((_, i) => i + 1));
    expect(STEPS[STEPS.length - 1].id).toBe('end');
    expect(STEPS[STEPS.length - 1].dur).toBe(4 * FPS);
  });
  it('says exactly the agreed words, with no dashes', () => {
    expect(numbered.map((s) => s.lines.join(' '))).toEqual(WORDING);
    for (const w of WORDING) expect(w).not.toMatch(/[—–]| - /);
  });
  it('runs 50 to 70 s', () => {
    expect(HOWTO_TOTAL / FPS).toBeGreaterThanOrEqual(50);
    expect(HOWTO_TOTAL / FPS).toBeLessThan(70);
  });
  it('every step lasts at least 4.5 s', () => {
    for (const s of numbered) expect(s.dur / FPS, s.id).toBeGreaterThanOrEqual(4.5);
  });
  it('every caption is at most two lines, above the window', () => {
    for (const s of numbered) expect(s.lines.length).toBeLessThanOrEqual(2);
    // Two lines and the number disc sit above the window.
    expect(HOWTO.caption.top + 2 * 1.08 * HOWTO.caption.size).toBeLessThan(HOWTO.stage.y);
  });
});

const SHORT_WORDING = [
  'On any page, click the Lofting button.',
  "In Figma, press ⌘V. On Windows it's Ctrl+V.",
  'A frame lands, with layers named after their components.',
  'The text stays editable.',
  'After two pages, it offers to copy the whole site.',
  'Pick the pages you want.',
  'Each page pastes as its own frame.',
];

describe('how-to Short (9:16)', () => {
  const K = HOWTO_CUTS['9x16'];
  const steps = K.steps.filter((s) => s.n);
  it('is 1080x1920 and runs 30 to 45 s: a title, the click, the paste, the whole site, the end card; no terminal', () => {
    expect([K.layout.width, K.layout.height]).toEqual([1080, 1920]);
    expect(K.total / FPS).toBeGreaterThanOrEqual(30);
    expect(K.total / FPS).toBeLessThanOrEqual(45);
    expect(K.steps[0].id).toBe('title');
    expect(K.steps[K.steps.length - 1].id).toBe('end');
    for (const id of ['click', 'paste', 'site', 'choose', 'pasted']) expect(K.step[id], id).toBeDefined();
    expect(K.step.cli).toBeUndefined();
  });
  it('says exactly the agreed words, with no dashes, in at most three lines', () => {
    expect(steps.map((s) => s.lines.join(' '))).toEqual(SHORT_WORDING);
    for (const s of steps) expect(s.lines.length).toBeLessThanOrEqual(3);
    for (const w of [...SHORT_WORDING, ...K.title]) expect(w).not.toMatch(/[—–]| - /);
  });
  it("keeps the window, captions and cards clear of the Short's buttons (right 15%, bottom 20%)", () => {
    const right = K.layout.width * 0.85;
    const bottom = K.layout.height * 0.8;
    const {x, y, w, h} = K.layout.stage;
    // The window's 3px border sits outside the stage, its 10px shadow below.
    expect(x - 3).toBeGreaterThanOrEqual(0);
    expect(x + w + 3).toBeLessThanOrEqual(right);
    expect(y + h + 3 + 10).toBeLessThanOrEqual(bottom);
    expect(K.safe.x + K.safe.w).toBeLessThanOrEqual(right);
    expect(K.safe.y + K.safe.h).toBeLessThanOrEqual(bottom);
    // The number's disc, then three lines, end above the window.
    const size = K.layout.caption.size;
    expect(K.layout.caption.top + 1.45 * size + 18 + 3 * 1.08 * size).toBeLessThan(y - 3);
    expect(K.layout.caption.measure).toBeLessThanOrEqual(K.safe.w);
  });
});

describe.each(['16x9', '9x16'] as HowToFormat[])('how-to %s', (format) => {
  const K = HOWTO_CUTS[format];
  const steps = K.steps.filter((s) => s.n);
  it('steps follow one another on the beat, each long enough to read its caption twice', () => {
    K.steps.forEach((s, i) => {
      expect(s.from, s.id).toBe(i ? K.steps[i - 1].from + K.steps[i - 1].dur : 0);
      expect(s.from % BEAT, s.id).toBe(0);
    });
    expect(K.total).toBe(K.steps.reduce((t, s) => t + s.dur, 0));
    for (const s of steps) {
      expect(s.dur / FPS, s.id).toBeGreaterThanOrEqual(4);
      expect(s.capOut - s.from, s.id).toBeGreaterThanOrEqual(words(s.lines.join(' ')) * 0.45 * FPS);
      expect(s.capOut + DUR.exit, s.id).toBeLessThan(s.from + s.dur);
    }
  });
  it("each step's clips fill it end to end, from the demo's footage beats", () => {
    for (const s of K.steps.filter((s) => s.clips.length)) {
      s.clips.forEach((c, i) => expect(c.start, s.id).toBe(i ? s.clips[i - 1].start + s.clips[i - 1].len : s.from));
      expect(s.clips.reduce((t, c) => t + c.len, 0)).toBe(s.dur);
      for (const c of s.clips) {
        expect(c.at, s.id).toBeGreaterThanOrEqual(B.copy);
        expect(c.at + (c.hold ? 1 : c.len), s.id).toBeLessThanOrEqual(E.cli);
      }
    }
  });
  it('every caption line fits its measure at or above the size floor (of the shorter side)', () => {
    // The demo's estimate: Bricolage Grotesque Bold averages about 0.56 em a character, a deliberate overestimate.
    for (const s of steps) {
      for (const line of s.lines) {
        const size = Math.min(K.layout.caption.size, K.layout.caption.measure / (line.length * 0.56));
        expect(size / Math.min(K.layout.width, K.layout.height), line).toBeGreaterThanOrEqual(CAPTION_FLOOR);
      }
    }
  });
  it('text meant to be read in the footage is 18px or more on screen (at 1080 on the shorter side)', () => {
    const scenes: [readonly Shot[], {w: number; h: number}][] = [[LAYERS.shots, FIGMA], [EDIT.shots, FIGMA], [SITE.shots, BROWSER], [CHOOSE.shots, CHOOSER], [PASTED.shots, FIGMA]];
    for (const [shots, world] of scenes) for (const s of shots.filter((s) => s.read)) expect(s.read! * fit(rectAt(shots, s.f, K.layout.square), K.layout.stage, world).s).toBeGreaterThanOrEqual(READ_FLOOR);
  });
  it('changes background colour on every step, from the site palette', () => {
    const palette = new Set<string>([C.yellow, C.blue, C.green, C.pink]);
    K.steps.forEach((s, i) => {
      expect(palette.has(K.bg(s.from + 20))).toBe(true);
      if (i) expect(K.bg(s.from + 20), s.id).not.toBe(K.bg(s.from - 1));
    });
  });
});
