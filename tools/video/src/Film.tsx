import {fitText} from '@remotion/layout-utils';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame} from 'remotion';
import {fit, Key, rectAt, View} from './camera';
import {DISPLAY, BODY, fontsReady} from './fonts';
import {BAR, BROWSER, BUTTON, CHOOSE, CHOOSER, CHOOSER_BAR, EDIT, FIGMA, LAYERS, MUI, PASTE, PASTED, SITE} from './footage';
import {Format, LAYOUTS, Layout} from './layouts';
import {B, BeatId, CAPTIONS, Caption, E, END, T} from './timeline';
import {C, DUR, EASE, FOLLOW} from './tokens';
import {BrowserBar, Cursor, Icon, Keycap, Patch, Pic, press, prog, rise} from './ui';

/**
 * Lofting's demo film. One window of real footage on the site's blue, a caption above it per beat, and the site's end
 * card. Every pixel is a function of the frame: no state, no CSS transitions.
 */

const useFonts = () => {
  const [ready, setReady] = useState(false);
  useEffect(() => void fontsReady.then(() => setReady(true)), []);
  return ready;
};

/** One beat's footage: fades in over the beat before it, stays put under the next one as that fades in. */
const Scene: React.FC<{beat: BeatId; L: Layout; keys: readonly Key[]; world: {w: number; h: number}; bg?: string; children: (v: View, f: number) => React.ReactNode}> = ({beat, L, keys, world, bg = C.paper, children}) => {
  const f = useCurrentFrame();
  if (f < B[beat] - 5 || f > E[beat] + 6) return null;
  const v = fit(rectAt(keys, f, L.square), L.stage, world);
  return (
    <AbsoluteFill style={{opacity: prog(f, B[beat] - 5, B[beat] + 5), background: bg}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: world.w, height: world.h, transformOrigin: '0 0', transform: `translate(${v.tx}px, ${v.ty}px) scale(${v.s})`}}>{children(v, f)}</div>
    </AbsoluteFill>
  );
};

/** The pointer: eases between two places in footage pixels, drawn at a steady size on screen. */
const Pointer: React.FC<{L: Layout; keys: readonly Key[]; world: {w: number; h: number}; path: readonly {f: number; x: number; y: number}[]; click: number; hide: number}> = ({L, keys, world, path, click, hide}) => {
  const f = useCurrentFrame();
  const [a, b] = path;
  if (f < a.f || f > hide + DUR.exit) return null;
  const v = fit(rectAt(keys, f, L.square), L.stage, world);
  const p = prog(f, a.f, b.f, EASE.inOut);
  const x = a.x + (b.x - a.x) * p;
  const y = a.y + (b.y - a.y) * p;
  const opacity = prog(f, a.f, a.f + 6) * (1 - prog(f, hide, hide + DUR.exit));
  return <Cursor x={v.tx + x * v.s} y={v.ty + y * v.s} opacity={opacity} scale={press(f, click)} ring={f >= click ? prog(f, click, click + 14, EASE.emphasised) : 0} />;
};

/** A yellow ring over part of the footage, after the site's .ring, a steady 4px on screen. */
const Ring: React.FC<{r: {x: number; y: number; w: number; h: number}; s: number; at: number; out: number; f: number; fill?: number}> = ({r, s, at, out, f, fill = 0.38}) => {
  if (f < at) return null;
  const p = prog(f, at, at + DUR.emphasised, EASE.emphasised);
  const pad = 8 / s;
  return (
    <div style={{position: 'absolute', left: r.x - pad, top: r.y - pad, width: r.w + 2 * pad, height: r.h + 2 * pad, border: `${4 / s}px solid ${C.ink}`, borderRadius: 10 / s, background: `rgba(255, 201, 60, ${fill})`, opacity: p * (1 - prog(f, out, out + DUR.exit)), transform: `scale(${1.08 - 0.08 * p})`}} />
  );
};

