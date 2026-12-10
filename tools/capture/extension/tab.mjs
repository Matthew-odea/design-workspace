// The extension's side in the tab: page.mjs's steps in the order capture.mjs runs them, with the fonts read from what the
// page loaded instead of from the network. worker.js injects it (built to capture.js) and runs before(), its mask
// screenshots, then after().
import { create } from 'fontkit';
import * as steps from '../page.mjs';
import { crop, snapshot, snapshotHtml } from '../snapshot.mjs';
import { recognise } from '../components.mjs';
import { fontFamily, ICON_FONT, iconGlyphs } from '../fonts.mjs';

// Each font file the page loaded, as capture.mjs reads them off the network: the family each names itself, by file name,
// and the icon fonts' bytes. The page's list of what it loaded leaves out fonts that another site's stylesheet asked for
// (Google Fonts), so take every @font-face rule, reading another site's stylesheet by fetching it, and keep the faces the
// page loaded. They come from the browser's cache. Fonts load with CORS, so the page's origin can read them.
async function pageFonts() {
  const rules = [];
  const read = async (sheet) => {
    let list;
    try {
      list = sheet.cssRules;
    } catch {
      try {
        const copy = new CSSStyleSheet();
        copy.replaceSync(await (await fetch(sheet.href)).text());
        list = copy.cssRules;
      } catch {
        return; // another site's stylesheet that it won't share
      }
    }
    for (const rule of list) {
      if (rule instanceof CSSImportRule && rule.styleSheet) await read(rule.styleSheet);
      const src = rule instanceof CSSFontFaceRule && /url\("?([^")]+)/.exec(rule.style.getPropertyValue('src'))?.[1];
      if (src) rules.push({ rule, url: new URL(src, sheet.href ?? location.href).href });
    }
  };
  for (const sheet of document.styleSheets) await read(sheet);
  const WEIGHTS = { '': '400', normal: '400', bold: '700' };
  const face = (family, range, weight, style) => [family.replace(/["']/g, ''), range || 'U+0-10FFFF', WEIGHTS[weight] ?? weight, style || 'normal'].join('|');
  const loaded = new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => face(f.family, f.unicodeRange, f.weight, f.style)));
  const urls = new Set(rules.filter(({ rule: { style: s } }) => loaded.has(face(s.fontFamily, s.unicodeRange, s.fontWeight, s.fontStyle))).map((r) => r.url));
  const fontNames = {};
  const iconFonts = [];
  await Promise.all([...urls].map(async (url) => {
    try {
      const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
      const font = create(bytes);
      fontNames[new URL(url).pathname.split('/').pop()] = fontFamily(font);
      if (ICON_FONT.test(font.familyName)) iconFonts.push({ familyName: font.familyName, bytes, url });
    } catch {} // a font fontkit can't read
  }));
  return { fontNames, iconFonts };
}

let fontNames;
let missing = [];

// For the worker, which grows the tab's viewport until no panel scrolls. Only panels: the snapshot takes the page's own
// scroll as it is, and growing the viewport to a long article (Wikipedia, 43,000px at 2x) ran the browser out of memory.
export const overflow = () => steps.panelOverflow();
export const viewport = () => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio });

// Pictures below the fold load once scrolled to (loading="lazy", or a script watching), and the capture takes the whole
// page, so pass down it once before anything is frozen, then wait for what started loading.
async function loadLazy() {
  for (const img of document.images) if (img.loading === 'lazy') img.loading = 'eager';
  const step = innerHeight * 0.9;
  for (let y = 0, i = 0; y < document.documentElement.scrollHeight && i < 60; y += step, i++) {
    scrollTo({ top: y, behavior: 'instant' });
    await new Promise((r) => setTimeout(r, 120));
  }
  scrollTo({ top: 0, behavior: 'instant' });
  await Promise.all([...document.images].filter((img) => !img.complete).map((img) => new Promise((r) => {
    img.addEventListener('load', r, { once: true });
    img.addEventListener('error', r, { once: true });
    setTimeout(r, 3000);
  })));
}

// A capture rewrites the page, so a second one would copy the rewritten page.
export function fresh() {
  if (document.documentElement.dataset.captured !== undefined) throw new Error('This tab was captured already. Reload it to capture it again.');
}

