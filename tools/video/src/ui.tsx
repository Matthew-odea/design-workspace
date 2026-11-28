import React from 'react';
import {Img, interpolate, staticFile} from 'remotion';
import {BODY, DISPLAY} from './fonts';
import {C, DUR, EASE} from './tokens';

/** 0..1 between two frames, on a curve, clamped. */
export const prog = (f: number, from: number, to: number, easing = EASE.standard): number =>
  interpolate(f, [from, to], [0, 1], {easing, extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

/** Rise in on the emphasised curve, leave upward on the exit curve (gtm-tooling's vignette grammar). */
export const rise = (f: number, enter: number, exit?: number, px = 26): {transform: string; opacity: number} => {
  const p = prog(f, enter, enter + DUR.emphasised, EASE.emphasised);
  let ty = (1 - p) * px;
  let opacity = f < enter ? 0 : 0.4 + 0.6 * p;
  if (exit !== undefined && f >= exit) {
    const q = prog(f, exit, exit + DUR.exit, EASE.exit);
    ty = -q * px * 0.6;
    opacity = 1 - q;
  }
  return {transform: `translateY(${ty}px)`, opacity};
};

/** A press: dips to 0.94 over 4 frames, back over 6. */
export const press = (f: number, at: number): number => (f < at ? 1 : 1 - 0.06 * prog(f, at, at + 4) + 0.06 * prog(f, at + 4, at + 10, EASE.emphasised));

/** A picture from public/, placed in its footage's pixels. */
export const Pic: React.FC<{src: string; x?: number; y?: number; w: number; h: number; style?: React.CSSProperties}> = ({src, x = 0, y = 0, w, h, style}) => (
  <Img src={staticFile(src)} style={{position: 'absolute', left: x, top: y, width: w, height: h, display: 'block', ...style}} />
);

/** A region of a picture redrawn on its own, so it can move or fade by itself. */
export const Patch: React.FC<{src: string; full: {w: number; h: number}; r: {x: number; y: number; w: number; h: number}; style?: React.CSSProperties}> = ({src, full, r, style}) => (
  <div style={{position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, overflow: 'hidden', ...style}}>
    <Pic src={src} x={-r.x} y={-r.y} w={full.w} h={full.h} />
  </div>
);

/** Lofting's icon (site/icon.png), redrawn as vectors so it stays sharp at any size. */
export const Icon: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="16 16 96 96" style={{display: 'block'}}>
    <rect x={16} y={16} width={96} height={96} rx={22} fill="#1a1a1a" />
    {[
      [37, 37, 1, 1],
      [91, 37, -1, 1],
      [37, 91, 1, -1],
      [91, 91, -1, -1],
    ].map(([x, y, sx, sy]) => (
      <path key={`${x}${y}`} d={`M${x} ${y}h${19 * sx}v${6 * sy}h${-13 * sx}v${13 * sy}h${-6 * sx}z`} fill="#fff" />
    ))}
    <rect x={47} y={47} width={34} height={34} rx={2} fill="#a259ff" />
  </svg>
);

/** A browser toolbar in the footage's 2x pixels: window buttons, the address, and Lofting's toolbar button. */
export const BrowserBar: React.FC<{width: number; height: number; url: string; badge?: {text: string; color: string}; pressed?: number}> = ({width, height, url, badge, pressed = 1}) => (
  <div style={{position: 'absolute', left: 0, top: 0, width, height, background: '#f1f3f5', borderBottom: '2px solid #d9dce1', display: 'flex', alignItems: 'center', fontFamily: BODY}}>
    <div style={{display: 'flex', gap: 18, marginLeft: 36}}>
      {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
        <div key={c} style={{width: 26, height: 26, borderRadius: 13, background: c}} />
      ))}
    </div>
    <div style={{marginLeft: 60, flex: 1, height: 68, borderRadius: 34, background: '#fff', border: '2px solid #e1e4e8', display: 'flex', alignItems: 'center', paddingLeft: 34, fontSize: 28, color: '#3c4043'}}>{url}</div>
    <div style={{position: 'relative', width: 180, height: height, display: 'grid', placeItems: 'center'}}>
      <div style={{transform: `scale(${pressed})`, width: 72, height: 72, borderRadius: 14, display: 'grid', placeItems: 'center', background: pressed < 1 ? '#e2e5e9' : 'transparent'}}>
        <Icon size={46} />
      </div>
      {badge && (
        <div style={{position: 'absolute', right: 40, bottom: 18, minWidth: 34, height: 30, padding: '0 6px', borderRadius: 8, background: badge.color, color: '#fff', fontSize: 22, fontWeight: 600, display: 'grid', placeItems: 'center'}}>{badge.text}</div>
      )}
    </div>
  </div>
);

/** The pointer, in screen pixels, with a ring on each click. */
export const Cursor: React.FC<{x: number; y: number; opacity: number; scale: number; ring: number}> = ({x, y, opacity, scale, ring}) => (
  <div style={{position: 'absolute', left: x, top: y, opacity, pointerEvents: 'none'}}>
    {ring > 0 && ring < 1 && (
      <div style={{position: 'absolute', left: -40 * ring, top: -40 * ring, width: 80 * ring, height: 80 * ring, borderRadius: '50%', border: `4px solid ${C.ink}`, opacity: 1 - ring}} />
    )}
    <svg width={40} height={48} viewBox="0 0 20 24" style={{position: 'absolute', left: -4, top: -2, transform: `scale(${scale})`, transformOrigin: '4px 2px'}}>
      <path d="M2 1 L2 19 L6.5 15 L9.5 22 L12.5 20.7 L9.6 14 L16 14 Z" fill={C.ink} stroke="#fff" strokeWidth={1.4} strokeLinejoin="round" />
    </svg>
  </div>
);

/** A key, in the site's chunky button style. */
export const Keycap: React.FC<{label: string; down: number; size: number}> = ({label, down, size}) => (
  <div style={{padding: `${size * 0.18}px ${size * 0.42}px`, background: C.paper, color: C.ink, border: `3px solid ${C.ink}`, borderRadius: size * 0.22, boxShadow: `0 ${8 * (1 - down)}px 0 ${C.ink}`, transform: `translateY(${8 * down}px)`, fontFamily: DISPLAY, fontWeight: 700, fontSize: size, lineHeight: 1}}>{label}</div>
);
