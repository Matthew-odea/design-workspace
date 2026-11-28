import {EASE} from './tokens';

/** A rectangle in a piece of footage's own pixels, or on screen. */
export type Rect = {x: number; y: number; w: number; h: number};
/**
 * A shot: from frame f the camera holds still on this rect of footage (`sq` in the 1:1 cut) until the next shot cuts
 * in. `push`, allowed once in the film, eases slowly to a second rect by frame `to`. `read` is the height, in footage
 * pixels, of the text the viewer should be able to read in it: the tests check it is big enough on screen.
 */
export type Shot = {f: number; r: Rect; sq?: Rect; read?: number; push?: {to: number; r: Rect; sq?: Rect}};

const lerpRect = (a: Rect, b: Rect, t: number): Rect => {
  const w = a.w * (b.w / a.w) ** t;
  const h = a.h * (b.h / a.h) ** t;
  const cx = a.x + a.w / 2 + (b.x + b.w / 2 - a.x - a.w / 2) * t;
  const cy = a.y + a.h / 2 + (b.y + b.h / 2 - a.y - a.h / 2) * t;
  return {x: cx - w / 2, y: cy - h / 2, w, h};
};

/** The shot in use at frame f: the last one to start at or before it. */
export const shotAt = (shots: readonly Shot[], f: number): Shot => shots.reduce((cur, s) => (s.f <= f ? s : cur), shots[0]);

/** The rect in view at frame f: still within a shot, a cut between shots, an eased push where a shot has one. */
export const rectAt = (shots: readonly Shot[], f: number, square = false): Rect => {
  const s = shotAt(shots, f);
  const r = (square && s.sq) || s.r;
  if (!s.push) return r;
  const t = EASE.inOut(Math.min(1, Math.max(0, (f - s.f) / (s.push.to - s.f))));
  return lerpRect(r, (square && s.push.sq) || s.push.r, t);
};

export type View = {s: number; tx: number; ty: number};

/**
 * Fit a rect of footage `world` big into the stage: the whole rect shows (contain), centred, then nudged so the footage
 * never pulls in from the stage's edge where it's big enough to fill it.
 */
export const fit = (r: Rect, stage: {w: number; h: number}, world: {w: number; h: number}): View => {
  const s = Math.min(stage.w / r.w, stage.h / r.h);
  const place = (centre: number, size: number, worldSize: number) => {
    let t = size / 2 - centre * s;
    if (worldSize * s >= size) t = Math.min(0, Math.max(size - worldSize * s, t));
    else t = (size - worldSize * s) / 2;
    return t;
  };
  return {s, tx: place(r.x + r.w / 2, stage.w, world.w), ty: place(r.y + r.h / 2, stage.h, world.h)};
};