export async function before() {
  document.documentElement.dataset.captured = '';
  await loadLazy();
  steps.scrollToTop();
  steps.freeze();
  steps.liftDialogs();
  let iconFonts;
  ({ fontNames, iconFonts } = await pageFonts());
  const { wanted, embedded, files } = steps.findIcons(ICON_FONT.source);
  for (const { familyName, data } of embedded) iconFonts.push({ familyName, bytes: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)) });
  missing = steps.placeIcons(iconGlyphs(wanted, iconFonts, files));
  steps.bakeDashes();
  await steps.bakeImageFilters();
  return { masks: steps.markMasks() };
}

// A picture of the window, laid over it while the capture scrolls down the page, grows it and rewrites it, so the view
// doesn't move. In the browser's top layer, above the page's own dialogs, and outside the body, which the masked
// pictures' screenshots hide. snapshot.mjs leaves it out.
let cover;
let was;
const pill = (text) => {
  const el = document.createElement('div');
  el.textContent = text;
  el.style.cssText = 'all: initial; position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); max-width: min(480px, calc(100vw - 32px)); padding: 10px 16px; border-radius: 8px; background: #1f1f1f; color: #fff; font: 13px/1.45 system-ui, sans-serif; white-space: pre-line; box-shadow: 0 4px 16px rgb(0 0 0 / 0.3); z-index: 2147483647;';
  return el;
};
const onTop = (el) => {
  el.dataset.captureCover = '';
  el.setAttribute('popover', 'manual');
  document.documentElement.append(el);
  el.showPopover?.();
  return el;
};
export async function coverUp(jpeg) {
  was = [scrollX, scrollY, [...document.querySelectorAll('*')].filter((el) => el.scrollTop || el.scrollLeft).map((el) => [el, el.scrollLeft, el.scrollTop])];
  const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(jpeg), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }));
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [picture.width, picture.height];
  canvas.getContext('2d').drawImage(picture, 0, 0);
  canvas.style.cssText = `all: initial; display: block; width: ${innerWidth}px; height: ${innerHeight}px;`;
  cover = document.createElement('div');
  cover.style.cssText = `all: initial; position: fixed; inset: 0 auto auto 0; z-index: 2147483647; width: ${innerWidth}px; height: ${innerHeight}px; overflow: hidden; cursor: progress;`;
  cover.append(canvas, pill('Capturing this page for Figma…'));
  cover.addEventListener('click', () => cover?.remove()); // a way out, should the worker never come back to lift it
  onTop(cover);
}
// Back where the reader was, once the worker has put the viewport back. The page stays rewritten under it.
export function uncover() {
  alone?.remove(); // a failure part way through the masked pictures leaves the page hidden
  alone = null;
  if (!was) return;
  const [x, y, panels] = was;
  for (const [el, left, top] of panels) el.scrollTo({ left, top, behavior: 'instant' });
  scrollTo({ left: x, top: y, behavior: 'instant' });
  cover?.remove();
  [cover, was] = [null, null];
}
// What happened, over the page for a few seconds or until clicked: the toolbar badge is easy to miss.
export function notice(text) {
  const el = onTop(pill(text));
  el.style.cursor = 'pointer';
  el.addEventListener('click', () => el.remove());
  setTimeout(() => el.remove(), 10000);
}

// For a masked picture's screenshots: show it alone, over white or black, and say where it is on the page. Null when it
// has no size.
let alone;
export function solo([i, background]) {
  alone ??= document.head.appendChild(document.createElement('style'));
  const { left, top, width, height } = document.querySelector(`[data-solo="${i}"]`).getBoundingClientRect();
  // The screenshot draws the cover too where the picture is under it, so hide it for that one.
  const under = cover && top + scrollY < cover.offsetHeight;
  alone.textContent = `html { background: ${background} !important; } body { background: transparent !important; } body * { visibility: hidden !important; } [data-solo="${i}"] { visibility: visible !important; }${under ? ' [data-capture-cover], [data-capture-cover] * { visibility: hidden !important; }' : ''}`;
  // Where it is on the page: the worker screenshots just that box, wherever it is.
  return width && height ? { x: left + scrollX, y: top + scrollY, width, height } : null;
}
export const unmask = async ([i, src]) => (alone?.remove(), (alone = null), src && (await steps.unmask([`[data-solo="${i}"]`, src])));

