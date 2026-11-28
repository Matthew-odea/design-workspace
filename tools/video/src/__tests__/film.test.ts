import {describe, expect, it} from 'vitest';
import {fit, rectAt, Shot} from '../camera';
import {BROWSER, CHOOSE, CHOOSER, EDIT, FIGMA, LAYERS, MUI, PASTE, PASTED, SITE} from '../footage';
import {CAPTION_FLOOR, LAYOUTS, READ_FLOOR} from '../layouts';
import {B, BEAT, BEATS, BeatId, BG, BG_FADE, bgAt, CAPTIONS, CLICKS, E, END, FPS, INTRO, mix, POINTS, T, TOTAL} from '../timeline';
import {C, DUR} from '../tokens';

const SCENES: [BeatId, readonly Shot[], {w: number; h: number}][] = [
  ['copy', MUI.shots, BROWSER],
  ['paste', PASTE.shots, FIGMA],
  ['layers', LAYERS.shots, FIGMA],
  ['edit', EDIT.shots, FIGMA],
  ['site', SITE.shots, BROWSER],
  ['choose', CHOOSE.shots, CHOOSER],
  ['pasted', PASTED.shots, FIGMA],
];
const formats = Object.values(LAYOUTS);
const onBeat = (f: number) => f % BEAT === 0;

describe('beat sheet', () => {
  it('runs 25 to 35 seconds and every beat follows the last', () => {
    expect(TOTAL).toBe(BEATS.reduce((s, b) => s + b.dur, 0));
    expect(TOTAL / FPS).toBeGreaterThanOrEqual(25);
    expect(TOTAL / FPS).toBeLessThanOrEqual(35);
    BEATS.forEach((b, i) => i && expect(B[b.id]).toBe(E[BEATS[i - 1].id]));
  });
  it('every cut, click, selling point and caption lands on a beat of the music', () => {
    for (const b of BEATS) expect(onBeat(B[b.id]), b.id).toBe(true);
    for (const [, shots] of SCENES) for (const s of shots) expect(onBeat(s.f), `shot at f${s.f}`).toBe(true);
    for (const f of [...CLICKS, ...INTRO.points, T.keys, T.copied, T.popup, T.enter, ...T.rings]) expect(onBeat(f), `f${f}`).toBe(true);
    for (const c of CAPTIONS) expect(onBeat(c.in), c.id).toBe(true);
  });
  it('the selling points are all up within the first 4 seconds', () => {
    expect(INTRO.points).toHaveLength(POINTS.length);
    expect(INTRO.points[INTRO.points.length - 1] + DUR.emphasised).toBeLessThanOrEqual(4 * FPS);
  });
  it('each shot and click sits inside its own beat', () => {
    for (const [id, shots] of SCENES) for (const s of shots) expect(s.f >= B[id] && s.f < E[id]).toBe(true);
    expect(T.click).toBeLessThan(T.copied);
    expect(T.keys).toBeLessThan(T.land);
    expect(T.type).toBeLessThan(T.typed);
  });
  it('the end card settles, then holds still for about 1.5 seconds', () => {
    expect(T.endIn + 6 * 3 + DUR.emphasised).toBeLessThanOrEqual(T.stillness);
    expect((TOTAL - T.stillness) / FPS).toBeGreaterThanOrEqual(1.2);
    expect((TOTAL - T.stillness) / FPS).toBeLessThanOrEqual(1.8);
  });
});

