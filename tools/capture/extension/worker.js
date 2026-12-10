// Lofting, the extension: a click on the toolbar button captures the whole page in the tab, as Figma layers, and copies them,
// for Cmd+V in Figma. The steps run in the tab (capture.js, built from tab.mjs); the worker takes the screenshots that
// only it can, for pictures with masks.

// figma.js (figma.mjs): finding the reader's Figma library. Firefox loads it as a background script before this one.
if (typeof importScripts === 'function' && typeof __figma === 'undefined') importScripts('figma.js');
// pages.js (../pages.mjs): a site's pages, and their snapshots merged into one copy. Firefox loads it before this one too.
if (typeof importScripts === 'function' && typeof __pages === 'undefined') importScripts('pages.js');

// A call that takes longer than this fails, rather than leaving the page covered and the debugger attached: a tab sent
// to the background draws no frames, so a screenshot of it can wait for ever.
const TIMED_OUT = 'timed out';
const limit = (promise, seconds) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error(TIMED_OUT)), seconds * 1000))]);

// One of tab.mjs's steps, in the tab. An error there comes back as this step's error. No result at all means the
// page it ran in is gone.
const GONE = 'gone';
const step = (tabId, name, arg, seconds = 180) =>
  limit(chrome.scripting
    .executeScript({ target: { tabId }, args: [name, arg ?? null], func: async (name, arg) => {
      try {
        return { ok: await __capture[name](arg) };
      } catch (err) {
        return { error: String(err?.message ?? err) };
      }
    } })
    .then((frames) => {
      const result = frames?.[0]?.result;
      if (!result) throw new Error(GONE);
      if ('error' in result) throw new Error(result.error);
      return result.ok;
    }), seconds);

