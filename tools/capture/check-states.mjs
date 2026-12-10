// Self-check for the extension's states: a capture, then each way one can fail. Every failure must open the toolbar
// button's pop-up saying why, and leave the page as the reader had it (no picture over it, nothing hidden).
//   node check-states.mjs
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright';

const here = new URL('.', import.meta.url).pathname;
execFileSync(process.execPath, [`${here}extension/build.mjs`]);
const dir = mkdtempSync(`${tmpdir()}/check-states-`);
cpSync(`${here}extension`, `${dir}/extension`, { recursive: true });
const manifest = JSON.parse(readFileSync(`${dir}/extension/manifest.json`, 'utf8'));
writeFileSync(`${dir}/extension/manifest.json`, JSON.stringify({ ...manifest, host_permissions: ['<all_urls>'] }));
const context = await chromium.launchPersistentContext(`${dir}/profile`, {
  channel: 'chromium', // the headless shell can't load extensions
  viewport: { width: 1000, height: 700 },
  args: [`--disable-extensions-except=${dir}/extension`, `--load-extension=${dir}/extension`],
});
// A long page, so the capture scrolls, with a masked picture, so it screenshots.
const body = `<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0;font:16px sans-serif">${Array.from({ length: 80 }, (_, i) => `<p style="height:80px">Para ${i}</p>`).join('')}<img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='4'%3E%3Crect width='8' height='4' fill='red'/%3E%3C/svg%3E" style="width:80px;height:40px;mask-image:linear-gradient(to right, transparent, #000)"></body>`;
await context.route('https://states.test/**', (r) => r.fulfill({ contentType: 'text/html', body }));
// A small site with no sitemap, whose home page links to its other pages: two of them made from one template.
await context.route('https://site.test/**', (r) => {
  const { pathname } = new URL(r.request().url());
  if (/\.(xml|txt)$/.test(pathname)) return r.fulfill({ status: 404 });
  const links = ['/about', '/blog/1', '/blog/2', 'https://other.test/'].map((h) => `<a href="${h}">${h}</a> `).join('');
  r.fulfill({ contentType: 'text/html', body: `<!doctype html><title>${pathname}</title><body style="font:16px sans-serif"><h1>Page ${pathname}</h1>${links}</body>` });
});
// What the extension copies, read as the copy event passes the page on its way back up.
await context.addInitScript(() => window.addEventListener('copy', (e) => (window.__copied = e.clipboardData.getData('text/html'))));
const fails = [];
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const tabOf = `(url) => url.startsWith('chrome:') ? chrome.tabs.query({}).then((t) => t.sort((a, b) => b.id - a.id)[0]) : chrome.tabs.query({ url }).then(([t]) => t)`;
  // Click the toolbar button on the tab at url, with `meanwhile` run in the worker as it captures.
  const click = (url, meanwhile = '') => worker.evaluate(`(async () => { const tab = await (${tabOf})(${JSON.stringify(url)}); ${meanwhile}; return self.run(tab); })()`);
  const button = (url) => worker.evaluate(`(async () => {
    const tab = await (${tabOf})(${JSON.stringify(url)});
    const [popup] = await chrome.runtime.getContexts({ contextTypes: ['POPUP'] });
    return { badge: await chrome.action.getBadgeText({ tabId: tab.id }), popup: popup && new URL(popup.documentUrl).searchParams.get('text') };
  })()`);
  const page = (p) => p.evaluate(() => ({ y: scrollY, notice: [...document.querySelectorAll('[data-capture-cover]')].map((e) => e.textContent).join(''), hidden: [...document.querySelectorAll('style')].some((s) => s.textContent.includes('visibility: hidden')) }));
  const open = async (url) => {
    const p = await context.newPage();
    await p.goto(url);
    return p;
  };
  const expect = async (name, url, p, { badge, popup, notice = '', y = 0 }) => {
    const [b, pg] = [await button(url), p && (await page(p))];
    if (b.badge !== badge) fails.push(`${name}: the badge shows "${b.badge}", not "${badge}"`);
    if (popup && !b.popup?.includes(popup)) fails.push(`${name}: the pop-up says "${b.popup}", not "${popup}…"`);
    if (pg && !pg.notice.startsWith(notice)) fails.push(`${name}: the page shows "${pg.notice}"`);
    if (pg && pg.hidden) fails.push(`${name}: the page was left hidden`);
    if (pg && pg.y !== y) fails.push(`${name}: the page is at ${pg.y}px, not where the reader had it (${y}px)`);
  };

  // The anonymous counts (count() in worker.js): stand in for a store install, which an unpacked copy isn't, and catch
  // what would go to lofting.dev.
  await worker.evaluate(() => {
    self.counted = [];
    chrome.management.getSelf = async () => ({ installType: 'normal' });
    const real = self.fetch;
    self.fetch = (url, init) => (url === 'https://lofting.dev/count' ? (self.counted.push(JSON.parse(init.body)), Promise.resolve(new Response(null, { status: 204 }))) : real(url, init));
  });
  const counted = async (name, want) => {
    await new Promise((r) => setTimeout(r, 300));
    const got = await worker.evaluate(() => self.counted.splice(0));
    const fine = want.length === got.length && want.every((w, i) => Object.entries(w).every(([k, v]) => (typeof v === 'function' ? v(got[i][k]) : got[i][k] === v)));
    if (!fine) fails.push(`${name}: counted ${JSON.stringify(got)}`);
  };

  let p = await open('https://states.test/a');
  await p.evaluate(() => scrollTo(0, 1500));
  await click('https://states.test/a');
  await expect('a capture', 'https://states.test/a', p, { badge: '✓', notice: 'Copied. Paste into Figma', y: 1500 });
  await counted('a capture', [{ ok: true, browser: 'chrome', layers: (n) => n > 80, kits: (k) => Array.isArray(k), seconds: Number.isInteger, url: undefined }]);
  // A tab copied already is reloaded and copied afresh. Then forget the site, so the next page is its second.
  await worker.evaluate(() => chrome.storage.session.remove('copied'));
  await click('https://states.test/a');
  const reloaded = await p.evaluate(() => performance.getEntriesByType('navigation')[0]?.type);
  if (reloaded !== 'reload') fails.push(`a second capture of the same tab: the tab wasn't reloaded (${reloaded})`);
  await expect('a second capture of the same tab', 'https://states.test/a', p, { badge: '✓', notice: 'Copied.', y: await p.evaluate(() => scrollY) });
  await counted('a second capture of the same tab', [{ ok: true }]);

  p = await open('https://states.test/twice');
  await Promise.all([click('https://states.test/twice'), new Promise((r) => setTimeout(r, 300)).then(() => click('https://states.test/twice'))]);
  await expect('a second click while capturing', 'https://states.test/twice', p, { badge: '✓', notice: 'Copied.', popup: "You've copied 2 pages from states.test. Copy the whole site?" });
  const offered = await worker.evaluate(async () => { const [popup] = await chrome.runtime.getContexts({ contextTypes: ['POPUP'] }); return popup && new URL(popup.documentUrl).searchParams.get('site'); });
  if (offered !== 'https://states.test/twice') fails.push(`the second page from a site: the pop-up offers the whole site of ${offered}`);
  await counted('a second click while capturing', [{ ok: true }]);

  // The third page copied, with no other offer to make: a link to the store's reviews, once.
  p = await open('https://states.test/rate');
  await click('https://states.test/rate');
  const rate = await worker.evaluate(async () => { const [popup] = await chrome.runtime.getContexts({ contextTypes: ['POPUP'] }); return popup && new URL(popup.documentUrl).searchParams.get('rate'); });
  if (!rate?.startsWith('https://chromewebstore.google.com/')) fails.push(`the third copy: the pop-up links to ${rate}, not the store's reviews`);
  await counted('the third copy', [{ ok: true }]);
  if ((await worker.evaluate(() => chrome.storage.local.get('copies'))).copies !== 3) fails.push('the third copy: copies not kept as 3');

  // From the button's menu: a phone's width and dark mode, for the capture only. The page notes what it saw.
  p = await open('https://states.test/narrow');
  await p.evaluate(() => {
    window.__seen = [];
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const note = () => window.__seen.push(`${innerWidth}${dark.matches ? ' dark' : ''}`);
    addEventListener('resize', note);
    dark.addEventListener('change', note);
  });
  await worker.evaluate(async () => self.run((await chrome.tabs.query({ url: 'https://states.test/narrow' }))[0], { width: 390, theme: 'dark' }));
  await expect('a phone width in dark mode', 'https://states.test/narrow', p, { badge: '✓', notice: 'Copied.' });
  const seen = await p.evaluate(() => ({ seen: window.__seen, now: `${innerWidth}${matchMedia('(prefers-color-scheme: dark)').matches ? ' dark' : ''}` }));
  if (!seen.seen.includes('390 dark')) fails.push(`a phone width in dark mode: the page saw ${JSON.stringify(seen.seen)}`);
  if (seen.now !== '1000') fails.push(`a phone width in dark mode: the page was left at ${seen.now}`);
  await counted('a phone width in dark mode', [{ ok: true }]);

  // "Copy part of the page", from the button's menu: the reader points at the first paragraph and clicks it, and only
  // that is copied, at the frame's top left. Then once more, cancelled with Esc: nothing copied, counted or said.
  const picking = () => p.waitForFunction(() => [...document.querySelectorAll('[data-capture-cover]')].some((e) => e.textContent.startsWith('Click the part')));
  p = await open('https://states.test/part');
  let picked = worker.evaluate(async () => self.run((await chrome.tabs.query({ url: 'https://states.test/part' }))[0], { part: true }));
  await picking();
  await p.mouse.move(40, 50);
  await p.mouse.click(40, 50);
  await picked;
  await expect('a part of the page', 'https://states.test/part', p, { badge: '✓', notice: 'Copied.' });
  const part = await p.evaluate(() => window.__copied ?? '');
  const doc = part && JSON.parse(Buffer.from(part.match(/\(figh2d\)(.*?)\(\/figh2d\)/)[1], 'base64').toString('utf8'));
  const [first] = doc ? doc.root.childNodes[0].childNodes : [];
  const words = JSON.stringify(doc ? doc.root : '');
  if (!doc || doc.documentRect.height !== 80 || first?.rect.x !== 0 || first?.rect.y !== 0 || !words.includes('Para 0') || words.includes('Para 1')) fails.push(`a part of the page: copied ${doc ? JSON.stringify({ size: doc.documentRect, at: first?.rect, tag: first?.tag, words: words.match(/Para \d+/g) }) : 'nothing'}`);
  await counted('a part of the page', [{ ok: true }]);
  p = await open('https://states.test/unpicked');
  picked = worker.evaluate(async () => self.run((await chrome.tabs.query({ url: 'https://states.test/unpicked' }))[0], { part: true }));
  await picking();
  await p.keyboard.press('Escape');
  await picked;
  await expect('a part of the page, cancelled', 'https://states.test/unpicked', p, { badge: '' });
  if (await p.evaluate(() => window.__copied)) fails.push('a part of the page, cancelled: something was copied');
  await counted('a part of the page, cancelled', []);

  p = await open('https://states.test/devtools');
  await click('https://states.test/devtools', 'await chrome.debugger.attach({ tabId: tab.id }, "1.3")');
  await expect('DevTools already open', 'https://states.test/devtools', p, { badge: '!', popup: 'already inspecting this tab' });
  await counted('DevTools already open', [{ ok: false, error: 'inspected' }]);

  // The whole site, from the button's menu: each page captured in this tab, copied as one, and the tab back where it was.
  p = await open('https://site.test/');
  await worker.evaluate(async () => self.site((await chrome.tabs.query({ url: 'https://site.test/*' }))[0], true));
  await expect('the whole site', 'https://site.test/', p, { badge: '✓', notice: 'Copied 3 pages of site.test' });
  const copied = await p.evaluate(() => window.__copied ?? '');
  const merged = copied && JSON.parse(Buffer.from(copied.match(/\(figh2d\)(.*?)\(\/figh2d\)/)[1], 'base64').toString('utf8'));
  const names = merged ? merged.root.childNodes.map((page) => page.owningReactComponent) : [];
  if (names.join() !== '/,/about,/blog/1 (and 1 like it)') fails.push(`the whole site: copied the pages ${JSON.stringify(names)}`);
  if (p.url() !== 'https://site.test/') fails.push(`the whole site: the tab was left on ${p.url()}`);
  await counted('the whole site', [{ ok: true, pages: 3, layers: (n) => n > 3 }]);
  // The same from the pop-up's "Copy the whole site": a real click there asks for the site and opens the chooser, whose
  // cards come from each page's HTML; its Copy copies the pages picked.
  p = await open('https://site.test/about');
  const tabId = await worker.evaluate(async () => (await chrome.tabs.query({ url: 'https://site.test/about' }))[0].id);
  const popup = await context.newPage();
  await popup.goto(`${worker.url().replace(/worker\.js$/, '')}status.html?${new URLSearchParams({ tab: tabId, title: 'Copied', text: 'Copied.', site: 'https://site.test/about' })}`);
  const chooser = context.waitForEvent('page', { predicate: (pg) => pg.url().includes('/choose.html'), timeout: 30000 });
  await popup.click('#site');
  const pick = await chooser;
  await pick.waitForSelector('input[name=page]');
  await pick.waitForFunction(() => [...document.querySelectorAll('.title')].some((t) => t.textContent === '/about')); // its <title>, read from its HTML
  const cards = await pick.$$eval('input[name=page]', (bs) => bs.map((b) => `${b.value}${b.checked ? ' picked' : ''}`));
  if (cards.join() !== '/ picked,/about picked,/blog/1 picked') fails.push(`the chooser: shows ${JSON.stringify(cards)}`);
  const sum = await pick.textContent('#count');
  if (!sum.startsWith('3 pages picked · about')) fails.push(`the chooser: says "${sum}"`);
  await pick.click('#copy');
  // Home, though its pages don't link to it, /about and the blog: 3 kinds of page.
  for (let i = 0; i < 240 && (await worker.evaluate((id) => chrome.action.getBadgeText({ tabId: id }), tabId)) !== '✓'; i++) await new Promise((r) => setTimeout(r, 500));
  await expect('the whole site, from the chooser', 'https://site.test/about', p, { badge: '✓', notice: 'Copied 3 pages of site.test' });
  await counted('the whole site, from the chooser', [{ ok: true, pages: 3 }]);
  await p.evaluate(() => delete window.__copied);
  await worker.evaluate(async () => self.site((await chrome.tabs.query({ url: 'https://site.test/about' }))[0], false));
  await expect('the whole site, refused', 'https://site.test/about', p, { badge: '!', popup: "needs to open the site's other pages" });
  await counted('the whole site, refused', [{ ok: false, error: 'refused', pages: 0 }]);

  await worker.evaluate(() => chrome.storage.local.set({ counts: false })); // the options' switch, off

  p = await open('https://states.test/cancel');
  await click('https://states.test/cancel', 'setTimeout(() => chrome.debugger.detach({ tabId: tab.id }), 1500)');
  await expect("the debugging bar's Cancel", 'https://states.test/cancel', p, { badge: '!', popup: 'cancelled' });
  await counted('a capture with the counts switched off', []);

  p = await open('https://states.test/away');
  await click('https://states.test/away', 'setTimeout(() => chrome.tabs.update(tab.id, { url: "https://states.test/elsewhere" }), 1500)');
  await expect('the tab going to another page', 'https://states.test/elsewhere', p, { badge: '!', popup: 'went to another page' });

  p = await open('https://states.test/closed');
  await click('https://states.test/closed', 'setTimeout(() => chrome.tabs.remove(tab.id), 1500)');
  if ((await worker.evaluate(() => chrome.storage.session.get('capturing'))).capturing.length) fails.push('a closed tab is still listed as capturing');

  p = await open('chrome://version/');
  await click('chrome://version/');
  await expect("a Chrome page, which extensions can't capture", 'chrome://version/', null, { badge: '!', popup: "doesn't let extensions capture this page" });
} finally {
  await context.close();
  rmSync(dir, { recursive: true, force: true });
}
if (fails.length) {
  console.error(fails.join('\n'));
  process.exit(1);
}
console.log("ok (the extension's states): a capture, a second capture (reloaded first), a second click, the third copy's rating link, a phone width in dark mode, a part of the page picked and cancelled, the counts each sends (and none when off), DevTools open, the whole site offered after a second page, copied, picked from the chooser, and refused, Cancel on the debugging bar, the tab going elsewhere or closing, and a Chrome page");