const CaptionLine: React.FC<{c: Caption; L: Layout}> = ({c, L}) => {
  const f = useCurrentFrame();
  if (f < c.in || f > c.out + DUR.exit) return null;
  const lines = L.square ? c.square : [c.wide];
  const size = Math.min(L.caption.size, ...lines.map((text) => fitText({text, withinWidth: L.caption.measure, fontFamily: DISPLAY, fontWeight: '700', letterSpacing: '-0.02em', validateFontIsLoaded: true}).fontSize));
  const m = rise(f, c.in, c.out);
  const sweep = prog(f, c.in + 14, c.in + 26, EASE.inOut);
  const marked = (line: string) => {
    if (!c.mark || !line.includes(c.mark)) return line;
    const [pre, post] = line.split(c.mark);
    return (
      <>
        {pre}
        <span style={{position: 'relative', display: 'inline-block', padding: '0 0.08em'}}>
          <span style={{position: 'absolute', left: 0, top: '12%', bottom: '4%', width: `${sweep * 100}%`, background: C.yellow, borderRadius: size / 10, border: sweep > 0 ? `3px solid ${C.ink}` : undefined, boxShadow: sweep > 0 ? `0 5px 0 ${C.ink}` : undefined}} />
          <span style={{position: 'relative'}}>{c.mark}</span>
        </span>
        {post}
      </>
    );
  };
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: L.caption.top, textAlign: 'center', ...m}}>
      {lines.map((line, i) => (
        <div key={line} style={{fontFamily: DISPLAY, fontWeight: 700, fontSize: size, lineHeight: 1.08, letterSpacing: '-0.02em', color: C.ink, whiteSpace: 'nowrap', ...rise(f, c.in + i * FOLLOW, c.out)}}>{marked(line)}</div>
      ))}
    </div>
  );
};

/** The window the footage plays in: the site's 3px ink border and hard shadow. */
const Stage: React.FC<{L: Layout; children: React.ReactNode}> = ({L, children}) => {
  const f = useCurrentFrame();
  const enter = prog(f, 0, DUR.emphasised + 4, EASE.emphasised);
  const leave = prog(f, T.endIn - 6, T.endIn + 8, EASE.exit);
  const {x, y, w, h} = L.stage;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 18, border: `3px solid ${C.ink}`, boxShadow: `0 10px 0 ${C.ink}`, overflow: 'hidden', background: C.paper, opacity: enter * (1 - leave), transform: `translateY(${(1 - enter) * 60 + leave * 80}px) scale(${1 - 0.04 * leave})`, boxSizing: 'content-box', marginLeft: -3, marginTop: -3}}>
      {children}
    </div>
  );
};

