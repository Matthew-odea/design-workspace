import {Key, Rect} from './camera';
import {B, E, T} from './timeline';

/**
 * The footage (public/footage, made by scripts/footage.mjs and scripts/figma-shots.mjs) and, for each beat, where the
 * camera looks. Every rect is in that footage's own pixels: the browser shots are 1440x900 pages at 2x under a drawn
 * toolbar, the Figma shots 1600x1000 at 2x. `read` on a key is the height, in footage pixels, of the text the viewer
 * should be able to read there: the tests check it stays big enough on screen.
 */
export const BAR = 120; // the drawn browser toolbar, above a 2880x1800 page
export const BROWSER = {w: 2880, h: 1800 + BAR};
export const FIGMA = {w: 3200, h: 2000};
export const CHOOSER_BAR = 80;
export const CHOOSER = {w: 2080, h: 1560 + CHOOSER_BAR};

const FULL_B: Rect = {x: 0, y: 0, ...BROWSER};
const FULL_F: Rect = {x: 0, y: 0, ...FIGMA};

/** The toolbar button, in browser footage. */
export const BUTTON = {x: BROWSER.w - 90, y: BAR / 2};

export const MUI = {
  page: 'footage/mui-page.jpg',
  copied: 'footage/mui-copied.jpg',
  url: 'mui.com/material-ui/getting-started/templates/dashboard/',
  /** The extension's own "Copied" notice on the page (tab.mjs notice()). */
  notice: {x: 1042, y: 1636 + BAR, w: 793, h: 113},
  keys: [
    {f: B.copy, r: {x: 0, y: 0, w: 2880, h: 1440}, sq: {x: 260, y: 0, w: 2360, h: 1920}},
    {f: B.copy + 50, r: {x: 1360, y: 0, w: 1520, h: 940}, sq: {x: 1780, y: 0, w: 1100, h: 960}},
    {f: B.copy + 56, r: {x: 1400, y: 0, w: 1480, h: 920}, sq: {x: 1800, y: 0, w: 1080, h: 940}},
    {f: B.copy + 100, r: {x: 600, y: 420, w: 2100, h: 1320}, sq: {x: 700, y: 400, w: 1700, h: 1400}},
    {f: B.copy + 138, r: {x: 740, y: 1330, w: 1400, h: 590}, sq: {x: 900, y: 1300, w: 1080, h: 620}, read: 30},
    {f: E.copy, r: {x: 790, y: 1360, w: 1300, h: 560}, sq: {x: 940, y: 1320, w: 1000, h: 600}},
  ] satisfies Key[],
  cursor: [
    {f: B.copy + 8, x: 1500, y: 1000},
    {f: T.click - 3, x: BUTTON.x, y: BUTTON.y + 6},
  ],
};

export const PASTE = {
  empty: 'footage/fig-empty.jpg',
  landed: 'footage/fig-landed.jpg',
  /** The pasted frame, as it sits on the canvas in fig-landed. */
  frame: {x: 962, y: 74, w: 1386, h: 1730},
  keys: [
    {f: B.paste, r: FULL_F},
    {f: T.land, r: {x: 300, y: 0, w: 2700, h: 2000}},
    {f: B.paste + 70, r: {x: 720, y: 30, w: 1950, h: 1800}},
    {f: E.paste, r: {x: 760, y: 50, w: 1880, h: 1740}},
  ] satisfies Key[],
};

export const LAYERS = {
  shot: 'footage/fig-layers.jpg',
  /** Rows of the layers panel to ring, one after another: Paper, Card, Button / contained. */
  rows: [
    {x: 212, y: 704, w: 390, h: 54},
    {x: 362, y: 1087, w: 126, h: 54},
    {x: 412, y: 1152, w: 470, h: 54},
  ],
  keys: [
    {f: B.layers, r: {x: 500, y: 200, w: 2300, h: 1600}, sq: {x: 300, y: 300, w: 1800, h: 1600}},
    {f: B.layers + 44, r: {x: 60, y: 560, w: 1740, h: 1000}, sq: {x: 90, y: 540, w: 1080, h: 1000}, read: 30},
    {f: E.layers, r: {x: 90, y: 600, w: 1640, h: 940}, sq: {x: 110, y: 580, w: 1020, h: 940}, read: 30},
  ] satisfies Key[],
};

