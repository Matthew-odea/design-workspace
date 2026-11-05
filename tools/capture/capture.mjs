// Capture live pages as Figma paste payloads, with layers named after their MUI components.
//   node capture.mjs --login <url>       open a browser window to log in; it closes itself once you're in
//   --manual                             with --login: leave the window open until you close it yourself, for logins
//                                        with steps it mistakes for being in (Indeed's emailed code)
//   node capture.mjs <url> [name]        capture one page to out/<name>.html and out/<name>.png
//   node capture.mjs <set>               capture every screen in a set to out/<set>/: the project's screens/<set>.mjs
//                                        (tools/workspace.json's "project"), else this tool's; or a path to any set
//                                        (see screens/*.mjs for options)
//   --profile <dir>                      use this browser profile instead of .profile (the logins live there)
//   --only <screen>,<screen>             capture only these screens of the set (refresh.mjs splits a set this way)
//   node capture.mjs --save-login <url> <email or phone>
//                                        with the account's password on the clipboard: save it in your macOS
//                                        Keychain, so --login and expired captures log in by themselves
// Two browsers can't share a profile, so to run captures side by side, give each its own copy of the logins.
// The Singleton files are the lock of a browser that has .profile open; the copy mustn't inherit it.
//   rm -rf <dir> && cp -R .profile <dir> && rm -f <dir>/Singleton{Lock,Socket,Cookie}
//   node capture.mjs --profile <dir> <set>
// The copy keeps the logins because Playwright's Chromium encrypts cookies with a fixed key, not the Keychain.
// Sessions expire, so if a copy lands on the login page, copy .profile again before asking for a new login.
// Apps that share one login cookie across kinds of user (say instructor and student) need a profile per kind:
// .profile for one, .profile-<kind> for the others (log in with --login --profile <dir>).
// A saved login fills in an email and password form. Single sign-on can't be filled in, so log in to that by hand.
// Before each capture the script waits for loading placeholders to go, then grows the window so nothing scrolls
// (or only the panel named by `grow`), and stops animations. It saves the screenshot, then rewrites what the
// converter can't read (icon fonts, ::before/::after, typed text) into what it can, without changing how the
// page looks, and after converting fixes up what the converter gets wrong (see the end of capture()). Those steps run in
// the page, so they're in page.mjs, which the extension (extension/) runs too.
// The .png is the reference to compare the Figma paste against.
import { chromium, devices } from 'playwright';
import { build } from 'esbuild';
import * as fontkit from 'fontkit';
import { fontFamily, ICON_FONT, iconGlyphs } from './fonts.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { setFile } from './workspace.mjs';

const here = new URL('.', import.meta.url).pathname;
let VIEWPORT = { width: 1440, height: 900 };
// Headless Chromium lays out and screenshots windows far taller than any page here (tested to 100,000px), and
// the converter reads layout, not pixels. The limit is Figma's get_screenshot, which renders at most 65,536px
// on the long edge, so the 1:1 render can still be compared with the page.
const MAX_HEIGHT = 65536;
const LOGIN_PAGE = /login|sign-?in|landing/i; // some apps send you to /landing

const args = process.argv.slice(2);
const profileAt = args.indexOf('--profile');
const profile = profileAt < 0 ? `${here}.profile` : resolve(args.splice(profileAt, 2)[1]);
const onlyAt = args.indexOf('--only');
const only = onlyAt < 0 ? null : args.splice(onlyAt, 2)[1].split(',');
const login = args.includes('--login');
const manual = args.includes('--manual');
const [target, name = 'capture'] = args.filter((a) => !a.startsWith('--'));
if (!target) {
  console.error('Usage: node capture.mjs [--login] [--profile <dir>] <url> [name] | node capture.mjs [--profile <dir>] <set or path to set.mjs>');
  process.exit(1);
}

