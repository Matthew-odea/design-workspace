// A page, or a whole site, as the snapshot the extension copies (snapshot.mjs, Figma's own page-capture format), taken in
// a headless Chrome. The page side is the extension's own (extension/tab.mjs, bundled to dist/page.js by build.mjs), run
// in the order extension/worker.js runs it; this file does what the worker does there, with Playwright in its place.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { fromSitemaps, host, merge, pick, settle } from '../../pages.mjs';

const PAGE_SCRIPT = readFileSync(new URL('./page.js', import.meta.url), 'utf8');
const HEIGHT = 900;
// A headless browser draws the whole viewport, so a panel taller than this is cut off rather than run it out of memory.
const MAX_HEIGHT = 20000;

// The Chrome already installed; else the Chromium Playwright downloads, if it's there. Never downloads one itself.
export async function openBrowser() {
  try {
    return await chromium.launch({ channel: 'chrome' });
  } catch {}
  try {
    return await chromium.launch();
  } catch {}
  const { version } = createRequire(import.meta.url)('playwright-core/package.json');
  throw new Error(`Lofting opens pages in Google Chrome, and couldn't find it on this computer. Install Chrome (https://www.google.com/chrome/), or get the Chromium that Playwright uses with:\n  npx playwright@${version} install chromium`);
}

// One context for every page of a run: the window size, and the page's own security policy lifted so the capture can run.
// Headless Chrome says so in its user agent, which some sites refuse.
export function newContext(browser, width = 1440) {
  const os = { darwin: 'Macintosh; Intel Mac OS X 10_15_7', win32: 'Windows NT 10.0; Win64; x64' }[process.platform] ?? 'X11; Linux x86_64';
  const userAgent = `Mozilla/5.0 (${os}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version()} Safari/537.36`;
  return browser.newContext({ viewport: { width, height: HEIGHT }, bypassCSP: true, userAgent });
}

async function open(context, url) {
  const page = await context.newPage();
  const response = await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  if (response && response.status() >= 400) throw new Error(`${url} answered ${response.status()}.`);
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {}); // pages that never go quiet still copy
  await page.waitForTimeout(1000); // a moment for scripts to draw it, as the extension waits after loading
  return page;
}

// Pictures from other sites that won't let the page read them, fetched here instead, where no site's sharing rules
// apply, in the form the snapshot takes them (the extension reads them from the browser's cache).
async function fetchPictures(context, urls) {
  const given = {};
  let next = 0;
  const one = async () => {
    for (let i; (i = next++) < urls.length; ) {
      try {
        const r = await context.request.get(urls[i], { timeout: 15000 });
        if (r.ok()) given[urls[i]] = { type: r.headers()['content-type'] ?? '', base64Blob: `data:application/octet-stream;base64,${(await r.body()).toString('base64')}` };
      } catch {} // left out, and the snapshot says so
    }
  };
  await Promise.all(Array.from({ length: 8 }, one));
  return given;
}

