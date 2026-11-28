import {EASE} from './tokens';

/** A rectangle in a piece of footage's own pixels, or on screen. */
export type Rect = {x: number; y: number; w: number; h: number};
/** Keep this rect in view from frame f, arriving on `e` (default: the in-out curve) from the key before. */
export type Key = {f: number; r: Rect; e?: (t: number) => number; sq?: Rect; read?: number};

/** The rect in view at frame f: centres move on the curve, sizes change geometrically, so a zoom reads as even. */
export const rectAt = (keys: readonly Key[], f: number, square = false): Rect => {
  const pick = (k: Key) => (square && k.sq) || k.r;
  if (f <= keys[0].f) return pick(keys[0]);
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i];
    if (f <= b.f) {
      const a = keys[i - 1];
      const t = (b.e ?? EASE.inOut)((f - a.f) / Math.max(1, b.f - a.f));
      const [ra, rb] = [pick(a), pick(b)];
      const lerp = (p: number, q: number) => p + (q - p) * t;
      const w = ra.w * (rb.w / ra.w) ** t;
      const h = ra.h * (rb.h / ra.h) ** t;
      const cx = lerp(ra.x + ra.w / 2, rb.x + rb.w / 2);
      const cy = lerp(ra.y + ra.h / 2, rb.y + rb.h / 2);
      return {x: cx - w / 2, y: cy - h / 2, w, h};
    }
  }
  return pick(keys[keys.length - 1]);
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
