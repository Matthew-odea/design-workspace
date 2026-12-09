import {describe, expect, it} from 'vitest';
import {fit, rectAt, Shot} from '../camera';
import {BROWSER, CHOOSE, CHOOSER, EDIT, FIGMA, LAYERS, PASTED, SITE} from '../footage';
import {HOWTO, HOWTO_TOTAL, howtoBg, STEPS} from '../howto';
import {CAPTION_FLOOR, READ_FLOOR} from '../layouts';
import {B, BEAT, E, FPS} from '../timeline';
import {C, DUR} from '../tokens';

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
  it('steps follow one another with no gap or overlap, each on the beat, and the film runs 50 to 70 s', () => {
    STEPS.forEach((s, i) => {
      expect(s.from, s.id).toBe(i ? STEPS[i - 1].from + STEPS[i - 1].dur : 0);
      expect(s.from % BEAT, s.id).toBe(0);
    });
    expect(HOWTO_TOTAL).toBe(STEPS.reduce((t, s) => t + s.dur, 0));
    expect(HOWTO_TOTAL / FPS).toBeGreaterThanOrEqual(50);
    expect(HOWTO_TOTAL / FPS).toBeLessThan(70);
  });
  it('every step lasts at least 4.5 s, and its caption is up long enough to read twice (0.45 s a word)', () => {
    for (const s of numbered) {
      expect(s.dur / FPS, s.id).toBeGreaterThanOrEqual(4.5);
      expect(s.capOut - s.from, s.id).toBeGreaterThanOrEqual(words(s.lines.join(' ')) * 0.45 * FPS);
      expect(s.capOut + DUR.exit, s.id).toBeLessThan(s.from + s.dur);
    }
  });
  it("each step's clips fill it end to end, from the demo's footage beats", () => {
    for (const s of STEPS.filter((s) => s.clips.length)) {
      s.clips.forEach((c, i) => expect(c.start, s.id).toBe(i ? s.clips[i - 1].start + s.clips[i - 1].len : s.from));
      expect(s.clips.reduce((t, c) => t + c.len, 0)).toBe(s.dur);
      for (const c of s.clips) {
        expect(c.at, s.id).toBeGreaterThanOrEqual(B.copy);
        expect(c.at + (c.hold ? 1 : c.len), s.id).toBeLessThanOrEqual(E.cli);
      }
    }
  });
  it('every caption line fits its measure at or above the size floor, at most two lines', () => {
    // The demo's estimate: Bricolage Grotesque Bold averages about 0.56 em a character, a deliberate overestimate.
    for (const s of numbered) {
      expect(s.lines.length).toBeLessThanOrEqual(2);
      for (const line of s.lines) {
        const size = Math.min(HOWTO.caption.size, HOWTO.caption.measure / (line.length * 0.56));
        expect(size / HOWTO.height, line).toBeGreaterThanOrEqual(CAPTION_FLOOR);
      }
    }
    // Two lines and the number disc sit above the window.
    expect(HOWTO.caption.top + 2 * 1.08 * HOWTO.caption.size).toBeLessThan(HOWTO.stage.y);
  });
  it('text meant to be read in the footage is still 18px or more in the smaller window', () => {
    const scenes: [readonly Shot[], {w: number; h: number}][] = [[LAYERS.shots, FIGMA], [EDIT.shots, FIGMA], [SITE.shots, BROWSER], [CHOOSE.shots, CHOOSER], [PASTED.shots, FIGMA]];
    for (const [shots, world] of scenes) for (const s of shots.filter((s) => s.read)) expect(s.read! * fit(rectAt(shots, s.f), HOWTO.stage, world).s).toBeGreaterThanOrEqual(READ_FLOOR);
  });
  it('changes background colour on every step, from the site palette', () => {
    const palette = new Set<string>([C.yellow, C.blue, C.green, C.pink]);
    STEPS.forEach((s, i) => {
      expect(palette.has(howtoBg(s.from + 20))).toBe(true);
      if (i) expect(howtoBg(s.from + 20), s.id).not.toBe(howtoBg(s.from - 1));
    });
  });
});
