// The extension's side in the tab: page.mjs's steps in the order capture.mjs runs them, with the fonts read from what the
// page loaded instead of from the network. worker.js injects it (built to capture.js) and runs before(), its mask
// screenshots, then after().
import { create } from 'fontkit';
import * as steps from '../page.mjs';
import { snapshot, snapshotHtml } from '../snapshot.mjs';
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

export async function before() {
  if (document.documentElement.dataset.captured !== undefined) throw new Error('This tab was captured already. Reload it to capture it again.');
  document.documentElement.dataset.captured = '';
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
  return { masks: steps.markMasks(), scale: devicePixelRatio };
}

// For a masked picture's screenshots: show it alone, over white or black, and say where it is. Null when it's out of view.
let alone;
export function solo([i, background]) {
  alone ??= document.head.appendChild(document.createElement('style'));
  alone.textContent = `html { background: ${background} !important; } body { background: transparent !important; } body * { visibility: hidden !important; } img[data-solo="${i}"] { visibility: visible !important; }`;
  const { left, top, width, height } = document.querySelector(`img[data-solo="${i}"]`).getBoundingClientRect();
  return left >= 0 && top >= 0 && left + width <= innerWidth && top + height <= innerHeight ? { left, top, width, height } : null;
}
export const unmask = async ([i, src]) => (alone?.remove(), (alone = null), src && (await steps.unmask([`img[data-solo="${i}"]`, src])));

export async function after(frameName) {
  alone?.remove();
  const reverted = await steps.prepare([fontNames, Intl.DateTimeFormat().resolvedOptions().locale]);
  const doc = await snapshot(frameName); // before convert(), which leaves marks on the page
  // Our finished layers, for check-native.mjs only, so a page they fail on still copies (Tailwind's home: a blend mode
  // the payload format has no name for).
  const html = await steps.convert([frameName, true]).then((r) => r.html, () => null);
  return { html, snapshot: snapshotHtml(doc), layers: doc.count, missing, reverted: [...new Set(reverted)] };
}