// Just the picture's box, wherever it is on the page, at the screen's own resolution: through the debugger, which
// captureVisibleTab can't see past, and without drawing the rest of a tall page. The page needs a frame to show a change
// before a screenshot.
async function shoot(debuggee, { x, y, width, height }, scale) {
  await new Promise((r) => setTimeout(r, 150));
  const clip = { x, y, width, height, scale };
  const { data } = await limit(chrome.debugger.sendCommand(debuggee, 'Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true }), 30);
  return `data:image/png;base64,${data}`;
}

// Grow the viewport until no panel scrolls, as capture.mjs grows its window: an app that scrolls a panel, not the
// page (MUI's dashboard), showed 842px of 1,745. Panels with a fixed height don't grow with it, so stop, and undo the
// last step, as soon as growing stops helping. A real browser draws the whole viewport, which costs memory (a 43,000px
// one at 2x ran it out), so grow in steps and price each before taking it: drawn at the screen's density if the memory
// free now covers it, at 1x (a quarter of the cost; the same layout, though a page offering pictures at two resolutions
// may switch to its 1x ones) if only that fits, and not at all if neither does, with a note saying where it stopped.
const STEP = 4000;
async function grow(tabId, debuggee, { width, height, dpr, mobile }) {
  const cost = (h, scale) => width * scale * h * scale * 4 * 2; // 4 bytes a pixel, drawn twice over
  let scale = 0; // the screen's own
  const size = (h) => limit(chrome.debugger.sendCommand(debuggee, 'Emulation.setDeviceMetricsOverride', { width, height: h, deviceScaleFactor: scale, mobile }), 30);
  let [shown, extra] = [height, await step(tabId, 'overflow')];
  while (extra > 0) {
    const next = shown + Math.min(extra, STEP);
    const { availableCapacity } = await chrome.system.memory.getInfo();
    if (cost(next, dpr) > availableCapacity) scale = 1;
    if (cost(next, 1) > availableCapacity) return `Stopped growing the page at ${shown}px, as the computer was short of memory: a panel below that is cut off.`;
    await size(next);
    await new Promise((r) => setTimeout(r, 300));
    const left = await step(tabId, 'overflow');
    if (left >= extra) {
      await size(shown); // growing didn't help: a panel with a fixed height
      break;
    }
    [shown, extra] = [next, left];
  }
  return null;
}

// A screenshot over white and one over black give the picture with its transparency: a pixel of colour c and opacity a
// shows as c·a + 255(1 - a) over white and c·a over black. capture.mjs gets this from Playwright's transparent screenshot.
async function matte([white, black], { left, top, width, height }, scale) {
  const [x, y] = [left, top].map((v) => Math.round(v * scale));
  const [w, h] = [width, height].map((v) => Math.max(1, Math.round(v * scale)));
  const crop = async (url) => {
    const g = new OffscreenCanvas(w, h).getContext('2d');
    g.drawImage(await createImageBitmap(await (await fetch(url)).blob()), -x, -y);
    return g.getImageData(0, 0, w, h);
  };
  const [over, under] = await Promise.all([white, black].map(crop));
  const [a, b] = [over.data, under.data];
  for (let i = 0; i < a.length; i += 4) {
    const alpha = Math.min(255, Math.max(0, 255 - (a[i] - b[i] + a[i + 1] - b[i + 1] + a[i + 2] - b[i + 2]) / 3));
    for (let k = 0; k < 3; k++) b[i + k] = alpha ? Math.min(255, (b[i + k] * 255) / alpha) : 0;
    b[i + 3] = alpha;
  }
  const canvas = new OffscreenCanvas(w, h);
  canvas.getContext('2d').putImageData(under, 0, 0);
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:image/png;base64,${btoa(text)}`;
}

// The capture goes on the clipboard as HTML, which is what Figma reads on paste, from a copy event in the tab.
function copy(html) {
  const put = (e) => (e.clipboardData.setData('text/html', html), e.preventDefault());
  document.addEventListener('copy', put, { once: true, capture: true });
  if (document.execCommand('copy')) return;
  document.removeEventListener('copy', put, { capture: true }); // or the reader's next Cmd+C would copy the capture
  throw new Error("Chrome didn't let the capture onto the clipboard.");
}

// Firefox gives extensions no debugger. There the page isn't grown, so a panel that scrolls inside it is cut off; masked
// pictures and other sites' pictures that won't share themselves are left as they are; and the picture over the window
// is the tab's own screenshot.
const DEBUGGER = !!chrome.debugger;

// The helper on the reader's Mac (helper/install.sh), which takes Chrome's label off a copy so Figma's desktop app takes
// one carrying a library's components. Null when it isn't installed, or this browser can't reach one.
const HELPER = 'dev.lofting.capture_clipboard';
const USE_HELPER = true; // with "nativeMessaging" in manifest.json, helper/ in pack.mjs and OFFER_HELPER in options.js
const helper = (message) =>
  new Promise((resolve) => (chrome.runtime.sendNativeMessage ? chrome.runtime.sendNativeMessage(HELPER, message, (r) => resolve(chrome.runtime.lastError ? null : r)) : resolve(null)));

// The Figma library the page's components paste as: found by itself in the reader's signed-in Figma, among the libraries
// they can use, as the one with most of the page's components (figma.mjs); failing that, the one linked in the options
// (options.html, library.mjs). Null for none. What's read of each component set is kept, so a set is read once a version.
const chosenLibrary = () => chrome.storage.local.get('library').then(({ library }) => library ?? null, () => null);
async function findLibrary(tabId) {
  const names = await step(tabId, 'componentNames').catch(() => []);
  if (!names.length) return null;
  const { figmaSets: cache = {} } = await chrome.storage.local.get('figmaSets').catch(() => ({}));
  const found = await limit(__figma.findLibrary(names, { cache }), 60).catch(() => null);
  await chrome.storage.local.set({ figmaSets: cache }).catch(() => {});
  return found ?? (await chosenLibrary());
}

// layers: also our finished layers, which only check-native.mjs reads. library: a library's table, in place of the one
// found or chosen in the options. copying: false leaves the clipboard alone, for the whole site, which copies its pages
// as one.
// width: the page's width in CSS pixels, in place of the window's; theme: 'light' or 'dark', in place of the system's.
// Both through the debugger, so Chrome only, and the window itself never changes.
// part: the reader picks a part of the page first (tab.mjs's pick()), and only that is copied.
async function capture(tab, { layers = false, library, copying = true, width, theme, part = false } = {}) {
  const target = { tabId: tab.id };
  const debuggee = { tabId: tab.id };
  await chrome.scripting.executeScript({ target, files: ['capture.js'] });
  await step(tab.id, 'fresh'); // before anything shows or grows
  if (part && !(await step(tab.id, 'pick', null, 5 * 60 + 10))) throw new Error(UNPICKED);
  const kits = await step(tab.id, 'kits').catch(() => []); // for count(), before the capture rewrites the page
  // Meanwhile: whether components can paste as instances at all, through the helper (our own layers, without Chrome's
  // label) or Figma's own switch (the snapshot's tags), and if so, the library.
  const stripping = USE_HELPER ? helper({ ping: true }).then((r) => r?.ok === true) : Promise.resolve(false);
  const switched = library ? Promise.resolve(true) : limit(__figma.linksComponents(), 30).catch(() => false);
  const linking = library ? Promise.resolve(library) : Promise.all([stripping, switched]).then(([s, w]) => (s || w ? findLibrary(tab.id) : null));
  // Chrome shows "started debugging this browser" while it's attached, so only for the capture.
  if (DEBUGGER) await chrome.debugger.attach(debuggee, '1.3');
  const notes = [];
  try {
    // A picture of the window over it, so the reader doesn't watch the capture scroll down the page. Only for show.
    const picture = DEBUGGER
      ? limit(chrome.debugger.sendCommand(debuggee, 'Page.captureScreenshot', { format: 'jpeg', quality: 85 }), 30).then(({ data }) => data)
      : chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 85 }).then((url) => url.split(',')[1]);
    const covered = await picture.then((data) => step(tab.id, 'coverUp', data, 30)).then(() => true, () => false);
    const mobile = !!width && width < 600; // a phone's width lays out as a phone, honouring the page's viewport tag
    if (DEBUGGER && theme) await chrome.debugger.sendCommand(debuggee, 'Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
    if (DEBUGGER && width) {
      const { height } = await step(tab.id, 'viewport');
      await chrome.debugger.sendCommand(debuggee, 'Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 0, mobile });
    }
    if (DEBUGGER && (theme || width)) await new Promise((r) => setTimeout(r, 500)); // the page lays itself out again
    const view = { ...(await step(tab.id, 'viewport')), mobile };
    const { dpr } = view;
    if (DEBUGGER) notes.push(await grow(tab.id, debuggee, view));
    else if ((await step(tab.id, 'overflow')) > 0) notes.push("Firefox can't enlarge the page, so a panel that scrolls inside it is cut off where it ends on screen.");
    // The page's own animation loop runs in the page's world; tab.mjs runs in the extension's, so stop it here, after
    // the page has laid itself out at the new size.
    await chrome.scripting.executeScript({ target, world: 'MAIN', func: () => void (window.requestAnimationFrame = () => 0) });
    const { masks } = await step(tab.id, 'before');
    if (!DEBUGGER && masks) notes.push(`${masks} picture${masks > 1 ? 's' : ''} drawn through a mask, or drawn by the page itself (a canvas or video), may come out unmasked or blank: Firefox can't screenshot ${masks > 1 ? 'them' : 'it'} for an extension.`);
    for (let i = 0; i < (DEBUGGER ? masks : 0); i++) {
      const shots = [];
      let at;
      for (const background of ['#fff', '#000']) {
        at = await step(tab.id, 'solo', [i, background]);
        if (!at) break; // no size, so nothing to show
        shots.push(await shoot(debuggee, at, dpr));
      }
      await step(tab.id, 'unmask', [i, at && (await matte(shots, { left: 0, top: 0, width: at.width, height: at.height }, dpr))]);
    }
    const others = DEBUGGER ? await step(tab.id, 'otherSites') : [];
    if (others.length) await step(tab.id, 'give', await cached(debuggee, others));
    library = await linking;
    const how = { tag: await switched, strip: await stripping };
    return { ...(await finish(tab, target, layers, library, how, copying)), notes: notes.filter(Boolean), covered, library: library?.name, kits, helper: how.strip };
  } finally {
    if (DEBUGGER) {
      await chrome.debugger.sendCommand(debuggee, 'Emulation.clearDeviceMetricsOverride').catch(() => {});
      if (theme) await chrome.debugger.sendCommand(debuggee, 'Emulation.setEmulatedMedia', { features: [] }).catch(() => {});
      await new Promise((r) => setTimeout(r, 100)); // the page back at its own size before it scrolls back
    }
    await step(tab.id, 'uncover', null, 30).catch(() => {});
    if (DEBUGGER) await chrome.debugger.detach(debuggee).catch(() => {});
  }
}

// Pictures from another site that won't let the page read them, from the browser's cache through the debugger: the page
// has them already, so nothing is fetched again. Before after() rewrites the page, which lets the cache drop them.
async function cached(debuggee, urls) {
  await chrome.debugger.sendCommand(debuggee, 'Page.enable');
  const { frameTree } = await chrome.debugger.sendCommand(debuggee, 'Page.getResourceTree');
  const types = new Map(frameTree.resources.map((r) => [r.url, r.mimeType]));
  const blobs = {};
  const frameId = frameTree.frame.id;
  const send = (method, params) => limit(chrome.debugger.sendCommand(debuggee, method, params), 30);
  // Gone from the cache (a long page holds many), so fetched again as DevTools does, which no site's sharing rules stop.
  const again = async (url) => {
    const { resource } = await send('Network.loadNetworkResource', { frameId, url, options: { disableCache: false, includeCredentials: true } });
    if (!resource.success) throw new Error(resource.netErrorName);
    let [data, base64Encoded] = ['', false];
    for (let eof = false; !eof; ) ({ data: data, base64Encoded, eof } = await send('IO.read', { handle: resource.stream }).then((c) => ({ ...c, data: data + c.data })));
    await send('IO.close', { handle: resource.stream });
    return { content: data, base64Encoded };
  };
  for (const url of urls) {
    try {
      const { content, base64Encoded } = await send('Page.getResourceContent', { frameId, url }).catch(() => again(url));
      const data = base64Encoded ? content : btoa(unescape(encodeURIComponent(content))); // an SVG comes back as text
      blobs[url] = { type: types.get(url) ?? '', base64Blob: `data:application/octet-stream;base64,${data}` };
    } catch {} // left out
  }
  return blobs;
}

// The clipboard gets the snapshot, which both Figma apps take from Chrome. With the helper and a library found by
// itself (whose sets can be read whole, figma.mjs), it gets our own layers with the library's instances in them instead,
// and the helper takes Chrome's label off, since Figma's desktop app drops our layers while it's on.
async function finish(tab, target, layers, library, { tag = true, strip = false } = {}, copying = true) {
  const instances = copying && strip && !!library?.versions;
  const result = await step(tab.id, 'after', [tab.title || new URL(tab.url).host, instances ? 'page' : layers, library, tag]);
  if (!copying) return { ...result, made: 0 };
  let made = 0;
  if (instances && result.html && result.instances.length) {
    try {
      const swapped = await limit(__figma.withInstances(result.html, result.instances, library), 120);
      await chrome.scripting.executeScript({ target, args: [swapped.html], func: copy });
      if ((await helper({ strip: true }))?.ok) made = swapped.made;
    } catch {} // the snapshot, below
  }
  if (!made) await chrome.scripting.executeScript({ target, args: [result.snapshot], func: copy });
  return { ...result, made };
}
self.capture = capture; // for check-native.mjs

const show = (tabId, text, color, title) =>
  Promise.all([chrome.action.setBadgeText({ tabId, text }), chrome.action.setBadgeBackgroundColor({ tabId, color }), chrome.action.setTitle({ tabId, title })]);

// A failure, or news the page couldn't show, opens the toolbar button's pop-up with it. The pop-up is set for this one
// opening (status.js puts it back), since while a tab has one, a click opens it instead of capturing. Chrome opens it
// only in the window in front; otherwise the badge's ! waits, and a click on it opens the pop-up.
// site: a page's address, to offer to copy its whole site.
async function popUp(tabId, title, text, site, rate) {
  await chrome.action.setPopup({ tabId, popup: `status.html?${new URLSearchParams({ tab: tabId, title, text, ...(site && { site }), ...(rate && { rate }) })}` }).catch(() => {});
  const { windowId } = await chrome.tabs.get(tabId).catch(() => ({}));
  if (windowId) await chrome.action.openPopup({ windowId }).catch(() => {});
}

// Chrome's own errors: what kind each is, for count(), and in words that say what happened and what to do.
const RELOAD = 'Reload the tab, then try again.';
function cause(message) {
  if (/cannot be scripted|Cannot access (a |contents of )|must request permission/i.test(message)) return 'blocked';
  if (/Another debugger is already attached/i.test(message)) return 'inspected';
  if (/not attached|Detached while/i.test(message)) return 'cancelled';
  if (message === GONE || /No tab with id|was removed|No frame/i.test(message)) return 'gone';
  if (message === TIMED_OUT) return 'timeout';
  if (message.includes('captured already')) return 'again';
  if (message === REFUSED) return 'refused';
  return 'other';
}
const REFUSED = 'refused';
const UNPICKED = 'unpicked'; // the reader cancelled "Copy part of the page": nothing to say
const PLAIN = {
  blocked: "Chrome doesn't let extensions capture this page. Its own pages, the Chrome Web Store, PDFs and files on your computer can't be captured.",
  inspected: 'DevTools, or another tool, is already inspecting this tab. Close it, then try again.',
  cancelled: `The capture was cancelled from Chrome's "started debugging this browser" bar. ${RELOAD}`,
  gone: 'The tab was closed, or went to another page, during the capture.',
  timeout: `The capture stopped responding. Keep the tab in front while it captures. ${RELOAD}`,
  refused: "To copy the whole site, Lofting needs to open the site's other pages in this tab. Choose Allow when it asks.",
};
function plain(message) {
  const kind = cause(message);
  return kind === 'again' ? message : PLAIN[kind] ?? `${message || 'Something went wrong.'} ${RELOAD}`;
}

// One anonymous count a capture, to lofting.dev (site/worker.js): whether it worked or what kind of failure, how big,
// which UI libraries, whether components pasted as instances, and the version and browser. No address, title or content
// of the page, and nothing that tells one reader from another. Off in the options; in Firefox, off unless the reader
// left Firefox's own "technical and interaction data" choice on. Never from an unpacked copy (ours, and the checks').
const COUNT = 'https://lofting.dev/count';
async function counting() {
  if ((await chrome.management?.getSelf?.().catch(() => null))?.installType !== 'normal') return false;
  if (!DEBUGGER) return !!(await chrome.permissions.getAll()).data_collection?.includes('technicalAndInteraction');
  return (await chrome.storage.local.get('counts')).counts !== false;
}
async function count(fields) {
  try {
    if (!(await counting())) return;
    const body = JSON.stringify({ v: chrome.runtime.getManifest().version, browser: DEBUGGER ? 'chrome' : 'firefox', ...fields });
    await fetch(COUNT, { method: 'POST', body }); // as text/plain, so no CORS preflight and no host permission
  } catch {} // a count is never worth an error
}

// Tabs being captured, so a second click waits for the first. Kept for the session too: Chrome can stop the worker
// mid-capture, and the next one to start says so on that tab.
const capturing = new Set();
const stale = chrome.storage.session.get('capturing').then(async ({ capturing: left = [] }) => {
  for (const tabId of left) {
    await chrome.scripting.executeScript({ target: { tabId }, func: () => document.querySelectorAll('[data-capture-cover]').forEach((el) => el.remove()) }).catch(() => {});
    await show(tabId, '!', '#c62828', 'The capture stopped part way.').catch(() => {});
    await chrome.action.setPopup({ tabId, popup: `status.html?${new URLSearchParams({ tab: tabId, title: "Couldn't capture this page", text: `The capture stopped part way. ${RELOAD}` })}` }).catch(() => {});
  }
  await chrome.storage.session.set({ capturing: [] });
});
const remember = () => chrome.storage.session.set({ capturing: [...capturing] });

// Once, after the third page copied: a link to the store's reviews, which is how others find Lofting. Only how many
// copies have worked is kept, up to that third one, in local storage.
const RATE_AFTER = 3;
const RATE_TEXT = "Lofting is free. If it's been useful, a rating in the store helps other people find it.";
const CHROME_REVIEWS = 'https://chromewebstore.google.com/detail/bmjakekghfkgkamicoldfpnbkopfdfli/reviews';
const FIREFOX_REVIEWS = 'https://addons.mozilla.org/firefox/addon/lofting/reviews/';
async function rateNow() {
  const { copies = 0 } = await chrome.storage.local.get('copies').catch(() => ({}));
  if (copies >= RATE_AFTER) return false;
  await chrome.storage.local.set({ copies: copies + 1 }).catch(() => {});
  return copies + 1 === RATE_AFTER;
}

async function run(tab, options = {}) {
  await stale;
  if (capturing.has(tab.id)) return;
  capturing.add(tab.id);
  await remember();
  await show(tab.id, '…', '#777', 'Capturing…');
  const started = Date.now();
  const seconds = () => Math.round((Date.now() - started) / 1000);
  try {
    // A tab copied already holds the rewritten page, so it's reloaded and copied afresh, as the reader would have to.
    const result = await capture(tab, options).catch(async (err) => {
      if (!String(err?.message).includes('captured already')) throw err;
      await show(tab.id, '…', '#777', 'Reloading, then capturing…');
      return capture(await go(tab.id), options);
    });
    const { layers, missing, reverted, notes: limits, unfetched, components, made, library, kits, helper } = result;
    count({ ok: true, layers, components, instances: made, kits, helper, library: !!library, notes: limits.length, seconds: seconds() });
    const notes = [
      ...limits,
      made
        ? `${made} component${made > 1 ? 's' : ''} will paste as instances of ${library ?? 'your library'}'s components.`
        : components && `${components} component${components > 1 ? 's' : ''} will paste as ${library ?? 'library'} instances, if your Figma file has that library.`,
      missing.length && `Some icons came out as their names, not pictures: ${missing.join(', ')}.`,
      unfetched.length && `${unfetched.length} picture${unfetched.length > 1 ? 's' : ''} from other sites couldn't be read, so ${unfetched.length > 1 ? 'they were' : 'it was'} left out.`,
      reverted.length && `A few decorations were left out, as copying them moved the layout: ${reverted.join(', ')}.`,
    ].filter(Boolean);
    const text = ['Paste into Figma with Cmd+V.', ...notes, 'The capture changed this tab: reload it before using it again.'].join('\n');
    await show(tab.id, '✓', '#0a7d4f', `Copied ${layers} elements. ${text}`);
    const fromSite = await copiedFrom(tab.url);
    const offer = fromSite === 2 && `You've copied 2 pages from ${__pages.host(tab.url)}. Copy the whole site? You'll see its pages and pick which to copy, into one paste.`;
    const noticed = await step(tab.id, 'notice', `Copied. ${text}`, 10).then(() => true, () => false);
    if (offer) await popUp(tab.id, 'Copied', `${text}\n\n${offer}`, tab.url);
    else if (await rateNow()) await popUp(tab.id, 'Copied', `${text}\n\n${RATE_TEXT}`, null, DEBUGGER ? CHROME_REVIEWS : FIREFOX_REVIEWS);
    else if (!noticed) await popUp(tab.id, 'Copied', text);
  } catch (err) {
    if (err?.message === UNPICKED) return void (await show(tab.id, '', '#777', chrome.runtime.getManifest().action.default_title).catch(() => {}));
    count({ ok: false, error: cause(String(err?.message ?? err)), seconds: seconds() });
    const text = plain(String(err?.message ?? err));
    await show(tab.id, '!', '#c62828', `Couldn't capture this page. ${text}`).catch(() => {});
    await popUp(tab.id, "Couldn't capture this page", text);
  } finally {
    capturing.delete(tab.id);
    await remember();
  }
}
self.run = run; // for check-native.mjs

chrome.action.onClicked.addListener((tab) => run(tab)); // the toolbar button, or its shortcut (manifest.json's commands)

// The whole site, from the toolbar button's right-click menu, or offered after a second page from one site: once the
// reader allows it to open the site's pages, a window (choose.html) shows the site's pages, one of each kind
// (pages.mjs), for the reader to pick from. The pages picked are captured in this tab one after another and copied as one
// paste: a frame per page, side by side, named by its address. The tab then goes back to the page it was on.
const SITE_PAGES = 10; // picked to begin with, in the chooser
const SITE = 'site';
// Also in the button's menu, in Chrome: this page at another width, or in light or dark mode.
const WIDTHS = { phone: ['Phone', 390], tablet: ['Tablet', 768], laptop: ['Laptop', 1280], desktop: ['Desktop', 1440] };
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: 'part', title: 'Copy part of the page', contexts: ['action'] });
  chrome.contextMenus.create({ id: SITE, title: 'Copy the whole site', contexts: ['action'] });
  if (!DEBUGGER) return;
  chrome.contextMenus.create({ id: 'width', title: 'Copy at another width', contexts: ['action'] });
  for (const [id, [name, px]] of Object.entries(WIDTHS)) chrome.contextMenus.create({ id, parentId: 'width', title: `${name} (${px}px)`, contexts: ['action'] });
  chrome.contextMenus.create({ id: 'theme', title: 'Copy in light or dark mode', contexts: ['action'] });
  chrome.contextMenus.create({ id: 'light', parentId: 'theme', title: 'Light mode', contexts: ['action'] });
  chrome.contextMenus.create({ id: 'dark', parentId: 'theme', title: 'Dark mode', contexts: ['action'] });
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab) return;
  if (info.menuItemId === 'part') return run(tab, { part: true });
  if (WIDTHS[info.menuItemId]) return run(tab, { width: WIDTHS[info.menuItemId][1] });
  if (['light', 'dark'].includes(info.menuItemId)) return run(tab, { theme: info.menuItemId });
  if (info.menuItemId !== SITE) return;
  const url = info.pageUrl || tab.url;
  if (!/^https?:/.test(url ?? '')) return site({ ...tab, url }, null);
  // Asked straight away: Firefox lets an extension ask only from the click itself, before anything else waits.
  chrome.permissions.request({ origins: [`${new URL(url).origin}/*`] }).then((ok) => choose({ ...tab, url }, ok), () => choose({ ...tab, url }, false));
});

