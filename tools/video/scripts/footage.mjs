// The browser half of the film's footage, all real: the extension loaded in Playwright's Chromium (as check-states.mjs
// does), copying MUI's dashboard template and then Tailwind's whole site. Writes, at 2x:
//   public/footage/mui-page.jpg        the page before the click
//   public/footage/mui-copied.jpg      the page with the extension's "Copied" notice on it
//   public/footage/tw-page.jpg         tailwindcss.com, before the whole-site offer
//   public/footage/popup.png           the toolbar pop-up offering the whole site (status.html)
//   public/footage/popup-offer.png     its offer and button alone, which is what the film shows
//   public/footage/chooser.jpg         the chooser window (choose.html) with Tailwind's pages
// and the two copies to paste into Figma (big, kept out of git):
//   ../../out/video/paste/mui.html, ../../out/video/paste/tailwind.html
//   node scripts/footage.mjs [mui|site]   (both by default)
// The Figma half is by hand through cdp.py: README.md, "Footage".
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import sharp from 'sharp';

// Playwright comes from tools/capture's install, which already has its Chromium.
const capture = new URL('../../capture/', import.meta.url).pathname;
const { chromium } = createRequire(`${capture}package.json`)('playwright');
const { default: muiSet } = await import(`${capture}screens/mui-dashboard.mjs`);

const here = new URL('..', import.meta.url).pathname;
const FOOT = `${here}public/footage`;
const PASTE = `${here}../../out/video/paste`;
mkdirSync(FOOT, { recursive: true });
mkdirSync(PASTE, { recursive: true });
const only = process.argv[2];

execFileSync(process.execPath, [`${capture}extension/build.mjs`]);
const dir = mkdtempSync(`${tmpdir()}/lofting-footage-`);
cpSync(`${capture}extension`, `${dir}/extension`, { recursive: true });
const manifest = JSON.parse(readFileSync(`${dir}/extension/manifest.json`, 'utf8'));
// As check-states.mjs: granted up front, so the whole site's permission request answers yes without a prompt.
writeFileSync(`${dir}/extension/manifest.json`, JSON.stringify({ ...manifest, host_permissions: ['<all_urls>'] }));
const context = await chromium.launchPersistentContext(`${dir}/profile`, {
  channel: 'chromium',
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${dir}/extension`, `--load-extension=${dir}/extension`],
});
await context.addInitScript(() => window.addEventListener('copy', (e) => (window.__copied = e.clipboardData.getData('text/html'))));

const jpg = (buf, file) => sharp(buf).jpeg({ quality: 88, mozjpeg: true }).toFile(`${FOOT}/${file}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const tabId = (url) => worker.evaluate(async (u) => (await chrome.tabs.query({ url: u }))[0].id, url);
  const badge = (id) => worker.evaluate((t) => chrome.action.getBadgeText({ tabId: t }), id);
  const done = async (id, seconds) => {
    for (let i = 0; i < seconds * 2; i++) {
      const b = await badge(id);
      if (b === '✓') return;
      if (b === '!') throw new Error('the capture failed');
      await sleep(500);
    }
    throw new Error('the capture took too long');
  };

  if (!only || only === 'mui') {
    const p = await context.newPage();
    await p.goto(`https://mui.com${muiSet[0].path}`, { waitUntil: 'networkidle' });
    await muiSet[0].before(p);
    await sleep(1500);
    await jpg(await p.screenshot(), 'mui-page.jpg');
    const id = await tabId(`https://mui.com${muiSet[0].path}*`);
    await p.bringToFront();
    await worker.evaluate(async (t) => self.run(await chrome.tabs.get(t)), id);
    await done(id, 120);
    await sleep(600); // the notice fades in
    await jpg(await p.screenshot(), 'mui-copied.jpg');
    const html = await p.evaluate(() => window.__copied ?? '');
    if (!html) throw new Error('nothing copied from MUI');
    writeFileSync(`${PASTE}/mui.html`, html);
    console.log(`mui: copied ${(html.length / 1e6).toFixed(1)} MB`);
    await p.close();
  }

  if (!only || only === 'site') {
    const url = 'https://tailwindcss.com/';
    const p = await context.newPage();
    await p.goto(url, { waitUntil: 'networkidle' });
    await sleep(1500);
    await jpg(await p.screenshot(), 'tw-page.jpg');
    const id = await tabId(`${url}*`);
    // The pop-up as worker.js opens it after a second page from one site (run(): no notes on this page).
    const text = ['Paste into Figma with Cmd+V.', 'The capture changed this tab: reload it before using it again.'].join('\n');
    const offer = "You've copied 2 pages from tailwindcss.com. Copy the whole site? You'll see its pages and pick which to copy, into one paste.";
    const popup = await context.newPage();
    await popup.setViewportSize({ width: 352, height: 300 });
    await popup.goto(`${worker.url().replace(/worker\.js$/, '')}status.html?${new URLSearchParams({ tab: id, title: 'Copied', text: `${text}\n\n${offer}`, site: url })}`);
    await popup.locator('body').screenshot({ path: `${FOOT}/popup.png` });
    // The film shows only the offer and its button: the line above it, about reloading the tab, would need explaining.
    const top = await popup.evaluate(() => {
      const node = document.getElementById('text').firstChild;
      const range = document.createRange();
      range.setStart(node, node.textContent.indexOf("You've copied"));
      range.setEnd(node, node.textContent.length);
      return range.getBoundingClientRect().top;
    });
    const { height } = await popup.evaluate(() => document.body.getBoundingClientRect());
    await popup.screenshot({ path: `${FOOT}/popup-offer.png`, clip: { x: 0, y: top - 12, width: 352, height: height - top + 12 } });
    const chooser = context.waitForEvent('page', { predicate: (pg) => pg.url().includes('/choose.html'), timeout: 30000 });
    await popup.click('#site');
    const pick = await chooser;
    await pick.setViewportSize({ width: 1040, height: 780 });
    await pick.waitForSelector('input[name=page]', { timeout: 60000 });
    await sleep(9000); // the previews draw from each page's HTML
    await jpg(await pick.screenshot(), 'chooser.jpg');
    console.log(`chooser: ${await pick.textContent('#count')}`);
    const started = Date.now();
    await pick.click('#copy');
    await p.bringToFront();
    await done(id, 300);
    console.log(`site: copied in ${Math.round((Date.now() - started) / 1000)} s`);
    const html = await p.evaluate(() => window.__copied ?? '');
    if (!html) throw new Error('nothing copied from Tailwind');
    writeFileSync(`${PASTE}/tailwind.html`, html);
    console.log(`site: copied ${(html.length / 1e6).toFixed(1)} MB`);
  }
} finally {
  await context.close();
  rmSync(dir, { recursive: true, force: true });
}