// Logins are kept in the macOS Keychain, one per app host, never in the repo. The value is base64, so it never
// needs quoting and `security` never prints it as hex.
const KEYCHAIN = ['-s', 'figma-capture', '-a'];
function savedLogin(host) {
  try {
    const value = execFileSync('security', ['find-generic-password', ...KEYCHAIN, host, '-w'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return JSON.parse(Buffer.from(value.trim(), 'base64').toString());
  } catch {
    return null; // nothing saved for this host
  }
}
if (args.includes('--save-login')) {
  const host = new URL(target).host;
  const password = execFileSync('pbpaste', { encoding: 'utf8' }).replace(/\r?\n$/, '');
  // A password is one line; anything else means the clipboard holds something else.
  if (name === 'capture' || password.length < 6 || password.length > 64 || /[\r\n]/.test(password) || password === name) {
    console.error(`Copy the password, then run: node capture.mjs --save-login <url> <email or phone>. (The clipboard holds ${password.length} characters.)`);
    process.exit(1);
  }
  const value = Buffer.from(JSON.stringify({ user: name, password })).toString('base64');
  // Through stdin rather than as an argument, so the value doesn't show in the process list.
  execFileSync('security', ['-i'], { input: `add-generic-password -U ${KEYCHAIN.join(' ')} ${host} -w ${value}\n`, stdio: ['pipe', 'ignore', 'ignore'] });
  if (savedLogin(host)?.password !== password) {
    console.error('The Keychain didn\'t keep the login. Nothing was saved.');
    process.exit(1);
  }
  execFileSync('pbcopy', { input: '' });
  console.log(`Saved the login for ${host} as ${name} (password: ${password.length} characters). The clipboard is cleared.`);
  process.exit(0);
}

let outDir = `${here}out`;
let set = { default: [{ name, path: target }], baseUrl: target };
let setName = name;
if (target.endsWith('.mjs') || (!target.includes('://') && existsSync(setFile(target)))) {
  set = await import(pathToFileURL(setFile(target)));
  setName = basename(setFile(target), '.mjs');
  outDir = `${here}out/${setName}`;
}
if (set.viewport) VIEWPORT = set.viewport; // a phone app's sets are the size of the phone
const screens = set.default.filter((s) => !only || only.includes(s.name)).map((s) => ({ ...s, url: new URL(s.path, set.baseUrl).href }));

const context = await chromium.launchPersistentContext(profile, {
  headless: !login,
  viewport: VIEWPORT,
  bypassCSP: true, // lets the injected converter run and fetch fonts on pages with a strict CSP
  ...(set.timezoneId && { timezoneId: set.timezoneId }), // a set can show its times in its users' zone
  ...(set.locale && { locale: set.locale }), // and format dates and numbers as they would
  // A set can pass browser flags and permissions, such as a fake camera and microphone for screens that record.
  ...(set.args && { args: set.args }),
  ...(set.permissions && { permissions: set.permissions }),
  ignoreDefaultArgs: ['--enable-automation'],
  // Indeed blocks any browser whose user agent says HeadlessChrome, so present as the same Chrome, on a Mac.
  userAgent: devices['Desktop Chrome'].userAgent.replace('Windows NT 10.0; Win64; x64', 'Macintosh; Intel Mac OS X 10_15_7'),
});
const page = context.pages()[0] ?? (await context.newPage());
// A set's route handler that rejects (a backend too slow for its route.fetch) used to end the run, and every screen
// after it failed; now it fails only its own screen. Failed requests go in a failed screen's note.
let routeError = null;
process.on('unhandledRejection', (err) => (routeError ??= err));
let failedRequests = [];
const ANALYTICS = /sentry\.io|posthog\.com|piwik|google-analytics|googletagmanager|hotjar|clarity\.ms|intercom/; // sets block them
page.on('response', (r) => r.status() >= 400 && !ANALYTICS.test(r.url()) && failedRequests.push(`${r.status()} ${r.request().method()} ${r.url().split('?')[0]}`));
// What was still loading when a screen gave up, for its note: a slow backend, rather than a broken screen.
const inFlight = new Set();
page.on('request', (r) => inFlight.add(r));
page.on('requestfinished', (r) => inFlight.delete(r));
page.on('requestfailed', (r) => (inFlight.delete(r), !ANALYTICS.test(r.url()) && failedRequests.push(`${r.failure()?.errorText} ${r.method()} ${r.url().split('?')[0]}`)));
// A set's `setup` runs once before the first page load (oral-*: the API fixtures and the write guard).
if (set.setup && !login) await set.setup(page);
// Keep the page's own MutationObservers, so capture() can stop them once the screenshot is taken. After that, Pin's
// editors took the icon and name rewrites as edits, and showed "Outreach was changed" and "Modify Search".
await context.addInitScript(() => {
  const Native = (window.__NativeMutationObserver = window.MutationObserver);
  const observers = (window.__observers = []);
  window.MutationObserver = class extends Native {
    constructor(callback) {
      super(callback);
      observers.push(this);
    }
  };
  // And the page's slow timers, so capture() can cancel those still waiting once the page is still: "Invite sent ✓" on
  // oral-instructor 6-invite-resent turns back into a button after 3s, which is less than a capture takes, and the
  // row was read half before and half after. Not short ones: the written answer on 3-timeout-sent is focused by one.
  const pending = (window.__timers = new Set());
  for (const [set, clear] of [['setTimeout', 'clearTimeout'], ['setInterval', 'clearInterval']]) {
    const native = window[set];
    window[set] = function (fn, delay, ...rest) {
      const id = native.call(this, typeof fn === 'function' && set === 'setTimeout' ? (...a) => (pending.delete(id), fn(...a)) : fn, delay, ...rest);
      if (set === 'setInterval' || delay >= 1000) pending.add(id);
      return id;
    };
    const nativeClear = window[clear];
    window[clear] = (id) => (pending.delete(id), nativeClear(id));
  }
  // capture() brings an offline page back online for the converter's fonts. Listening first, before the page does, lets
  // it hide that: listened to later, the app still heard it and drew "Back online".
  addEventListener('online', (e) => window.__holdOffline && e.stopImmediatePropagation(), true);
});

// Keep the icon fonts the pages load, so icons can be redrawn as vectors (see drawIcons).
const iconFonts = [];
// And the family named inside each font file, by file name. Sites load fonts under private names (next/font calls
// IBM Plex Mono "plexMono"), which neither Google Fonts nor Figma knows (see prepare).
const fontNames = {};
page.on('response', async (response) => {
  if (response.request().resourceType() !== 'font') return;
  try {
    const bytes = await response.body();
    const font = fontkit.create(bytes);
    const { familyName } = font;
    fontNames[new URL(response.url()).pathname.split('/').pop()] = fontFamily(font);
    if (ICON_FONT.test(familyName)) iconFonts.push({ familyName, bytes, url: response.url() });
  } catch {} // not a font fontkit can read, or the page navigated away first
});

// Fill in the app's login form with a saved login. Some apps show a Login button before the form.
// Returns false when there's no form to fill, as with single sign-on.
async function logIn({ user, password }) {
  const field = page.locator('input[autocomplete=username]:visible').first();
  if (!(await field.count())) await page.getByRole('button', { name: /^login/i }).first().click({ timeout: 30000 }).catch(() => {});
  if (!(await field.waitFor({ timeout: 30000 }).then(() => true, () => false))) return false;
  await field.fill(user);
  const secret = page.locator('input[type=password]:visible').first();
  await secret.fill(password);
  await secret.press('Enter');
  const left = (timeout) => page.waitForURL((u) => !LOGIN_PAGE.test(u.pathname), { timeout }).then(() => true, () => false);
  if (await left(10000)) return true;
  await page.getByRole('button', { name: /^(login|continue)/i }).first().click().catch(() => {}); // a form Enter doesn't submit
  return left(30000);
}

if (login) {
  const host = new URL(screens[0].url).host;
  await page.goto(screens[0].url);
  if (manual) {
    console.log('Log in in the browser window, then close the window yourself to save the session.');
    await page.waitForEvent('close', { timeout: 0 });
    await context.close(); // flushes the cookies to the profile
    console.log(`Saved the session in ${profile}.`);
    process.exit(0);
  }
  // Apps send you to their login page only after they've loaded, so wait to see it before waiting for you to leave it.
  await page.waitForURL((u) => LOGIN_PAGE.test(u.pathname), { timeout: 15000 }).catch(() => {});
  // Some apps show their login form without changing the address (Juicebox), or send you to their marketing site
  // on another host (Indeed). Once you're in, some move you to a subdomain (Loxo's pod9.app.loxo.co).
  const loggedOut = async () => {
    const u = new URL(page.url());
    if ((u.host !== host && !u.host.endsWith(`.${host}`)) || LOGIN_PAGE.test(u.pathname)) return true;
    return (await page.locator('input[type=password]:visible, input[type=email]:visible').count().catch(() => 1)) > 0;
  };
  const onLoginPage = await loggedOut();
  const saved = onLoginPage && savedLogin(host);
  if (!onLoginPage) console.log('Already logged in.');
  else if (saved && (await logIn(saved))) console.log(`Logged in as ${saved.user} with the saved login.`);
  else console.log("Log in in the browser window. It closes by itself once you're in.");
  while (!page.isClosed() && (await loggedOut())) await page.waitForTimeout(1000);
  if (page.isClosed()) {
    console.error('The window was closed before the login finished.');
    process.exit(1);
  }
  await page.waitForTimeout(3000); // give the session cookies time to save
  await context.close();
  console.log(`Logged in. The session is saved in ${profile}.`);
  process.exit(0);
}

// The page side (page.mjs), with the converter, as one script for the page. Each step runs through inPage, which loads
// the script into a page that doesn't have it yet (a new screen is a new page).
const bundle = (await build({ entryPoints: [`${here}page.mjs`], bundle: true, format: 'iife', globalName: '__capture', platform: 'browser', write: false, logLevel: 'warning' })).outputFiles[0].text;
async function inPage(step, arg) {
  if (!(await page.evaluate(() => '__capture' in window))) await page.addScriptTag({ content: bundle });
  return page.evaluate(([step, arg]) => window.__capture[step](arg), [step, arg]);
}

// How much taller the window needs to be for the page (or just the panel matching `within`) to stop scrolling.
const overflow = (within) =>
  page.evaluate((within) => {
    const root = within ? document.querySelector(within) : document.documentElement;
    if (!root) return 0;
    let most = within ? 0 : document.documentElement.scrollHeight - innerHeight;
    for (const el of [root, ...root.querySelectorAll('*')]) {
      const style = getComputedStyle(el);
      // A closed menu can be a 0px, hidden box that still reports its contents' scrollHeight.
      if (el.clientHeight && style.visibility !== 'hidden' && /auto|scroll/.test(style.overflowY)) most = Math.max(most, el.scrollHeight - el.clientHeight);
    }
    return most;
  }, within);

// Grow the window until nothing scrolls. Panels with a fixed height don't grow with the window,
// so stop, and undo the last step, as soon as growing stops helping.
async function growToFit(within) {
  let extra = await overflow(within);
  while (extra > 0 && page.viewportSize().height < MAX_HEIGHT) {
    const before = page.viewportSize().height;
    await page.setViewportSize({ width: VIEWPORT.width, height: Math.min(before + extra, MAX_HEIGHT) });
    await page.waitForTimeout(300);
    const next = await overflow(within);
    if (next >= extra) {
      await page.setViewportSize({ width: VIEWPORT.width, height: before });
      break;
    }
    extra = next;
  }
  await scrollToTop(within);
  return overflow(within);
}

const scrollToTop = (within) => inPage('scrollToTop', within);

// Material icons are words ("add_circle") that the icon font draws as a picture. Figma doesn't have the font,
// so it would show the word. Swap each for an SVG of the glyph from the font the page loaded.
// Returns the icons it couldn't draw.
async function drawIcons() {
  const { wanted, embedded, files } = await inPage('findIcons', ICON_FONT.source);
  for (const { familyName, data } of embedded) iconFonts.push({ familyName, bytes: Buffer.from(data, 'base64') });
  return inPage('placeIcons', iconGlyphs(wanted, iconFonts, files));
}

const prepare = () => inPage('prepare', [fontNames, Intl.DateTimeFormat().resolvedOptions().locale]);

const bakeDashes = () => inPage('bakeDashes');

const bakeImageFilters = () => inPage('bakeImageFilters');

// Figma can fade a frame with one gradient mask and nothing more, so a picture masked any other way was left out
// (a marketing site's illustration fades out on all four sides through two masks). Screenshot it alone, with
// everything else hidden, and show that instead.
async function bakeMasks() {
  const count = await inPage('markMasks');
  for (let i = 0; i < count; i++) {
    const solo = `img[data-solo="${i}"]`;
    const alone = await page.addStyleTag({ content: `html, body { background: transparent !important; } body * { visibility: hidden !important; } ${solo} { visibility: visible !important; }` });
    const shot = await page.locator(solo).screenshot({ omitBackground: true }).catch(() => null);
    await alone.evaluate((tag) => tag.remove());
    if (!shot) continue;
    await inPage('unmask', [solo, `data:image/png;base64,${shot.toString('base64')}`]);
  }
}

// Competitor screens show real candidates. A set that exports `anonymise = { names, photos, logos }` has each
// candidate's name swapped for "Candidate A", "Candidate B"... everywhere on the page, including a first name on its
// own and names in attributes and form fields. `names` selects the elements that hold full names. `photos` selects
// faces (a picture, or an avatar of initials), which become a placeholder silhouette. `logos` selects employers' and
// schools' logos, which are blurred, or become a grey tile when the page can't read their pixels. It runs after the
// window has grown, because growing draws more rows, and again just before the layers are read. A real name or face
// still showing fails the capture.
const svgUrl = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
const FACE = svgUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#c4c4c4"/><circle cx="20" cy="15.5" r="7" fill="#ececec"/><path d="M5 40c1.5-9 7.5-14 15-14s13.5 5 15 14z" fill="#ececec"/></svg>');
const LOGO = svgUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" fill="#d9d9d9"/></svg>');
async function swapNames(screen, last = false) {
  if (!set.anonymise) return;
  const { found, left, faces } = await page.evaluate(async ([{ names, photos, logos }, FACE, LOGO]) => {
    const aliases = (window.__aliases ??= new Map()); // the same person keeps the same letter in both passes
    for (const el of document.querySelectorAll(names)) {
      const name = el.textContent.trim();
      if (!name || /^Candidate [A-Z]\d*$/.test(name) || aliases.has(name)) continue;
      const i = aliases.size;
      aliases.set(name, `Candidate ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? Math.floor(i / 26) : ''}`);
    }
    // A name split over several text nodes ("Sam" and " K.") would be swapped a part at a time, leaving "Candidate A K.",
    // which the next pass took for a new name. Put the alias in the first node and empty the rest (kept, not removed,
    // for React's sake).
    for (const el of document.querySelectorAll(names)) {
      const alias = aliases.get(el.textContent.trim());
      const texts = [];
      for (const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); walker.nextNode(); ) if (walker.currentNode.data.trim()) texts.push(walker.currentNode);
      if (alias && texts.length > 1) texts.forEach((text, i) => (text.data = i ? '' : alias));
    }
    const swaps = new Map();
    for (const [name, alias] of aliases) {
      swaps.set(name, alias);
      for (const part of name.split(/\s+/)) if (part.length > 2 && !swaps.has(part)) swaps.set(part, alias);
    }
    // A redraw can put the original picture back, so check each pass what an element shows, not whether it was done.
    const face = (el) => (el instanceof HTMLImageElement ? el.src === FACE : !!el.querySelector(':scope > img[data-face]'));
    for (const el of photos ? document.querySelectorAll(photos) : []) {
      if (el instanceof HTMLImageElement) {
        if (!face(el)) Object.assign(el, { src: FACE, srcset: '' });
        continue;
      }
      // Initials, or a picture inside, hidden rather than removed: React crashes when a node it drew has gone, and
      // Pin fell over to its error page. Every pass, as a redraw can put them back.
      for (const node of el.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) node.data &&= '';
        else if (node.style && !node.hasAttribute('data-face') && node.style.visibility !== 'hidden') node.style.visibility = 'hidden';
      }
      // As an <img> over the box too, not just a background: the converter drops a background-image: url(), and only
      // turns it into an <img> in a box with nothing inside (see prepare), so the face came out plain grey.
      if (!face(el)) {
        Object.assign(el.style, { backgroundImage: `url("${FACE}")`, backgroundSize: 'cover', backgroundColor: '#c4c4c4' });
        if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
        el.insertAdjacentHTML('beforeend', `<img data-face src="${FACE}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit">`);
      }
    }
    for (const el of logos ? document.querySelectorAll(logos) : []) {
      if (el.__blurred && el.src === el.__blurred) continue;
      if (!(el instanceof HTMLImageElement)) {
        Object.assign(el.style, { backgroundImage: `url("${LOGO}")`, backgroundSize: 'cover' });
        continue;
      }
      try {
        const picture = new Image();
        picture.src = URL.createObjectURL(await (await fetch(el.currentSrc || el.src)).blob()); // fails on another site's picture it can't read
        await picture.decode();
        const width = picture.naturalWidth || el.clientWidth * 2 || 64;
        const height = picture.naturalHeight || el.clientHeight * 2 || 64;
        const canvas = Object.assign(document.createElement('canvas'), { width, height });
        const context = canvas.getContext('2d');
        context.filter = `blur(${Math.max(2, width / 10)}px)`;
        context.drawImage(picture, 0, 0, width, height);
        el.__blurred = canvas.toDataURL();
      } catch {
        el.__blurred = LOGO;
      }
      Object.assign(el, { srcset: '', src: el.__blurred });
      await el.decode().catch(() => {});
    }
    const faces = photos ? [...document.querySelectorAll(photos)].filter((el) => !face(el)).length : 0;
    if (!swaps.size) return { found: 0, left: 0, faces };
    const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const longestFirst = [...swaps.keys()].sort((a, b) => b.length - a.length);
    const pattern = new RegExp(`(?<!\\p{L})(${longestFirst.map(escape).join('|')})(?!\\p{L})`, 'gu');
    const swap = (s) => s.replace(pattern, (m) => swaps.get(m));
    const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode;
      const swapped = swap(text.data);
      if (swapped !== text.data) text.data = swapped;
    }
    // Only what changes: Pin's editors took any write as an edit, and showed "Outreach was changed" and a Save button.
    const rewrite = (value, set) => swap(value) !== value && set(swap(value));
    for (const el of document.querySelectorAll('[title], [alt], [aria-label], [placeholder], [value]')) {
      for (const attr of ['title', 'alt', 'aria-label', 'placeholder', 'value']) {
        if (el.hasAttribute(attr)) rewrite(el.getAttribute(attr), (v) => el.setAttribute(attr, v));
      }
    }
    for (const field of document.querySelectorAll('input, textarea')) rewrite(field.value, (v) => (field.value = v));
    rewrite(document.title, (v) => (document.title = v));
    return { found: aliases.size, left: (document.body.innerText.match(pattern) ?? []).length, faces };
  }, [set.anonymise, FACE, LOGO]);
  if (left) throw new Error(`${left} real names still showed after swapping, so it wasn't captured`);
  if (faces) throw new Error(`${faces} faces still showed after swapping, so it wasn't captured`);
  if (!found && last) console.warn(`${screen.name}: no candidate names matched ${set.anonymise.names}, so none were swapped.`);
}