// The chooser, once the reader allowed it; else why not, as for any failed copy.
async function choose(tab, allowed) {
  if (!allowed) return site(tab, allowed);
  await chrome.windows.create({ url: chrome.runtime.getURL(`choose.html?${new URLSearchParams({ tab: tab.id, url: tab.url, picked: SITE_PAGES })}`), type: 'popup', width: 1040, height: 780 });
}

// The site's pages, one of each kind: from its sitemap, else from the links on the page in the tab.
async function find(tabId, url) {
  let urls = await __pages.fromSitemaps(new URL(url).origin);
  const from = urls.length > 1 ? 'sitemap' : 'links';
  if (from === 'links') {
    // The menu's links first: the site's main pages, so they come first among pages as deep.
    const func = () => [...document.querySelectorAll('nav a[href], header a[href], [role=navigation] a[href]'), ...document.links].map((a) => a.href);
    const [frame] = await chrome.scripting.executeScript({ target: { tabId }, func });
    urls = [...urls, ...(frame?.result ?? [])];
  }
  const pages = __pages.pick([new URL('/', url).href, url, ...urls], url, 500); // home, linked or not
  return { from, found: urls.length, pages: await __pages.settle(pages, url, { credentials: 'include' }) };
}

// Sends the tab to url, or reloads it without one, and waits for the page to load, and a moment more for its scripts to
// draw it.
async function go(tabId, url) {
  let on;
  const loaded = new Promise((resolve) => chrome.tabs.onUpdated.addListener((on = (id, change) => id === tabId && change.status === 'complete' && resolve())));
  try {
    await (url ? chrome.tabs.update(tabId, { url }) : chrome.tabs.reload(tabId));
    await limit(loaded, 60);
  } finally {
    chrome.tabs.onUpdated.removeListener(on);
  }
  await new Promise((r) => setTimeout(r, 1500));
  return chrome.tabs.get(tabId);
}

