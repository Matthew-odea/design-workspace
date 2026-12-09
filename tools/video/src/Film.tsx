import {fitText} from '@remotion/layout-utils';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame} from 'remotion';
import {fit, rectAt, Shot} from './camera';
import {DISPLAY, BODY, fontsReady} from './fonts';
import {BAR, BROWSER, BUTTON, CHOOSE, CHOOSER, CHOOSER_BAR, CLI, EDIT, FIGMA, LAYERS, MUI, PASTE, PASTED, SITE} from './footage';
import {Format, LAYOUTS, Layout} from './layouts';
import {B, BeatId, bgAt, CAPTIONS, Caption, E, END, INTRO, POINTS, T} from './timeline';
import {C, DUR, EASE, FOLLOW} from './tokens';
import {BrowserBar, Cursor, Icon, Keycap, Patch, Pic, press, prog, rise} from './ui';

/**
 * Lofting's demo film. The selling points first, then one window of real footage per beat on the site's colours, a
 * caption above it, and an end card. The camera holds still in each shot and cuts on the beat; the motion is the
 * pointer, the UI and the words. Every pixel is a function of the frame: no state, no CSS transitions.
 */

export const MONO = 'Menlo, "SF Mono", Consolas, monospace';

export const useFonts = () => {
  const [ready, setReady] = useState(false);
  useEffect(() => void fontsReady.then(() => setReady(true)), []);
  return ready;
};

type World = {w: number; h: number};

/** One beat's footage, from its cut to the next: the camera holds still on each shot (src/camera.ts). */
const Scene: React.FC<{beat: BeatId; L: Layout; shots: readonly Shot[]; world: World; bg?: string; children: (s: number, f: number) => React.ReactNode}> = ({beat, L, shots, world, bg = C.paper, children}) => {
  const f = useCurrentFrame();
  if (f < B[beat] || f >= E[beat]) return null;
  const v = fit(rectAt(shots, f, L.square), L.stage, world);
  return (
    <AbsoluteFill style={{background: bg}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: world.w, height: world.h, transformOrigin: '0 0', transform: `translate(${v.tx}px, ${v.ty}px) scale(${v.s})`}}>{children(v.s, f)}</div>
    </AbsoluteFill>
  );
};

/** The pointer: eases between two places in footage pixels, drawn at a steady size on screen. */
const Pointer: React.FC<{L: Layout; shots: readonly Shot[]; world: World; path: readonly {f: number; x: number; y: number}[]; click: number; hide: number}> = ({L, shots, world, path, click, hide}) => {
  const f = useCurrentFrame();
  const [a, b] = path;
  if (f < a.f || f > hide + DUR.exit) return null;
  const v = fit(rectAt(shots, f, L.square), L.stage, world);
  const p = prog(f, a.f, b.f, EASE.inOut);
  const x = a.x + (b.x - a.x) * p;
  const y = a.y + (b.y - a.y) * p;
  const opacity = prog(f, a.f, a.f + 5) * (1 - prog(f, hide, hide + DUR.exit));
  return <Cursor x={v.tx + x * v.s} y={v.ty + y * v.s} opacity={opacity} scale={press(f, click)} ring={f >= click ? prog(f, click, click + 14, EASE.emphasised) : 0} />;
};

/** A yellow ring over part of the footage, after the site's .ring, a steady 4px on screen. */
const Ring: React.FC<{r: {x: number; y: number; w: number; h: number}; s: number; at: number; out?: number; f: number; fill?: number}> = ({r, s, at, out = Infinity, f, fill = 0.38}) => {
  if (f < at) return null;
  const p = prog(f, at, at + DUR.emphasised, EASE.emphasised);
  const pad = 8 / s;
  return (
    <div style={{position: 'absolute', left: r.x - pad, top: r.y - pad, width: r.w + 2 * pad, height: r.h + 2 * pad, border: `${4 / s}px solid ${C.ink}`, borderRadius: 10 / s, background: `rgba(255, 201, 60, ${fill})`, opacity: p * (out === Infinity ? 1 : 1 - prog(f, out, out + DUR.exit)), transform: `scale(${1.08 - 0.08 * p})`}} />
  );
};

export const fitSize = (lines: string[], width: number, max: number) =>
  Math.min(max, ...lines.map((text) => fitText({text, withinWidth: width, fontFamily: DISPLAY, fontWeight: '700', letterSpacing: '-0.02em', validateFontIsLoaded: true}).fontSize));

