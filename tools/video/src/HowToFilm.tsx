import React from 'react';
import {AbsoluteFill, Audio, Freeze, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {EndCard, endStyles, Film, fitSize, useFonts} from './Film';
import {BODY, DISPLAY} from './fonts';
import {FIGMA, PASTE} from './footage';
import {Cut, HOWTO_CUTS, HowToFormat, Step} from './howto';
import {T} from './timeline';
import {C, DUR, FOLLOW} from './tokens';
import {Icon, Patch, rise} from './ui';

/**
 * "How to copy a website into Figma": the demo's footage (src/Film.tsx, footage only) played and held step by step
 * (src/howto.ts), under numbered captions, between a title card and the demo's end card. Captions are the only words.
 * `format` picks the cut: 16:9, or the 9:16 Short, whose words and cards stay inside its safe area (`Cut.safe`).
 */

const ink = `3px solid ${C.ink}`;

/** Centres its children in the cut's safe box. */
const Safe: React.FC<{K: Cut; children: React.ReactNode}> = ({K, children}) => (
  <div style={{position: 'absolute', left: K.safe.x, top: K.safe.y, width: K.safe.w, height: K.safe.h}}>{children}</div>
);

const TitleCard: React.FC<{K: Cut}> = ({K}) => {
  const f = useCurrentFrame();
  const s = K.step.title;
  if (f >= s.capOut + DUR.exit + 1) return null;
  const tall = K.title.length > 1;
  return (
    <Safe K={K}>
      <AbsoluteFill style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center'}}>
        <div style={{...rise(f, 0, s.capOut, 30)}}>
          <Icon size={120} />
        </div>
        <div style={{fontFamily: DISPLAY, fontWeight: 700, fontSize: fitSize(K.title, Math.min(1700, K.safe.w), tall ? 150 : 112), letterSpacing: '-0.02em', color: C.ink, lineHeight: tall ? 1.02 : 1.1, marginTop: 40, whiteSpace: 'nowrap', ...rise(f, FOLLOW, s.capOut, 30)}}>
          {K.title.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </div>
        <div style={{fontFamily: BODY, fontWeight: 600, fontSize: tall ? 50 : 46, lineHeight: tall ? 1.25 : undefined, color: C.ink, marginTop: tall ? 36 : 22, ...rise(f, 2 * FOLLOW, s.capOut, 30)}}>Free, with the Lofting extension for Chrome and Firefox</div>
      </AbsoluteFill>
    </Safe>
  );
};

/** Step 1 has no footage: the two stores, in the end card's style, where the window will be. */
const StoreCard: React.FC<{K: Cut}> = ({K}) => {
  const f = useCurrentFrame();
  const s = K.step.store;
  if (!s || f < s.from || f >= s.from + s.dur) return null;
  const {button} = endStyles(K.layout);
  const {x, y, w, h} = K.layout.stage;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 26, ...rise(f, s.from, s.capOut, 40)}}>
        <Icon size={120} />
        <div style={{fontFamily: DISPLAY, fontWeight: 700, fontSize: 120, letterSpacing: '-0.02em', color: C.ink, lineHeight: 1}}>Lofting</div>
      </div>
      <div style={{display: 'flex', gap: 36, marginTop: 70}}>
        {['Chrome Web Store', 'Firefox Add-ons'].map((name, i) => (
          <div key={name} style={{...button, background: C.paper, fontFamily: BODY, ...rise(f, s.from + (i + 1) * FOLLOW, s.capOut, 30)}}>{name}</div>
        ))}
      </div>
    </div>
  );
};

/**
 * A numbered caption: the step's number in a chunky disc, its lines beside it (above them in a tall frame), all one
 * size through the film.
 */
