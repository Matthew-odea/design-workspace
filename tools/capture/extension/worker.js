// Capture to Figma: a click on the toolbar button captures the whole page in the tab, as Figma layers, and copies them,
// for Cmd+V in Figma. The steps run in the tab (capture.js, built from tab.mjs); the worker takes the screenshots that
// only it can, for pictures with masks.

// One of tab.mjs's steps, in the tab. An error there comes back as this step's error.
const step = (tabId, name, arg) =>
  chrome.scripting
    .executeScript({ target: { tabId }, args: [name, arg ?? null], func: async (name, arg) => {
      try {
        return { ok: await __capture[name](arg) };
      } catch (err) {
        return { error: err.message };
      }
    } })
    .then(([{ result }]) => {
      if (result?.error) throw new Error(result.error);
      return result?.ok;
    });

// Just the picture's box, wherever it is on the page, at the screen's own resolution: through the debugger, which
// captureVisibleTab can't see past, and without drawing the rest of a tall page. The page needs a frame to show a change
// before a screenshot.
async function shoot(debuggee, { x, y, width, height }, scale) {
  await new Promise((r) => setTimeout(r, 150));
  const clip = { x, y, width, height, scale };
  const { data } = await chrome.debugger.sendCommand(debuggee, 'Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
  return `data:image/png;base64,${data}`;
}

// Grow the viewport until no panel scrolls, as capture.mjs grows its window: an app that scrolls a panel, not the
// page (MUI's dashboard), showed 842px of 1,745. Panels with a fixed height don't grow with it, so stop, and undo the
// last step, as soon as growing stops helping. A real browser draws the whole viewport, which costs memory (a 43,000px
// one at 2x ran it out), so grow in steps and price each before taking it: drawn at the screen's density if the memory
// free now covers it, at 1x (a quarter of the cost; the same layout, though a page offering pictures at two resolutions
// may switch to its 1x ones) if only that fits, and not at all if neither does, with a note saying where it stopped.
const STEP = 4000;
async function grow(tabId, debuggee) {
  const { width, height, dpr } = await step(tabId, 'viewport');
  const cost = (h, scale) => width * scale * h * scale * 4 * 2; // 4 bytes a pixel, drawn twice over
  let scale = 0; // the screen's own
  const size = (h) => chrome.debugger.sendCommand(debuggee, 'Emulation.setDeviceMetricsOverride', { width, height: h, deviceScaleFactor: scale, mobile: false });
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
  if (!document.execCommand('copy')) throw new Error("Chrome didn't let the capture onto the clipboard.");
}

async function capture(tab) {
  const target = { tabId: tab.id };
  const debuggee = { tabId: tab.id };
  await chrome.scripting.executeScript({ target, files: ['capture.js'] });
  // Chrome shows "started debugging this browser" while it's attached, so only for the capture.
  await chrome.debugger.attach(debuggee, '1.3');
  try {
    // A picture of the window over it, so the reader doesn't watch the capture scroll down the page. Only for show.
    const { data } = await chrome.debugger.sendCommand(debuggee, 'Page.captureScreenshot', { format: 'jpeg', quality: 85 });
    const covered = await step(tab.id, 'coverUp', data).then(() => true, () => false);
    const { dpr } = await step(tab.id, 'viewport');
    const grown = await grow(tab.id, debuggee);
    // The page's own animation loop runs in the page's world; tab.mjs runs in the extension's, so stop it here, after
    // the page has laid itself out at the new size.
    await chrome.scripting.executeScript({ target, world: 'MAIN', func: () => void (window.requestAnimationFrame = () => 0) });
    const { masks } = await step(tab.id, 'before');
    for (let i = 0; i < masks; i++) {
      const shots = [];
      let at;
      for (const background of ['#fff', '#000']) {
        at = await step(tab.id, 'solo', [i, background]);
        if (!at) break; // no size, so nothing to show
        shots.push(await shoot(debuggee, at, dpr));
      }
      await step(tab.id, 'unmask', [i, at && (await matte(shots, { left: 0, top: 0, width: at.width, height: at.height }, dpr))]);
    }
    return { ...(await finish(tab, target)), grown, covered };
  } finally {
    await chrome.debugger.sendCommand(debuggee, 'Emulation.clearDeviceMetricsOverride').catch(() => {});
    await new Promise((r) => setTimeout(r, 100)); // the page back at its own size before it scrolls back
    await step(tab.id, 'uncover').catch(() => {});
    await chrome.debugger.detach(debuggee).catch(() => {});
  }
}

async function finish(tab, target) {
  const result = await step(tab.id, 'after', tab.title || new URL(tab.url).host);
  // The clipboard gets the snapshot, which both Figma apps take from Chrome; result.html, our finished layers, is for
  // check-native.mjs, since Figma's desktop app drops those from a Chrome copy.
  await chrome.scripting.executeScript({ target, args: [result.snapshot], func: copy });
  return result;
}
self.capture = capture; // for check-native.mjs

const show = (tabId, text, color, title) =>
  Promise.all([chrome.action.setBadgeText({ tabId, text }), chrome.action.setBadgeBackgroundColor({ tabId, color }), chrome.action.setTitle({ tabId, title })]);

chrome.action.onClicked.addListener(async (tab) => {
  await show(tab.id, '…', '#777', 'Capturing…');
  try {
    const { layers, missing, reverted, grown } = await capture(tab);
    const notes = [grown, missing.length && `Icons left as words: ${missing.join(', ')}.`, reverted.length && `Left out, as copying them moved the layout: ${reverted.join(', ')}.`].filter(Boolean);
    await show(tab.id, '✓', '#0a7d4f', [`Copied ${layers} elements. Paste into Figma with Cmd+V.`, ...notes, 'Reload the tab before using it again: the capture rewrote it.'].join('\n'));
    await step(tab.id, 'notice', ['Copied. Paste into Figma with Cmd+V.', ...notes].join('\n')).catch(() => {});
  } catch (err) {
    await show(tab.id, '!', '#c62828', `Couldn't capture this tab: ${err.message}`);
    await step(tab.id, 'notice', `Couldn't capture this page: ${err.message}`).catch(() => {});
  }
});