async function capture(screen) {
  await page.setViewportSize(VIEWPORT);
  // A fresh profile's first load of a staff portal took up to 30s, Playwright's default.
  // One app's logged-out landing page never went quiet, so a login page may time out here; log in anyway.
  // A set whose page never goes quiet at all (Juicebox's support chat) exports `waitUntil = 'load'`, and its
  // before steps wait for the content instead.
  const waitUntil = set.waitUntil ?? 'networkidle';
  await page.goto(screen.url, { waitUntil, timeout: 60000 }).catch((err) => {
    if (!LOGIN_PAGE.test(new URL(page.url()).pathname)) throw err;
  });
  let landed = new URL(page.url());
  // An expired session: log in again with the saved login, if there is one, and carry on. A set can name the saved
  // login it uses (its `login` export); otherwise it's the one saved for the screen's host.
  const saved = LOGIN_PAGE.test(landed.pathname) && savedLogin(set.login ?? new URL(screen.url).host);
  if (saved && (await logIn(saved))) {
    // Straight after a login one app held an AI Research stream open for minutes, so the network may not
    // go quiet; the waits below still hold the capture until the page has loaded.
    await page.goto(screen.url, { waitUntil, timeout: 60000 }).catch(() => {});
    landed = new URL(page.url());
  }
  if (landed.host !== new URL(screen.url).host || LOGIN_PAGE.test(landed.pathname)) {
    throw new Error(`Landed on ${landed.host}${landed.pathname}, so you're not logged in. Copy the login profile again, or log in: npm run login -- --profile <.profile or .profile-<kind>> ${screen.url} (npm run save-login saves a login so this happens by itself).`);
  }
  if (screen.before) {
    await screen.before(page);
    await page.waitForLoadState(waitUntil);
  }
  if (!set.keepSkeletons) {
    await page
      // Only ones that show: Juicebox keeps a hidden spinner in every filter field, which cost 30s a capture.
      .waitForFunction(() => ![...document.querySelectorAll('.MuiSkeleton-root, .MuiCircularProgress-root')].some((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true })), null, { timeout: 30000 })
      .catch(() => console.warn(`${screen.name}: still loading after 30s, capturing anyway.`));
  }
  await page.waitForTimeout(500); // let open/close transitions finish
  if (screen.grow !== false) {
    const left = await growToFit(typeof screen.grow === 'string' ? screen.grow : undefined);
    if (left > 0) console.warn(`${screen.name}: still scrolls at ${page.viewportSize().height}px, so content below that is cut off.`);
  } else await scrollToTop();
  // Some search boxes type their placeholder out a letter at a time, with a cursor on the end, then delete it
  // and type the next one. Showing all of it is deliberate: wait until an empty field's placeholder is whole,
  // then hold it there, so the screenshot and the layers both show the full example.
  await page
    .waitForFunction(() => [...document.querySelectorAll('[placeholder]')].every((el) => el.value || !/[▏|]$/.test(el.placeholder)), null, { timeout: 30000 })
    .catch(() => console.warn(`${screen.name}: a placeholder was still typing itself out after 30s, capturing it part-typed.`));
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('[placeholder]')) {
      const whole = el.placeholder;
      if (!el.value) new (window.__NativeMutationObserver ?? MutationObserver)(() => el.placeholder !== whole && (el.placeholder = whole)).observe(el, { attributeFilter: ['placeholder'] });
    }
  });
  await inPage('freeze');
  // Pictures can start loading after the page has gone quiet: when a tab opens, or when growing the window brings
  // lazy ones into view. The converter fetches them again later, so the layers had pictures the screenshot didn't.
  await page
    .waitForFunction(() => [...document.images].every((img) => {
      const { top, bottom, left, right, width } = img.getBoundingClientRect();
      // A lazy one out of view never loads, below the window or off its side (a scrolling logo strip).
      return img.complete || !width || bottom < 0 || top > innerHeight || right < 0 || left > innerWidth;
    }), null, { timeout: 30000 })
    .catch(() => console.warn(`${screen.name}: images still loading after 30s, capturing anyway.`));
  await page.evaluate(() => document.fonts.ready);
  // Before any rewriting, as the reference. With everything stopped the page should hold still, but data can still
  // arrive (a tab first showing the last tab's rows), and the layers would then show rows the reference doesn't.
  // So take it again until two in a row match. Swap names before each, as the page can draw one back in between
  // (Pin's email preview did).
  await swapNames(screen);
  let shot = await page.screenshot();
  for (let tries = 1; ; tries++) {
    await page.waitForTimeout(1000);
    await swapNames(screen);
    const again = await page.screenshot();
    if (again.equals(shot)) break;
    shot = again;
    if (tries === 5) {
      console.warn(`${screen.name}: the page was still changing after 5s, capturing it anyway.`);
      break;
    }
  }
  writeFileSync(`${outDir}/${screen.name}.png`, shot);
  await page.evaluate(() => window.__observers?.forEach((o) => o.disconnect()));
  // The converter fetches fonts as it goes, and a page the screen set took offline gave it none, so every text layer was
  // dropped (oral-instructor overview-offline). Back online for it, with the page told nothing, so it doesn't redraw.
  if (!(await page.evaluate(() => navigator.onLine))) {
    await page.evaluate(() => {
      window.__holdOffline = true;
      Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false });
    });
    await page.context().setOffline(false);
  }
  await inPage('liftDialogs');
  const missing = await drawIcons();
  if (missing.length) console.warn(`${screen.name}: couldn't draw these icons, so they show as words: ${missing.join(', ')}`);
  await bakeDashes();
  await bakeImageFilters();
  await bakeMasks();
  const reverted = await prepare();
  if (reverted.length) console.warn(`${screen.name}: left out these decorations, because copying them moved the layout: ${[...new Set(reverted)].join(', ')}`);
  await swapNames(screen, true); // the page may have drawn again since the screenshot

  const result = await inPage('convert', [`${setName} / ${screen.name}`, screen.grow === false]); // the name tells frames from different sets apart on one Figma page

  if (routeError) throw routeError;
  writeFileSync(`${outDir}/${screen.name}.html`, result.html);
  const { height } = page.viewportSize();
  console.log(
    `${screen.name}: ${result.layers} layers, ${result.renamed} named after MUI components, ${height}px tall.`,
  );
}

