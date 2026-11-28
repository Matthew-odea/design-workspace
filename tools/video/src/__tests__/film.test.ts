import {describe, expect, it} from 'vitest';
import {fit, Key, rectAt} from '../camera';
import {BROWSER, CHOOSE, CHOOSER, EDIT, FIGMA, LAYERS, MUI, PASTE, PASTED, SITE} from '../footage';
import {CAPTION_FLOOR, LAYOUTS, READ_FLOOR} from '../layouts';
import {B, BEATS, BeatId, CAPTIONS, E, END, FPS, T, TOTAL} from '../timeline';
import {C, DUR, FOLLOW} from '../tokens';

const SCENES: [BeatId, readonly Key[], {w: number; h: number}][] = [
  ['copy', MUI.keys, BROWSER],
  ['paste', PASTE.keys, FIGMA],
  ['layers', LAYERS.keys, FIGMA],
  ['edit', EDIT.keys, FIGMA],
  ['site', SITE.keys, BROWSER],
  ['choose', CHOOSE.keys, CHOOSER],
  ['pasted', PASTED.keys, FIGMA],
];
const formats = Object.values(LAYOUTS);

describe('beat sheet', () => {
  it('runs 25 to 35 seconds and every beat follows the last', () => {
    expect(TOTAL).toBe(BEATS.reduce((s, b) => s + b.dur, 0));
    expect(TOTAL / FPS).toBeGreaterThanOrEqual(25);
    expect(TOTAL / FPS).toBeLessThanOrEqual(35);
    BEATS.forEach((b, i) => i && expect(B[b.id]).toBe(E[BEATS[i - 1].id]));
  });
  it('each camera key and click sits inside its own beat', () => {
    for (const [id, keys] of SCENES) for (const k of keys) expect(k.f >= B[id] && k.f <= E[id]).toBe(true);
    expect(T.click).toBeLessThan(T.copied);
    expect(T.keys).toBeLessThan(T.land);
    expect(T.type).toBeLessThan(T.typed);
  });
  it('the end card settles and then holds still for two seconds', () => {
    expect(T.endIn + 6 + FOLLOW * 3 + DUR.emphasised).toBeLessThanOrEqual(T.stillness);
    expect(TOTAL - T.stillness).toBe(60);
  });
});

describe('captions', () => {
  const words = (s: string) => s.trim().split(/\s+/).length;
  it.each(CAPTIONS.map((c) => [c.id, c] as const))('%s is up long enough to read (0.35 s a word, a second settled)', (_, c) => {
    expect(c.out - c.in).toBeGreaterThanOrEqual(words(c.wide) * 0.35 * FPS);
    expect(c.out - (c.in + DUR.emphasised + FOLLOW)).toBeGreaterThanOrEqual(30);
  });
  it('never overlap, and the last clears before the end card', () => {
    CAPTIONS.forEach((c, i) => i && expect(c.in).toBeGreaterThanOrEqual(CAPTIONS[i - 1].out + DUR.exit));
    expect(CAPTIONS[CAPTIONS.length - 1].out + DUR.exit).toBeLessThanOrEqual(T.endIn + 2);
  });
  it('say the same in both cuts, in plain words: no em dashes, no hype, at most 7 words', () => {
    const hype = /\b(revolutionary|seamless(ly)?|game.?changer|effortless(ly)?|magic(al)?|supercharge|unlock|powerful|blazing)\b/i;
    for (const c of CAPTIONS) {
      expect(c.square.join(' ')).toBe(c.wide);
      expect(words(c.wide)).toBeLessThanOrEqual(7);
      for (const s of [c.wide, END.line]) {
        expect(s).not.toMatch(/—/);
        expect(s).not.toMatch(hype);
      }
      if (c.mark) expect(c.wide).toContain(c.mark);
    }
    expect(CAPTIONS.filter((c) => c.mark)).toHaveLength(1); // the yellow marker, once
  });
  it('every line fits its measure without going under the size floor (phone legibility)', () => {
    // Bricolage Grotesque Bold averages about 0.56 em a character, tracking included: a deliberate overestimate.
    for (const L of formats) {
      for (const c of CAPTIONS) {
        for (const line of L.square ? c.square : [c.wide]) {
          const size = Math.min(L.caption.size, L.caption.measure / (line.length * 0.56));
          expect(size / L.height, `${line} in ${L.width}x${L.height}`).toBeGreaterThanOrEqual(CAPTION_FLOOR);
        }
      }
    }
  });
});

describe('camera', () => {
  it.each(formats.map((L) => [`${L.width}x${L.height}`, L] as const))('in %s, text meant to be read is at least 18px on screen', (_, L) => {
    for (const [id, keys, world] of SCENES) {
      for (const k of keys.filter((k) => k.read)) {
        const {s} = fit(rectAt(keys, k.f, L.square), L.stage, world);
        expect(k.read! * s * (1080 / L.height), `${id} at f${k.f}`).toBeGreaterThanOrEqual(READ_FLOOR);
      }
    }
  });
  it.each(formats.map((L) => [`${L.width}x${L.height}`, L] as const))('in %s, never moves more than 35% of the window, or zooms more than 1.6x, in any 10 frames', (_, L) => {
    for (const [id, keys, world] of SCENES) {
      for (let f = B[id]; f + 10 <= E[id]; f++) {
        const a = fit(rectAt(keys, f, L.square), L.stage, world);
        const b = fit(rectAt(keys, f + 10, L.square), L.stage, world);
        // The footage point at the window's centre at f: where is it 10 frames later?
        const wx = (L.stage.w / 2 - a.tx) / a.s;
        const wy = (L.stage.h / 2 - a.ty) / a.s;
        const moved = Math.hypot(b.tx + wx * b.s - L.stage.w / 2, b.ty + wy * b.s - L.stage.h / 2);
        // Measured worst on 28 Nov 2026: 0.34, the close-up on the pasted site in 1:1. A faster glide reads as a whip.
        expect(moved / L.stage.h, `${id} f${f}`).toBeLessThanOrEqual(0.35);
        expect(Math.max(b.s / a.s, a.s / b.s), `${id} f${f}`).toBeLessThanOrEqual(1.6);
      }
    }
  });
});

describe('colour', () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  it('captions on the blue, the marker and the button are well past AA', () => {
    expect(contrast(C.ink, C.blue)).toBeGreaterThanOrEqual(7);
    expect(contrast(C.ink, C.yellow)).toBeGreaterThanOrEqual(7);
    expect(contrast(C.soft, C.paper)).toBeGreaterThanOrEqual(4.5);
  });
});