// How many pages this browser session has copied from url's site, counting this one: on the second, the whole site is
// offered (once a site). Only the site's name is kept, in session storage, which the browser clears when it closes.
async function copiedFrom(url) {
  if (!/^https?:/.test(url ?? '')) return 0;
  const { copied = {} } = await chrome.storage.session.get('copied').catch(() => ({}));
  const site = __pages.host(url);
  copied[site] = (copied[site] ?? 0) + 1;
  await chrome.storage.session.set({ copied }).catch(() => {});
  return copied[site];
}

// The pop-up's "Copy the whole site" (status.js), with the reader's answer to the permission it asked for; the chooser
// asking for the site's pages; and the chooser's "Copy", with the pages picked.
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const { offer, find: finding, copy: copying } = message ?? {};
  const tabOf = (m) => chrome.tabs.get(m.tab).then((t) => ({ ...t, url: m.url }));
  if (offer) tabOf(offer).then((t) => choose(t, offer.allowed), () => {});
  if (copying) tabOf(copying).then((t) => site(t, true, copying.pages), () => {});
  if (finding) {
    find(finding.tab, finding.url).then(reply, (err) => reply({ error: String(err?.message ?? err) }));
    return true; // replies later
  }
});

// allowed: the reader's answer, or null for a page that isn't on the web (Chrome's own, a file). picked: the pages chosen
// in the chooser; without them, the first SITE_PAGES the site has.
async function site(tab, allowed, picked) {
  await stale;
  if (capturing.has(tab.id)) return;
  capturing.add(tab.id);
  await remember();
  await show(tab.id, '…', '#777', 'Finding the pages…');
  const started = Date.now();
  const seconds = () => Math.round((Date.now() - started) / 1000);
  const back = tab.url;
  let away = false; // the tab is on another of the site's pages
  try {
    if (allowed === null) throw new Error('Cannot access contents of the page');
    if (!allowed) throw new Error(REFUSED);
    const origin = new URL(back).origin;
    const pages = picked ?? (await find(tab.id, back)).pages.slice(0, SITE_PAGES);
    // The capture needs the tab drawn, so in front of its window, and its window in front of the chooser.
    await chrome.tabs.update(tab.id, { active: true }).catch(() => {});
    await chrome.windows.update(tab.windowId, { focused: true }).catch(() => {});
    const [htmls, names, skipped, kits] = [[], [], [], new Set()];
    let layers = 0;
    for (const [i, page] of pages.entries()) {
      await show(tab.id, `${i + 1}/${pages.length}`, '#777', `Copying page ${i + 1} of ${pages.length}…`);
      try {
        away = true;
        const result = await capture(await go(tab.id, new URL(page.path, origin).href), { copying: false });
        htmls.push(result.snapshot);
        names.push(page.label);
        layers += result.layers;
        result.kits.forEach((k) => kits.add(k));
      } catch (err) {
        if (['cancelled', 'inspected'].includes(cause(String(err?.message ?? err)))) throw err; // the reader stopped it
        skipped.push(page.path);
      }
    }
    await go(tab.id, back);
    away = false;
    if (!htmls.length) throw new Error("None of the site's pages could be copied.");
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, args: [__pages.merge(htmls, names, __pages.host(back))], func: copy });
    count({ ok: true, pages: htmls.length, layers, kits: [...kits], seconds: seconds() });
    const text = [
      `Copied ${htmls.length} page${htmls.length > 1 ? 's' : ''} of ${__pages.host(back)}, side by side. Paste into Figma with Cmd+V.`,
      names.some((n) => n.includes(' like it)')) && 'Pages made from the same template were copied once; their frames say how many there are.',
      skipped.length && `Couldn't copy ${skipped.join(', ')}.`,
    ].filter(Boolean).join('\n');
    await show(tab.id, '✓', '#0a7d4f', text);
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['capture.js'] }).catch(() => {});
    await step(tab.id, 'notice', text, 10).catch(() => popUp(tab.id, 'Copied', text));
  } catch (err) {
    if (away) await go(tab.id, back).catch(() => {});
    count({ ok: false, pages: 0, error: cause(String(err?.message ?? err)), seconds: seconds() });
    const text = plain(String(err?.message ?? err));
    await show(tab.id, '!', '#c62828', `Couldn't copy the site. ${text}`).catch(() => {});
    await popUp(tab.id, "Couldn't copy the site", text);
  } finally {
    capturing.delete(tab.id);
    await remember();
  }
}
self.site = site; // for check-site-extension.mjs