mkdirSync(outDir, { recursive: true });
let failed = 0;
for (const screen of screens) {
  routeError = null;
  failedRequests = [];
  const note = `${outDir}/${screen.name}.failed`;
  try {
    await capture(screen);
    rmSync(`${note}.txt`, { force: true });
    rmSync(`${note}.png`, { force: true });
  } catch (err) {
    failed += 1;
    console.error(`${screen.name}: failed. ${err.message.split('\n')[0]}`);
    // A note and screenshot of why it failed, beside the screen's output. Playwright's call log can list a request's
    // headers, with the session's cookie and tokens, so header lines are left out.
    const call = err.message.replace(/\x1b\[\d+m/g, '').split('\n').filter((l) => !/^\s+- [\w-]+: /.test(l) && !/cookie|token|authorization/i.test(l));
    const loading = [...inFlight].filter((r) => ['document', 'script', 'xhr', 'fetch'].includes(r.resourceType()) && !ANALYTICS.test(r.url())).map((r) => `${r.method()} ${r.url().split('?')[0]}`);
    writeFileSync(`${note}.txt`, [`Page: ${page.url()}`, ...call.slice(0, 10), '', `Still loading: ${loading.length}`, ...loading.slice(0, 5), '', 'Failed requests, last 15:', ...[...new Set(failedRequests)].slice(-15)].join('\n') + '\n');
    await page.screenshot({ path: `${note}.png` }).catch(() => {});
  }
}
await context.close();
const where = outDir.slice(here.length);
console.log(`Next: npm run copy -- ${screens.length > 1 ? where : `${where}/${screens[0].name}.html`}, then Cmd+V in Figma.`);
process.exit(failed ? 1 : 0);