// One page's snapshot: { html, title, layers, components (kinds of UI-library component, "Button"), kits ("MUI"), notes }.
export async function capturePage(context, url) {
  const page = await open(context, url);
  try {
    // A first visit's cookie banner, which an extension user has already answered, left out: a fixed box that talks
    // about cookies or consent and has a button. shortcut: a guess from its words, so one that never says "cookie" stays.
    await page.evaluate(() => {
      for (const el of document.body.querySelectorAll('*')) {
        const text = el.isConnected && /fixed|sticky/.test(getComputedStyle(el).position) ? el.textContent : '';
        if (/cookie|consent/i.test(text) && text.length < 2000 && el.querySelector('button, [role=button]')) el.remove();
      }
    });
    await page.addScriptTag({ content: PAGE_SCRIPT });
    const step = (name, arg = null) => page.evaluate(([n, a]) => window.__capture[n](a), [name, arg]);
    const kits = await step('kits').catch(() => []); // before the capture rewrites the page
    const components = await step('componentNames').catch(() => []);
    const notes = [];
    // Grow the window until no panel scrolls inside the page, as the extension does: an app that scrolls a panel, not the
    // page, would otherwise be cut off at the window's height. Stop once growing stops helping (a panel with a fixed height).
    const { width } = page.viewportSize();
    let [height, extra] = [HEIGHT, await step('overflow')];
    while (extra > 0) {
      const next = Math.min(height + extra, MAX_HEIGHT);
      if (next === height) {
        notes.push(`A panel taller than ${MAX_HEIGHT}px is cut off where the window ends.`);
        break;
      }
      await page.setViewportSize({ width, height: next });
      await page.waitForTimeout(300);
      const left = await step('overflow');
      if (left >= extra) {
        await page.setViewportSize({ width, height });
        break;
      }
      [height, extra] = [next, left];
    }
    const { masks } = await step('before');
    // A picture drawn through a mask, screenshotted alone with its transparency, as capture.mjs does.
    for (let i = 0; i < masks; i++) {
      const at = await step('solo', [i, 'transparent']);
      const shot = at && (await page.locator(`img[data-solo="${i}"]`).screenshot({ omitBackground: true }).catch(() => null));
      await step('unmask', [i, shot && `data:image/png;base64,${shot.toString('base64')}`]);
    }
    const others = await step('otherSites');
    if (others.length) await step('give', await fetchPictures(context, others));
    const title = (await page.title()) || host(url);
    const result = await step('after', [title, false, null, true]);
    if (result.missing.length) notes.push(`Some icons came out as their names, not pictures: ${result.missing.join(', ')}.`);
    if (result.unfetched.length) notes.push(`${result.unfetched.length} picture${result.unfetched.length > 1 ? 's' : ''} from other sites couldn't be read, so ${result.unfetched.length > 1 ? 'they were' : 'it was'} left out.`);
    if (result.reverted.length) notes.push(`A few decorations were left out, as copying them moved the layout: ${result.reverted.join(', ')}.`);
    return { html: result.snapshot, title, url: page.url(), layers: result.layers, components, kits, notes };
  } finally {
    await page.close().catch(() => {});
  }
}

// The site's pages worth copying, one of each kind, home first (pages.mjs, as the extension finds them): from its sitemap,
// else from the links on the start page, the menu's first. All of them; the caller takes as many as it wants.
export async function sitePages(context, url) {
  let urls = await fromSitemaps(new URL(url).origin);
  const from = urls.length > 1 ? 'sitemap' : 'links';
  if (from === 'links') {
    const page = await open(context, url);
    try {
      urls = [...urls, ...(await page.evaluate(() => [...document.querySelectorAll('nav a[href], header a[href], [role=navigation] a[href]'), ...document.links].map((a) => a.href)))];
    } finally {
      await page.close().catch(() => {});
    }
  }
  const pages = await settle(pick([new URL('/', url).href, url, ...urls], url, 500), url); // home, linked or not
  return { from, found: urls.length, pages };
}

// The first `limit` of the site's pages, copied one after another and merged into one paste: a frame per page, side by
// side, named by its address. progress(text) hears about each page.
export async function captureSite(context, url, limit = 10, progress = () => {}) {
  const { pages: all } = await sitePages(context, url);
  const pages = all.slice(0, limit);
  const origin = new URL(url).origin;
  const [htmls, names, copied, skipped, kits, components] = [[], [], [], [], new Set(), new Set()];
  let layers = 0;
  for (const [i, p] of pages.entries()) {
    progress(`Copying page ${i + 1} of ${pages.length}: ${p.path}`);
    try {
      const one = await capturePage(context, new URL(p.path, origin).href);
      htmls.push(one.html);
      names.push(p.label);
      copied.push(p.label);
      layers += one.layers;
      one.kits.forEach((k) => kits.add(k));
      one.components.forEach((c) => components.add(c));
    } catch (err) {
      skipped.push(`${p.path} (${String(err?.message ?? err).split('\n')[0]})`);
    }
  }
  if (!htmls.length) throw new Error(`None of ${host(url)}'s pages could be copied: ${skipped.join('; ')}`);
  return { html: merge(htmls, names, host(url)), title: host(url), layers, components: [...components], kits: [...kits], copied, skipped, more: all.length - pages.length };
}