const CaptionLine: React.FC<{c: Caption; L: Layout}> = ({c, L}) => {
  const f = useCurrentFrame();
  if (f < c.in || f > c.out + DUR.exit) return null;
  const lines = L.square ? c.square : [c.wide];
  const size = fitSize(lines, L.caption.measure, L.caption.size);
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
    <div style={{position: 'absolute', left: 0, right: 0, top: L.caption.top, textAlign: 'center'}}>
      {lines.map((line, i) => (
        <div key={line} style={{fontFamily: DISPLAY, fontWeight: 700, fontSize: size, lineHeight: 1.08, letterSpacing: '-0.02em', color: C.ink, whiteSpace: 'nowrap', ...rise(f, c.in + i * FOLLOW, c.out)}}>{marked(line)}</div>
      ))}
    </div>
  );
};

/** The window the footage plays in: the site's 3px ink border and hard shadow. Slides up after the intro; `fixed` (the how-to) shows it as is. */
const Stage: React.FC<{L: Layout; fixed?: boolean; children: React.ReactNode}> = ({L, fixed, children}) => {
  const f = useCurrentFrame();
  if (!fixed && (f < B.copy || f >= B.end)) return null;
  const enter = fixed ? 1 : prog(f, B.copy, B.copy + DUR.emphasised, EASE.emphasised);
  const {x, y, w, h} = L.stage;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 18, border: `3px solid ${C.ink}`, boxShadow: `0 10px 0 ${C.ink}`, overflow: 'hidden', background: C.paper, transform: `translateY(${(1 - enter) * 50}px)`, boxSizing: 'content-box', marginLeft: -3, marginTop: -3}}>
      {children}
    </div>
  );
};