export const EDIT = {
  shot: 'footage/fig-text.jpg',
  edited: 'footage/fig-edited.jpg',
  /** "Overview" with its selection box and handles, and where "Edited in Figma" lands. */
  old: {x: 1674, y: 888, w: 300, h: 196},
  text: {x: 1690, y: 935, w: 252, h: 90},
  typed: {x: 1684, y: 928, w: 416, h: 100},
  canvas: '#fcfcfc',
  keys: [
    {f: B.edit, r: {x: 700, y: 300, w: 2400, h: 1500}},
    {f: T.type - 8, r: {x: 1180, y: 620, w: 1560, h: 880}, sq: {x: 1340, y: 560, w: 1100, h: 940}, read: 54},
    {f: E.edit, r: {x: 1240, y: 660, w: 1440, h: 800}, sq: {x: 1380, y: 600, w: 1020, h: 880}, read: 54},
  ] satisfies Key[],
};

export const SITE = {
  page: 'footage/tw-page.jpg',
  url: 'tailwindcss.com',
  popup: 'footage/popup.png',
  /** The pop-up (status.html, 352px wide at 2x) hangs under the toolbar button. */
  popupAt: {x: BROWSER.w - 24 - 704, y: BAR + 4, w: 704, h: 452},
  keys: [
    {f: B.site, r: {x: 500, y: 0, w: 2380, h: 1400}, sq: {x: 800, y: 0, w: 2080, h: 1700}},
    {f: T.popup, r: {x: 560, y: 0, w: 2320, h: 1360}, sq: {x: 840, y: 0, w: 2040, h: 1660}},
    {f: B.site + 74, r: {x: 1620, y: 0, w: 1260, h: 760}, sq: {x: 1900, y: 0, w: 980, h: 840}, read: 26},
    {f: E.site, r: {x: 1680, y: 20, w: 1180, h: 710}, sq: {x: 1920, y: 20, w: 940, h: 800}, read: 26},
  ] satisfies Key[],
  cursor: [
    {f: B.site + 26, x: 1700, y: 1100},
    {f: T.siteClick - 3, x: BROWSER.w - 24 - 704 + 180, y: BAR + 4 + 395},
  ],
};

export const CHOOSE = {
  shot: 'footage/chooser.jpg',
  title: 'Copy pages from tailwindcss.com · Lofting',
  /** The eight cards in the chooser, which rise in one after another. */
  cards: [0, 1].flatMap((row) => [48, 552, 1056, 1560].map((x) => ({x, y: 306 + row * 454 + CHOOSER_BAR, w: 474, h: 426}))),
  button: {x: 1910, y: 1494 + CHOOSER_BAR},
  keys: [
    {f: B.choose, r: {x: 0, y: 0, ...CHOOSER}},
    {f: B.choose + 36, r: {x: 0, y: 300, w: 2080, h: 1080}, sq: {x: 560, y: 360, w: 1400, h: 1100}, read: 32},
    {f: B.choose + 46, r: {x: 0, y: 320, w: 2080, h: 1060}, sq: {x: 600, y: 380, w: 1340, h: 1060}, read: 32},
    {f: T.copyClick - 4, r: {x: 580, y: 760, w: 1500, h: 880}, sq: {x: 900, y: 700, w: 1180, h: 940}},
    {f: E.choose, r: {x: 640, y: 790, w: 1420, h: 840}, sq: {x: 940, y: 720, w: 1120, h: 900}},
  ] satisfies Key[],
  cursor: [
    {f: B.choose + 40, x: 1200, y: 700},
    {f: T.copyClick - 3, x: 1910, y: 1494 + CHOOSER_BAR},
  ],
};

export const PASTED = {
  shot: 'footage/fig-site.jpg',
  near: 'footage/fig-site-near.jpg',
  /** The layers panel's rows, one a page, named by address. */
  list: {x: 136, y: 578, w: 740, h: 580},
  /**
   * fig-site-near is the same canvas at 11% instead of 6%: its canvas, from x 1100, drawn 1.8 times smaller at (269, 43)
   * lines up with fig-site, so it can fade in as the camera closes on the tops of the pages.
   */
  nearCrop: {x: 1100, y: 0, w: 1616, h: 2000},
  nearAt: {x: 269, y: 43, k: 1 / 1.8},
  keys: [
    {f: B.pasted, r: FULL_F},
    {f: B.pasted + 40, r: {x: 100, y: 420, w: 2400, h: 900}, sq: {x: 110, y: 470, w: 1300, h: 800}, read: 30},
    {f: T.near - 4, r: {x: 110, y: 440, w: 2300, h: 860}, sq: {x: 120, y: 480, w: 1240, h: 780}, read: 30},
    // Inside the sharp overlay only, which spans x 880 to 1778 here.
    {f: B.pasted + 102, r: {x: 886, y: 44, w: 890, h: 458}, sq: {x: 886, y: 44, w: 890, h: 725}},
    {f: E.pasted, r: {x: 900, y: 50, w: 860, h: 443}, sq: {x: 900, y: 50, w: 860, h: 700}},
  ] satisfies Key[],
};