const EndCard: React.FC<{L: Layout}> = ({L}) => {
  const f = useCurrentFrame();
  if (f < T.endIn) return null;
  const r = Math.hypot(L.width, L.height) * prog(f, T.endIn, T.endIn + 18, EASE.inOut); // eases in: a fast-out iris jumps in its first frame
  const icon = L.square ? 200 : 210;
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: L.width / 2 - r, top: L.height / 2 - r, width: 2 * r, height: 2 * r, borderRadius: '50%', background: C.paper}} />
      <AbsoluteFill style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
        <div style={rise(f, T.endIn + 6, undefined, 40)}>
          <Icon size={icon} />
        </div>
        <div style={{fontFamily: DISPLAY, fontWeight: 700, fontSize: 132, letterSpacing: '-0.02em', color: C.ink, marginTop: 24, lineHeight: 1.05, ...rise(f, T.endIn + 6 + FOLLOW, undefined, 40)}}>{END.name}</div>
        <div style={{fontFamily: BODY, fontSize: 52, color: C.soft, marginTop: 12, ...rise(f, T.endIn + 6 + FOLLOW * 2, undefined, 40)}}>{END.line}</div>
        <div style={{marginTop: 44, padding: '18px 40px', background: C.yellow, color: C.ink, fontFamily: BODY, fontWeight: 600, fontSize: 52, border: `3px solid ${C.ink}`, borderRadius: 14, boxShadow: `0 7px 0 ${C.ink}`, ...rise(f, T.endIn + 6 + FOLLOW * 3, undefined, 40)}}>{END.url}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Film: React.FC<{format: Format; audio?: boolean}> = ({format, audio = true}) => {
  const L = LAYOUTS[format];
  const f = useCurrentFrame();
  const ready = useFonts();
  const badge = f < T.click + 2 ? undefined : f < T.copied ? {text: '…', color: '#777'} : {text: '✓', color: '#0a7d4f'};
  return (
    <AbsoluteFill style={{background: C.blue}}>
      {audio && <Audio src={staticFile('audio/lofting.wav')} />}
      <Stage L={L}>
        <Scene beat="copy" L={L} keys={MUI.keys} world={BROWSER}>
          {() => (
            <>
              <BrowserBar width={BROWSER.w} height={BAR} url={MUI.url} badge={badge} pressed={press(f, T.click)} />
              <Pic src={MUI.page} y={BAR} w={2880} h={1800} />
              <Pic src={MUI.copied} y={BAR} w={2880} h={1800} style={{opacity: prog(f, T.copied, T.copied + 6)}} />
            </>
          )}
        </Scene>
        <Scene beat="paste" L={L} keys={PASTE.keys} world={FIGMA}>
          {() => (
            <>
              <Pic src={PASTE.empty} w={FIGMA.w} h={FIGMA.h} />
              <Pic src={PASTE.landed} w={FIGMA.w} h={FIGMA.h} style={{opacity: prog(f, T.land + 8, T.land + 14)}} />
              {f >= T.land && f < T.land + 16 && (
                <Patch src={PASTE.landed} full={FIGMA} r={PASTE.frame} style={{opacity: prog(f, T.land, T.land + 5), transform: `scale(${0.93 + 0.07 * prog(f, T.land, T.land + DUR.emphasised, EASE.emphasised)})`, boxShadow: '0 30px 80px rgba(0,0,0,0.18)'}} />
              )}
            </>
          )}
        </Scene>
        <Scene beat="layers" L={L} keys={LAYERS.keys} world={FIGMA}>
          {(v) => (
            <>
              <Pic src={LAYERS.shot} w={FIGMA.w} h={FIGMA.h} />
              {LAYERS.rows.map((r, i) => (
                <Ring key={i} r={r} s={v.s} at={T.rings[i]} out={E.layers - 10} f={f} />
              ))}
            </>
          )}
        </Scene>
        <Scene beat="edit" L={L} keys={EDIT.keys} world={FIGMA}>
          {(v) => (
            <>
              <Pic src={EDIT.shot} w={FIGMA.w} h={FIGMA.h} />
              {f >= T.type - 16 && f < T.type - 4 && <div style={{position: 'absolute', ...box(EDIT.text), background: 'rgba(13, 153, 255, 0.28)'}} />}
              {f >= T.type - 4 && <div style={{position: 'absolute', ...box(EDIT.old), background: EDIT.canvas}} />}
              {f >= T.type && (
                <Patch src={EDIT.edited} full={FIGMA} r={EDIT.typed} style={{clipPath: `inset(0 ${(1 - prog(f, T.type, T.typed, EASE.inOut)) * 100}% 0 0)`}} />
              )}
              {f >= T.type - 4 && f < T.typed + 2 && (
                <div style={{position: 'absolute', left: EDIT.typed.x + 6 + (EDIT.typed.w - 12) * prog(f, T.type, T.typed, EASE.inOut), top: EDIT.text.y + 8, width: 3 / v.s, height: EDIT.text.h - 16, background: C.ink}} />
              )}
              <Pic src={EDIT.edited} w={FIGMA.w} h={FIGMA.h} style={{opacity: prog(f, T.typed + 4, T.typed + 10)}} />
            </>
          )}
        </Scene>
        <Scene beat="site" L={L} keys={SITE.keys} world={BROWSER}>
          {() => (
            <>
              <BrowserBar width={BROWSER.w} height={BAR} url={SITE.url} badge={{text: '✓', color: '#0a7d4f'}} />
              <Pic src={SITE.page} y={BAR} w={2880} h={1800} />
              {f >= T.popup && (
                <div style={{position: 'absolute', ...box(SITE.popupAt), borderRadius: 16, overflow: 'hidden', boxShadow: '0 8px 40px rgba(0,0,0,0.28)', border: '2px solid #d9dce1', opacity: prog(f, T.popup, T.popup + 6), transformOrigin: '90% 0', transform: `scale(${0.9 + 0.1 * prog(f, T.popup, T.popup + DUR.emphasised, EASE.emphasised)})`}}>
                  <Pic src={SITE.popup} w={SITE.popupAt.w} h={SITE.popupAt.h} />
                </div>
              )}
            </>
          )}
        </Scene>
        <Scene beat="choose" L={L} keys={CHOOSE.keys} world={CHOOSER}>
          {() => (
            <>
              <div style={{position: 'absolute', left: 0, top: 0, width: CHOOSER.w, height: CHOOSER_BAR, background: '#f1f3f5', borderBottom: '2px solid #d9dce1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: BODY, fontSize: 28, color: '#3c4043'}}>{CHOOSE.title}</div>
              <Pic src={CHOOSE.shot} y={CHOOSER_BAR} w={2080} h={1560} />
              {CHOOSE.cards.map((r, i) => (
                <React.Fragment key={i}>
                  <div style={{position: 'absolute', left: r.x - 6, top: r.y - 6, width: r.w + 12, height: r.h + 12, background: C.paper}} />
                  <Patch src={CHOOSE.shot} full={{w: 2080, h: 1560}} r={{...r, y: r.y - CHOOSER_BAR}} style={{top: r.y, ...rise(f, T.cards + i * 3, undefined, 50)}} />
                </React.Fragment>
              ))}
              <Patch src={CHOOSE.shot} full={{w: 2080, h: 1560}} r={{x: 1786, y: 1456, w: 248, h: 76}} style={{top: 1456 + CHOOSER_BAR, transform: `scale(${press(f, T.copyClick)})`}} />
            </>
          )}
        </Scene>
        <Scene beat="pasted" L={L} keys={PASTED.keys} world={FIGMA}>
          {(v) => {
            const {nearCrop: c, nearAt: at} = PASTED;
            return (
              <>
                <Pic src={PASTED.shot} w={FIGMA.w} h={FIGMA.h} />
                <Ring r={PASTED.list} s={v.s} at={B.pasted + 24} out={T.near - 6} f={f} fill={0} />
                {f >= T.near && (
                  <div style={{position: 'absolute', left: at.x + c.x * at.k, top: at.y + c.y * at.k, width: c.w * at.k, height: c.h * at.k, overflow: 'hidden', opacity: prog(f, T.near + 4, T.near + 22)}}>
                    <Pic src={PASTED.near} x={-c.x * at.k} y={-c.y * at.k} w={FIGMA.w * at.k} h={FIGMA.h * at.k} />
                  </div>
                )}
              </>
            );
          }}
        </Scene>
        {f >= B.paste + 6 && f < T.land + 22 && (
          <div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', ...rise(f, B.paste + 6, T.land + 10, 30)}}>
            <Keycap label="⌘ V" down={prog(f, T.keys, T.keys + 4) * (1 - prog(f, T.keys + 6, T.keys + 12))} size={L.square ? 84 : 96} />
          </div>
        )}
        <Pointer L={L} keys={MUI.keys} world={BROWSER} path={MUI.cursor} click={T.click} hide={T.copied + 6} />
        <Pointer L={L} keys={SITE.keys} world={BROWSER} path={SITE.cursor} click={T.siteClick} hide={E.site - 8} />
        <Pointer L={L} keys={CHOOSE.keys} world={CHOOSER} path={CHOOSE.cursor} click={T.copyClick} hide={E.choose - 8} />
      </Stage>
      {ready && CAPTIONS.map((c) => <CaptionLine key={c.id} c={c} L={L} />)}
      {ready && <EndCard L={L} />}
    </AbsoluteFill>
  );
};

const box = (r: {x: number; y: number; w: number; h: number}) => ({left: r.x, top: r.y, width: r.w, height: r.h});