// "Copy part of the page": the reader points at a part of the page and clicks it, before the capture starts. ↑ picks the
// box around it, ↓ goes back, Esc cancels, and so does waiting 5 minutes. False when cancelled. The page sees none of
// the clicks or keys meanwhile.
let picked = null;
export function pick() {
  return new Promise((done) => {
    const box = onTop(document.createElement('div'));
    box.style.cssText = 'all: initial; position: fixed; display: none; pointer-events: none; box-sizing: border-box; border: 2px solid #0d99ff; background: rgb(13 153 255 / 0.12); z-index: 2147483647;';
    const help = onTop(pill('Click the part of the page to copy.\n↑ picks the box around it, ↓ goes back, Esc cancels.'));
    help.style.pointerEvents = 'none';
    let at = null;
    const trail = [];
    const show = (el) => {
      at = el;
      const r = el.getBoundingClientRect();
      Object.assign(box.style, { display: 'block', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    };
    const swallow = (e) => (e.preventDefault(), e.stopImmediatePropagation());
    const on = {
      mousemove: (e) => {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        if (el && el !== at && !el.closest('[data-capture-cover]')) (trail.length = 0), show(el);
      },
      click: (e) => (swallow(e), at && end(at)),
      keydown: (e) => {
        if (!['Escape', 'ArrowUp', 'ArrowDown', 'Enter'].includes(e.key)) return;
        swallow(e);
        if (e.key === 'Escape') end(null);
        if (e.key === 'Enter' && at) end(at);
        if (e.key === 'ArrowUp' && at?.parentElement) trail.push(at), show(at.parentElement);
        if (e.key === 'ArrowDown' && trail.length) show(trail.pop());
      },
      scroll: () => at && show(at),
    };
    for (const type of ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'dblclick', 'contextmenu', 'keyup', 'keypress']) on[type] = swallow;
    const quit = setTimeout(() => end(null), 5 * 60 * 1000);
    function end(el) {
      clearTimeout(quit);
      for (const [type, f] of Object.entries(on)) removeEventListener(type, f, true);
      box.remove();
      help.remove();
      picked = el;
      done(!!el);
    }
    for (const [type, f] of Object.entries(on)) addEventListener(type, f, true);
  });
}

// layers: also our finished layers, of the window (true, for check-native.mjs) or of the whole page ('page', to carry a
// library's instances). tag: mark the library's components in the snapshot for Figma's own swap.
export async function after([frameName, layers, library, tag = true]) {
  alone?.remove();
  const reverted = await steps.prepare([fontNames, Intl.DateTimeFormat().resolvedOptions().locale]);
  steps.scrollToTop(); // the masked pictures' screenshots scrolled the page
  const doc = await snapshot(frameName, given, library, tag); // before convert(), which leaves marks on the page
  if (picked) crop(doc, picked);
  // Our finished layers: for check-native.mjs, and to carry a library's instances, which only they can (Figma's desktop
  // app takes them only once the helper strips Chrome's label). They fetch fonts from Fontsource. A page they fail on
  // still copies the snapshot (Tailwind's home: a blend mode the payload has no name for).
  const ours = layers && !picked ? await steps.convert([frameName, layers !== 'page']).catch(() => null) : null;
  return { html: ours?.html ?? null, instances: ours?.instances ?? [], snapshot: snapshotHtml(doc), unfetched: doc.unfetched, components: doc.components, layers: doc.count, missing, reverted: [...new Set(reverted)] };
}

// The UI-library components on the page ("Button", "Chip"), for the worker to find a Figma library that has them.
export const componentNames = () => [...new Set([...document.querySelectorAll('*')].map((el) => recognise(el)?.name).filter(Boolean))];

// The UI libraries the page is built with ("MUI"), for the worker's anonymous count.
export const kits = () => [...new Set([...document.querySelectorAll('*')].map((el) => recognise(el)?.library).filter(Boolean))];

// Pictures from other sites, for the worker to read from the browser's cache and give back for the snapshot: some won't
// let the page read them (no CORS header). Not tried first: a refused fetch drops the picture from the cache.
export function otherSites() {
  const urls = new Set([...document.images].map((img) => img.currentSrc));
  for (const el of document.querySelectorAll('*')) for (const [, url] of getComputedStyle(el).backgroundImage.matchAll(/url\("?([^")]+)"?\)/g)) urls.add(new URL(url, location.href).href);
  return [...urls].filter((url) => /^https?:/.test(url) && new URL(url).origin !== location.origin);
}
let given = {};
export const give = (blobs) => void (given = blobs);
