import {Rect, Shot} from './camera';
import {B, E, T} from './timeline';

/**
 * The footage (public/footage, made by scripts/footage.mjs and scripts/figma-shots.mjs) and, for each beat, its shots.
 * Every rect is in that footage's own pixels: the browser shots are 1440x900 pages at 2x under a drawn toolbar, the
 * Figma shots 1600x1000 at 2x. The camera holds still in each shot and cuts on a beat to the next (src/camera.ts).
 */
export const BAR = 120; // the drawn browser toolbar, above a 2880x1800 page
export const BROWSER = {w: 2880, h: 1800 + BAR};
export const FIGMA = {w: 3200, h: 2000};
export const CHOOSER_BAR = 80;
export const CHOOSER = {w: 2080, h: 1560 + CHOOSER_BAR};

const WIDE_B: Rect = {x: 0, y: 0, w: 2880, h: 1483};

/** The toolbar button, in browser footage. */
export const BUTTON = {x: BROWSER.w - 90, y: BAR / 2};

export const MUI = {
  page: 'footage/mui-page.jpg',
  url: 'mui.com/material-ui/getting-started/templates/dashboard/',
  /** The toolbar button and its badge, ringed once the copy is done. */
  done: {x: 2740, y: 14, w: 116, h: 96},
  shots: [
    {f: B.copy, r: WIDE_B, sq: {x: 1200, y: 0, w: 1680, h: 1368}},
    // Up close on the toolbar button, its badge turned to a tick. The page's own "Copied" notice isn't shown: its second
    // line, about reloading the tab, would need explaining.
    {f: T.copied, r: {x: 1500, y: 0, w: 1380, h: 711}, sq: {x: 1900, y: 0, w: 980, h: 798}},
  ] satisfies Shot[],
  cursor: [
    {f: B.copy + 2, x: 1500, y: 1000},
    {f: T.click - 3, x: BUTTON.x, y: BUTTON.y + 6},
  ],
};

export const PASTE = {
  empty: 'footage/fig-empty.jpg',
  landed: 'footage/fig-landed.jpg',
  /** The pasted frame, as it sits on the canvas in fig-landed. */
  frame: {x: 962, y: 74, w: 1386, h: 1730},
  shots: [{f: B.paste, r: {x: 300, y: 0, w: 2700, h: 2000}, sq: {x: 900, y: 0, w: 1700, h: 2000}}] satisfies Shot[],
};

export const LAYERS = {
  shot: 'footage/fig-layers.jpg',
  /** Rows of the layers panel to ring, a beat apart: AppBar, Paper, Card, Button / contained. */
  rows: [
    {x: 222, y: 645, w: 448, h: 46},
    {x: 212, y: 708, w: 390, h: 46},
    {x: 362, y: 1087, w: 126, h: 54},
    {x: 412, y: 1152, w: 470, h: 54},
  ],
  shots: [{f: B.layers, r: {x: 60, y: 560, w: 1740, h: 1000}, sq: {x: 90, y: 540, w: 1080, h: 1000}, read: 30}] satisfies Shot[],
};

export const EDIT = {
  shot: 'footage/fig-text.jpg',
  edited: 'footage/fig-edited.jpg',
  /** "Overview" with its selection box and handles, and where "Edited in Figma" lands. */
  old: {x: 1674, y: 888, w: 300, h: 196},
  text: {x: 1690, y: 935, w: 252, h: 90},
  typed: {x: 1684, y: 928, w: 416, h: 100},
  canvas: '#fcfcfc',
  shots: [{f: B.edit, r: {x: 1180, y: 620, w: 1560, h: 880}, sq: {x: 1340, y: 560, w: 1100, h: 940}, read: 54}] satisfies Shot[],
};

export const SITE = {
  page: 'footage/tw-page.jpg',
  url: 'tailwindcss.com',
  /** The toolbar pop-up's offer and button (status.html, 352px wide at 2x), hung under the toolbar button. */
  popup: 'footage/popup-offer.png',
  popupAt: {x: BROWSER.w - 24 - 704, y: BAR + 4, w: 704, h: 244},
  shots: [
    {f: B.site, r: WIDE_B, sq: {x: 1000, y: 0, w: 1880, h: 1530}},
    {f: T.popup, r: {x: 1300, y: 0, w: 1580, h: 814}, sq: {x: 1820, y: 0, w: 1060, h: 863}, read: 26},
  ] satisfies Shot[],
  cursor: [
    {f: T.popup + 4, x: 1900, y: 700},
    {f: T.siteClick - 3, x: BROWSER.w - 24 - 704 + 180, y: BAR + 4 + 190},
  ],
};

export const CHOOSE = {
  shot: 'footage/chooser.jpg',
  title: 'Copy pages from tailwindcss.com · Lofting',
  /** The seven cards in the chooser, which rise in one after another. */
  cards: [0, 1].flatMap((row) => [48, 552, 1056, 1560].map((x) => ({x, y: 306 + row * 454 + CHOOSER_BAR, w: 474, h: 426}))).slice(0, 7),
  button: {x: 1910, y: 1494 + CHOOSER_BAR},
  shots: [
    {f: B.choose, r: {x: 0, y: 250, w: 2080, h: 1071}, sq: {x: 0, y: 300, w: 1400, h: 1140}, read: 32},
    {f: B.choose + 45, r: {x: 580, y: 760, w: 1500, h: 880}, sq: {x: 900, y: 700, w: 1180, h: 940}},
  ] satisfies Shot[],
  cursor: [
    {f: B.choose + 46, x: 1300, y: 1100},
    {f: T.copyClick - 3, x: 1910, y: 1494 + CHOOSER_BAR},
  ],
};

export const PASTED = {
  shot: 'footage/fig-site.jpg',
  near: 'footage/fig-site-near.jpg',
  /** The layers panel's rows, one a page, named by address. */
  list: {x: 190, y: 636, w: 400, h: 447},
  /** In fig-site-near (11%), the tops of the pages, left to right. */
  tops: [962, 1322, 1683, 2044, 2405].map((x) => ({x, y: 172, w: 318, h: 430})),
  shots: [
    {f: B.pasted, r: {x: 100, y: 0, w: 2500, h: 1287}, sq: {x: 100, y: 420, w: 1000, h: 814}, read: 29},
    // The film's one push-in: slow, on the tops of the pasted pages.
    {f: T.near, r: {x: 875, y: 130, w: 1740, h: 896}, sq: {x: 950, y: 130, w: 1100, h: 896}, push: {to: E.pasted, r: {x: 945, y: 166, w: 1600, h: 824}, sq: {x: 995, y: 167, w: 1010, h: 822}}},
  ] satisfies Shot[],
};

/**
 * The terminal: `npx lofting <url>` and what it printed, copied from a real run of the built package
 * (tools/capture/cli/dist/lofting.mjs, 28 Nov 2026), then `npx lofting mcp`, which starts the MCP server and waits.
 */
export const CLI = {
  url: 'https://mui.com/material-ui/getting-started/templates/dashboard/',
  out: [
    'Copying https://mui.com/material-ui/getting-started/templates/dashboard/…',
    'Copied "MUI: A popular React UI framework" in 5.3 s: 1,187 layers.',
    'Components found (MUI): Box, AppBar, Toolbar, Button, SvgIcon, IconButton, Divider, Select and 34 more. Their layers are named after them.',
    'Paste into Figma with Cmd+V.',
  ],
};