const StepCaption: React.FC<{K: Cut; s: Step; size: number}> = ({K, s, size}) => {
  const f = useCurrentFrame();
  if (!s.n || f < s.from || f > s.capOut + DUR.exit) return null;
  const disc = Math.round(size * 1.45);
  const tall = K.layout.height > K.layout.width;
  const place: React.CSSProperties = tall ? {flexDirection: 'column', gap: 18, textAlign: 'center'} : {height: 2 * 1.08 * size, alignItems: 'center', gap: 30};
  return (
    <div style={{position: 'absolute', left: K.safe.x, width: K.safe.w, top: K.layout.caption.top, display: 'flex', justifyContent: 'center', alignItems: 'center', ...place}}>
      <div style={{flex: 'none', width: disc, height: disc, borderRadius: disc / 2, background: C.paper, border: ink, boxShadow: `0 6px 0 ${C.ink}`, display: 'grid', placeItems: 'center', fontFamily: DISPLAY, fontWeight: 700, fontSize: size, color: C.ink, lineHeight: 1, ...rise(f, s.from, s.capOut)}}>{s.n}</div>
      <div>
        {s.lines.map((line, i) => (
          <div key={line} style={{fontFamily: DISPLAY, fontWeight: 700, fontSize: size, lineHeight: 1.08, letterSpacing: '-0.02em', color: C.ink, whiteSpace: 'nowrap', ...rise(f, s.from + (i + 1) * FOLLOW, s.capOut)}}>{line}</div>
        ))}
      </div>
    </div>
  );
};

export const HowTo: React.FC<{audio?: boolean; format?: HowToFormat}> = ({audio = true, format = '16x9'}) => {
  const f = useCurrentFrame();
  const ready = useFonts();
  const K = HOWTO_CUTS[format];
  const L = K.layout;
  const size = ready ? fitSize(K.steps.flatMap((s) => s.lines), L.caption.measure, L.caption.size) : L.caption.size;
  const end = K.step.end;
  const film = <Film format="16x9" audio={false} footage layout={L} />;
  return (
    <AbsoluteFill style={{background: K.bg(f)}}>
      {audio && <Audio src={staticFile(K.audio)} />}
      {K.steps.flatMap((s) =>
        s.clips.map((c) =>
          // A hold is frozen outside any Sequence: inside one, Freeze adds the Sequence's start to the frame, and past the film's length that comes out wrong.
          c.hold ? (
            f >= c.start && f < c.start + c.len && (
              <Freeze key={`${s.id}${c.start}`} frame={c.at}>
                {film}
              </Freeze>
            )
          ) : (
            <Sequence key={`${s.id}${c.start}`} from={c.start} durationInFrames={c.len} trimBefore={c.at}>
              {film}
            </Sequence>
          ),
        ),
      )}
      {ready && <TitleCard K={K} />}
      {ready && <StoreCard K={K} />}
      {ready && K.steps.map((s) => <StepCaption key={s.id} K={K} s={s} size={size} />)}
      {ready && (
        <Sequence from={end.from} durationInFrames={end.dur} trimBefore={T.endIn}>
          <Safe K={K}>
            <EndCard L={L} />
          </Safe>
        </Sequence>
      )}
    </AbsoluteFill>
  );
};

/** The YouTube thumbnail, 1280x720: big words on the site's yellow, beside the MUI dashboard just pasted into Figma. */
export const Thumb: React.FC = () => {
  const ready = useFonts();
  const crop = {x: 600, y: 0, w: 1900, h: 1880};
  const k = 600 / crop.w;
  return (
    <AbsoluteFill style={{background: C.yellow}}>
      {ready && (
        <div style={{position: 'absolute', left: 56, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', fontFamily: DISPLAY, fontWeight: 700, fontSize: 132, lineHeight: 1.02, letterSpacing: '-0.03em', color: C.ink}}>
          <div>Website</div>
          <div>→ Figma</div>
        </div>
      )}
      <div style={{position: 'absolute', left: 640, top: (720 - crop.h * k) / 2, width: crop.w * k, height: crop.h * k, border: ink, borderRadius: 16, boxShadow: `0 10px 0 ${C.ink}`, overflow: 'hidden', background: C.paper}}>
        <div style={{position: 'absolute', left: 0, top: 0, transform: `scale(${k})`, transformOrigin: '0 0'}}>
          <Patch src={PASTE.landed} full={FIGMA} r={crop} style={{left: 0, top: 0}} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
