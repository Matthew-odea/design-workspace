// Capture to Figma: a click on the toolbar button captures the top of the tab, one window high, as Figma layers and copies them,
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

// Chrome takes at most two screenshots a second, and the page needs a frame to show a change before one.
let lastShot = 0;
async function shoot(windowId) {
  await new Promise((r) => setTimeout(r, Math.max(150, lastShot + 550 - Date.now())));
  lastShot = Date.now();
  return chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
}

// A screenshot over white and one over black give the picture with its transparency: a pixel of colour c and opacity a
// shows as c·a + 255(1 - a) over white and c·a over black. capture.mjs gets this from Playwright's transparent screenshot.
async function matte([white, black], { left, top, width, height }, scale) {
  const [x, y, w, h] = [left, top, width, height].map((v) => Math.max(1, Math.round(v * scale)));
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
  await chrome.scripting.executeScript({ target, files: ['capture.js'] });
  // The page's own animation loop runs in the page's world; tab.mjs runs in the extension's, so stop it here.
  await chrome.scripting.executeScript({ target, world: 'MAIN', func: () => void (window.requestAnimationFrame = () => 0) });
  const { masks, scale } = await step(tab.id, 'before');
  for (let i = 0; i < masks; i++) {
    const shots = [];
    let at;
    for (const background of ['#fff', '#000']) {
      at = await step(tab.id, 'solo', [i, background]);
      if (!at) break; // out of view, so not in the capture
      shots.push(await shoot(tab.windowId));
    }
    await step(tab.id, 'unmask', [i, at && (await matte(shots, at, scale))]);
  }
  const result = await step(tab.id, 'after', tab.title || new URL(tab.url).host);
  // The helper (host/install.sh) copies from outside Chrome, which Figma's desktop app needs; without it, Chrome copies,
  // and only Figma in the browser takes that.
  result.helper = await chrome.runtime.sendNativeMessage('com.capture_to_figma.copy', { html: result.html }).then((r) => r?.ok, () => false);
  if (!result.helper) await chrome.scripting.executeScript({ target, args: [result.html], func: copy });
  return result;
}
self.capture = capture; // for check-native.mjs

const show = (tabId, text, color, title) =>
  Promise.all([chrome.action.setBadgeText({ tabId, text }), chrome.action.setBadgeBackgroundColor({ tabId, color }), chrome.action.setTitle({ tabId, title })]);

chrome.action.onClicked.addListener(async (tab) => {
  await show(tab.id, '…', '#777', 'Capturing…');
  try {
    const { layers, missing, reverted, helper } = await capture(tab);
    const notes = [missing.length && `Icons left as words: ${missing.join(', ')}.`, reverted.length && `Left out, as copying them moved the layout: ${reverted.join(', ')}.`].filter(Boolean);
    await show(tab.id, '✓', '#0a7d4f', [`Copied ${layers} layers. Paste into Figma with Cmd+V.`, ...(helper ? [] : ["Figma's desktop app won't take this copy without the helper (host/install.sh); Figma in the browser will."]), ...notes, 'Reload the tab before using it again: the capture rewrote it.'].join('\n'));
  } catch (err) {
    await show(tab.id, '!', '#c62828', `Couldn't capture this tab: ${err.message}`);
  }
});