describe('captions', () => {
  const words = (s: string) => s.trim().split(/\s+/).length;
  it.each(CAPTIONS.map((c) => [c.id, c] as const))('%s is up long enough to read (0.35 s a word, a second settled)', (_, c) => {
    expect(c.out - c.in).toBeGreaterThanOrEqual(words(c.wide) * 0.35 * FPS);
    expect(c.out - (c.in + DUR.emphasised + 5)).toBeGreaterThanOrEqual(30);
  });
  it('never overlap, and the last clears before the end card', () => {
    CAPTIONS.forEach((c, i) => i && expect(c.in).toBeGreaterThanOrEqual(CAPTIONS[i - 1].out + DUR.exit));
    expect(CAPTIONS[CAPTIONS.length - 1].out + DUR.exit).toBeLessThanOrEqual(T.endIn);
  });
  it('say the same in both cuts, in plain words: no em dashes, no hype, at most 7 words', () => {
    const hype = /\b(revolutionary|seamless(ly)?|game.?changer|effortless(ly)?|magic(al)?|supercharge|unlock|powerful|blazing)\b/i;
    for (const s of [...CAPTIONS.map((c) => c.wide), ...POINTS, INTRO.line]) {
      expect(s).not.toMatch(/—/);
      expect(s).not.toMatch(hype);
    }
    for (const c of CAPTIONS) {
      expect(c.square.join(' ')).toBe(c.wide);
      expect(words(c.wide)).toBeLessThanOrEqual(7);
      if (c.mark) expect(c.wide).toContain(c.mark);
    }
    expect(CAPTIONS.filter((c) => c.mark)).toHaveLength(1); // the yellow marker, once
    expect(END.npx).toBe('npx lofting');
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
    for (const [id, shots, world] of SCENES) {
      for (const s of shots.filter((s) => s.read)) {
        const {s: k} = fit(rectAt(shots, s.f, L.square), L.stage, world);
        expect(s.read! * k * (1080 / L.height), `${id} at f${s.f}`).toBeGreaterThanOrEqual(READ_FLOOR);
      }
    }
  });
  it('holds still and cuts: at most one push-in in the whole film, and every shot lasts half a second or more', () => {
    expect(SCENES.flatMap(([, shots]) => shots.filter((s) => s.push))).toHaveLength(1);
    for (const [id, shots] of SCENES) {
      const starts = [...shots.map((s) => s.f), E[id]];
      for (let i = 0; i < shots.length; i++) expect(starts[i + 1] - starts[i], `${id} shot ${i}`).toBeGreaterThanOrEqual(BEAT);
    }
  });
  it.each(formats.map((L) => [`${L.width}x${L.height}`, L] as const))('in %s, within a shot it zooms 1.15x at most and pans under 5% of the window a second', (_, L) => {
    // Matt, 28 Nov 2026: the constant panning and zooming was nauseating. Cuts between shots are free; moves are not.
    for (const [id, shots, world] of SCENES) {
      shots.forEach((shot, i) => {
        const end = shots[i + 1]?.f ?? E[id];
        const first = fit(rectAt(shots, shot.f, L.square), L.stage, world);
        let zoom = 1;
        for (let f = shot.f; f + 1 < end; f++) {
          const a = fit(rectAt(shots, f, L.square), L.stage, world);
          const b = fit(rectAt(shots, f + 1, L.square), L.stage, world);
          // The footage point at the window's centre at f: how far has it moved one frame later?
          const wx = (L.stage.w / 2 - a.tx) / a.s;
          const wy = (L.stage.h / 2 - a.ty) / a.s;
          const moved = Math.hypot(b.tx + wx * b.s - L.stage.w / 2, b.ty + wy * b.s - L.stage.h / 2);
          expect((moved * FPS) / L.stage.h, `${id} f${f}`).toBeLessThan(0.05);
          zoom = Math.max(zoom, b.s / first.s, first.s / b.s);
        }
        expect(zoom, `${id} shot ${i}`).toBeLessThanOrEqual(1.15);
      });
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
  it('captions stay well past AA on every background colour, and on every frame of every change between them', () => {
    for (let f = 0; f < TOTAL; f++) expect(contrast(C.ink, bgAt(f)), `f${f} ${bgAt(f)}`).toBeGreaterThanOrEqual(7);
    expect(contrast(C.ink, C.yellow)).toBeGreaterThanOrEqual(7);
    expect(contrast(C.soft, C.paper)).toBeGreaterThanOrEqual(4.5);
  });
  it('the colour changes on each cut, from the site palette, easing rather than flashing', () => {
    const palette = new Set<string>([C.blue, C.green, C.yellow, C.pink]);
    for (const c of Object.values(BG)) expect(palette.has(c)).toBe(true);
    BEATS.forEach((b, i) => i && expect(BG[b.id], b.id).not.toBe(BG[BEATS[i - 1].id]));
    expect(BG.site).not.toBe(C.yellow); // the yellow marker sits on it
    expect(bgAt(B.copy)).toBe(BG.intro);
    expect(bgAt(B.copy + BG_FADE)).toBe(BG.copy);
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(BG_FADE).toBeGreaterThanOrEqual(8);
  });
});