/** The opening: the name, one line, then the selling points, one a beat. */
const Intro: React.FC<{L: Layout}> = ({L}) => {
  const f = useCurrentFrame();
  if (f >= INTRO.out + DUR.exit + 1) return null;
  const size = fitSize([...POINTS], L.square ? 900 : 1500, L.square ? 92 : 108);
  return (
    <AbsoluteFill style={{display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: L.square ? 70 : 64}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 22, ...rise(f, INTRO.head, INTRO.out, 30)}}>
        <Icon size={L.square ? 84 : 92} />
        <div style={{fontFamily: DISPLAY, fontWeight: 700, fontSize: L.square ? 84 : 92, letterSpacing: '-0.02em', color: C.ink, lineHeight: 1}}>Lofting</div>
      </div>
      <div style={{fontFamily: BODY, fontWeight: 600, fontSize: L.square ? 40 : 44, color: C.ink, marginTop: 14, ...rise(f, INTRO.head + FOLLOW, INTRO.out, 30)}}>{INTRO.line}</div>
      <div style={{marginTop: L.square ? 44 : 40, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
        {POINTS.map((p, i) => {
          const at = INTRO.points[i];
          const pop = prog(f, at, at + DUR.emphasised, EASE.emphasised);
          const {transform, opacity} = rise(f, at, INTRO.out, 40);
          return (
            <div key={p} style={{fontFamily: DISPLAY, fontWeight: 700, fontSize: size, lineHeight: 1.12, letterSpacing: '-0.02em', color: C.ink, whiteSpace: 'nowrap', opacity, transform: `${transform} scale(${f < at ? 0.9 : 0.9 + 0.1 * pop})`}}>
              {p}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** The terminal beat: the real command and its real output (src/footage.ts, CLI), typed and printed on the beat. */
const Terminal: React.FC<{L: Layout}> = ({L}) => {
  const f = useCurrentFrame();
  if (f < B.cli || f >= E.cli) return null;
  const size = L.square ? 25 : 30;
  const cmd = `npx lofting ${CLI.url}`;
  const typed = (text: string, from: number, to: number) => text.slice(0, Math.round(text.length * prog(f, from, to, (t) => t)));
  const caret = Math.floor((f - B.cli) / 8) % 2 === 0;
  const lines: React.ReactNode[] = [];
  const prompt = (text: string, key: string, active: boolean) => (
    <div key={key}>
      <span style={{color: C.green}}>$ </span>
      <span style={{color: '#ffffff'}}>{text}</span>
      {active && <span style={{display: 'inline-block', width: '0.6em', height: '1.1em', verticalAlign: 'text-bottom', background: caret ? '#ffffff' : 'transparent'}} />}
    </div>
  );
  lines.push(prompt(typed(cmd, B.cli + 2, T.enter - 2), 'cmd', f < T.enter));
  CLI.out.forEach((o, i) => f >= T.out[i] && lines.push(<div key={i} style={{color: i === CLI.out.length - 1 ? C.yellow : '#d6d9de', opacity: prog(f, T.out[i], T.out[i] + 3)}}>{o}</div>));
  if (f >= T.mcp) lines.push(prompt(typed('npx lofting mcp', T.mcp, T.mcp + 14), 'mcp', true));
  return (
    <AbsoluteFill style={{background: C.ink, fontFamily: MONO, fontSize: size, lineHeight: 1.45}}>
      <div style={{height: 54, background: '#2a2d33', display: 'flex', alignItems: 'center', gap: 14, paddingLeft: 24}}>
        {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
          <div key={c} style={{width: 18, height: 18, borderRadius: 9, background: c}} />
        ))}
      </div>
      <div style={{padding: L.square ? '26px 30px' : '34px 44px', display: 'flex', flexDirection: 'column', gap: size * 0.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>{lines}</div>
    </AbsoluteFill>
  );
};

/** The end card's chip and button, the site's chunky style; the how-to's store card uses them too. */
export const endStyles = (L: Layout): {chip: React.CSSProperties; button: React.CSSProperties} => ({
  chip: {padding: L.square ? '10px 22px' : '12px 26px', background: C.paper, color: C.ink, fontFamily: BODY, fontWeight: 600, fontSize: L.square ? 34 : 38, border: `3px solid ${C.ink}`, borderRadius: 999, boxShadow: `0 5px 0 ${C.ink}`, whiteSpace: 'nowrap'},
  button: {padding: '16px 36px', color: C.ink, fontWeight: 600, fontSize: L.square ? 46 : 50, border: `3px solid ${C.ink}`, borderRadius: 14, boxShadow: `0 7px 0 ${C.ink}`, whiteSpace: 'nowrap'},
});

export const EndCard: React.FC<{L: Layout}> = ({L}) => {
  const f = useCurrentFrame();
  if (f < T.endIn) return null;
  const at = (i: number) => T.endIn + i * 3;
  const {chip, button} = endStyles(L);
  return (
    <AbsoluteFill style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 26, ...rise(f, at(0), undefined, 40)}}>
        <Icon size={L.square ? 120 : 132} />
        <div style={{fontFamily: DISPLAY, fontWeight: 700, fontSize: L.square ? 120 : 132, letterSpacing: '-0.02em', color: C.ink, lineHeight: 1}}>{END.name}</div>
      </div>
      <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: L.square ? 16 : 18, maxWidth: L.square ? 940 : 1800, marginTop: L.square ? 48 : 56}}>
        {POINTS.map((p, i) => (
          <div key={p} style={{...chip, ...rise(f, at(1 + i), undefined, 30)}}>{p.replace(/\.$/, '')}</div>
        ))}
      </div>
      <div style={{display: 'flex', gap: 28, marginTop: L.square ? 52 : 60}}>
        <div style={{...button, background: C.yellow, fontFamily: BODY, ...rise(f, at(5), undefined, 30)}}>{END.url}</div>
        <div style={{...button, background: C.paper, fontFamily: MONO, fontSize: L.square ? 40 : 44, ...rise(f, at(6), undefined, 30)}}>{END.npx}</div>
      </div>
    </AbsoluteFill>
  );
};

/**
 * `footage` draws only the window and what plays in it, on a clear background, with no intro, captions or end card:
 * the how-to (src/HowTo.tsx) plays and holds stretches of it in its own `layout`.
 */
export const Film: React.FC<{format: Format; audio?: boolean; footage?: boolean; layout?: Layout}> = ({format, audio = true, footage = false, layout}) => {
  const L = layout ?? LAYOUTS[format];
  const f = useCurrentFrame();
  const ready = useFonts();
  const badge = f < T.click + 2 ? undefined : f < T.copied - 5 ? {text: '…', color: '#777'} : {text: '✓', color: '#0a7d4f'};
  const box = (r: {x: number; y: number; w: number; h: number}) => ({left: r.x, top: r.y, width: r.w, height: r.h});
  return (
    <AbsoluteFill style={{background: footage ? undefined : bgAt(f)}}>
      {audio && <Audio src={staticFile('audio/lofting.wav')} />}
      <Stage L={L} fixed={footage}>
        <Scene beat="copy" L={L} shots={MUI.shots} world={BROWSER}>
          {(s) => (
            <>
              <BrowserBar width={BROWSER.w} height={BAR} url={MUI.url} badge={badge} pressed={press(f, T.click)} />
              <Pic src={MUI.page} y={BAR} w={2880} h={1800} />
              <Ring r={MUI.done} s={s} at={T.doneRing} f={f} fill={0} />
            </>
          )}
        </Scene>
        <Scene beat="paste" L={L} shots={PASTE.shots} world={FIGMA}>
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
        <Scene beat="layers" L={L} shots={LAYERS.shots} world={FIGMA}>
          {(s) => (
            <>
              <Pic src={LAYERS.shot} w={FIGMA.w} h={FIGMA.h} />
              {LAYERS.rows.map((r, i) => (
                <Ring key={i} r={r} s={s} at={T.rings[i]} f={f} />
              ))}
            </>
          )}
        </Scene>
        <Scene beat="edit" L={L} shots={EDIT.shots} world={FIGMA}>
          {(s) => (
            <>
              <Pic src={EDIT.shot} w={FIGMA.w} h={FIGMA.h} />
              {f >= T.select && f < T.type - 4 && <div style={{position: 'absolute', ...box(EDIT.text), background: 'rgba(13, 153, 255, 0.28)'}} />}
              {f >= T.type - 4 && <div style={{position: 'absolute', ...box(EDIT.old), background: EDIT.canvas}} />}
              {f >= T.type && <Patch src={EDIT.edited} full={FIGMA} r={EDIT.typed} style={{clipPath: `inset(0 ${(1 - prog(f, T.type, T.typed, (t) => t)) * 100}% 0 0)`}} />}
              {f >= T.type - 4 && f < T.typed + 2 && (
                <div style={{position: 'absolute', left: EDIT.typed.x + 6 + (EDIT.typed.w - 12) * prog(f, T.type, T.typed, (t) => t), top: EDIT.text.y + 8, width: 3 / s, height: EDIT.text.h - 16, background: C.ink}} />
              )}
              <Pic src={EDIT.edited} w={FIGMA.w} h={FIGMA.h} style={{opacity: prog(f, T.typed + 4, T.typed + 10)}} />
            </>
          )}
        </Scene>
        <Scene beat="site" L={L} shots={SITE.shots} world={BROWSER}>
          {() => (
            <>
              <BrowserBar width={BROWSER.w} height={BAR} url={SITE.url} badge={{text: '✓', color: '#0a7d4f'}} />
              <Pic src={SITE.page} y={BAR} w={2880} h={1800} />
              {f >= T.popup && (
                <div style={{position: 'absolute', ...box(SITE.popupAt), borderRadius: 16, overflow: 'hidden', boxShadow: '0 8px 40px rgba(0,0,0,0.28)', border: '2px solid #d9dce1', opacity: prog(f, T.popup, T.popup + 5), transformOrigin: '90% 0', transform: `scale(${0.9 + 0.1 * prog(f, T.popup, T.popup + DUR.emphasised, EASE.emphasised)})`}}>
                  <Pic src={SITE.popup} w={SITE.popupAt.w} h={SITE.popupAt.h} />
                </div>
              )}
            </>
          )}
        </Scene>
        <Scene beat="choose" L={L} shots={CHOOSE.shots} world={CHOOSER}>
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
        <Scene beat="pasted" L={L} shots={PASTED.shots} world={FIGMA}>
          {(s) =>
            f < T.near ? (
              <>
                <Pic src={PASTED.shot} w={FIGMA.w} h={FIGMA.h} />
                <Ring r={PASTED.list} s={s} at={T.listRing} f={f} fill={0} />
              </>
            ) : (
              <>
                <Pic src={PASTED.near} w={FIGMA.w} h={FIGMA.h} />
                {PASTED.tops.map((r, i) => (
                  <Ring key={i} r={r} s={s} at={T.near + 4 + i * 5} f={f} fill={0} />
                ))}
              </>
            )
          }
        </Scene>
        {ready && <Terminal L={L} />}
        {f >= B.paste + 3 && f < T.land + 16 && (
          <div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', ...rise(f, B.paste + 3, T.land + 8, 30)}}>
            <Keycap label="⌘ V" down={prog(f, T.keys, T.keys + 4) * (1 - prog(f, T.keys + 6, T.keys + 12))} size={L.square ? 84 : 96} />
          </div>
        )}
        <Pointer L={L} shots={MUI.shots} world={BROWSER} path={MUI.cursor} click={T.click} hide={T.copied - DUR.exit - 1} />
        <Pointer L={L} shots={SITE.shots} world={BROWSER} path={SITE.cursor} click={T.siteClick} hide={E.site - 8} />
        <Pointer L={L} shots={CHOOSE.shots} world={CHOOSER} path={CHOOSE.cursor} click={T.copyClick} hide={E.choose - 8} />
      </Stage>
      {ready && !footage && <Intro L={L} />}
      {ready && !footage && CAPTIONS.map((c) => <CaptionLine key={c.id} c={c} L={L} />)}
      {ready && !footage && <EndCard L={L} />}
    </AbsoluteFill>
  );
};
