// Self-check for the Firefox package: packs it, loads it in a headless Firefox through WebDriver BiDi, captures a test
// page with a link and a panel that scrolls, and checks the copy, the note about the panel and that the page is left
// as it was; then copies just its heading through "Copy part of the page". Needs Firefox in /Applications.
//   node check-firefox.mjs
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
const here = new URL('.', import.meta.url).pathname;
execFileSync(process.execPath, [`${here}extension/pack.mjs`]);
const { version } = JSON.parse(readFileSync(`${here}extension/manifest.json`, 'utf8'));
const zip = `${here}out/lofting-capture-${version}-firefox.zip`;
const ext = mkdtempSync(`${tmpdir()}/ffext-`);
execFileSync('unzip', ['-q', zip, '-d', ext]);
const m = JSON.parse(readFileSync(`${ext}/manifest.json`, 'utf8'));
writeFileSync(`${ext}/manifest.json`, JSON.stringify({ ...m, host_permissions: ['<all_urls>'] }));
writeFileSync(`${ext}/worker.js`, readFileSync(`${ext}/worker.js`, 'utf8') + `
// test hook: capture a tab whose address ends #capture, and put the result on the page
chrome.tabs.onUpdated.addListener((id, info, tab) => {
  if (info.status !== 'complete' || !/#(capture|part)$/.test(tab.url ?? '')) return;
  capture(tab, { part: tab.url.endsWith('#part') }).then((r) => ({ layers: r.layers, notes: r.notes, covered: r.covered, snapshot: r.snapshot }), (e) => ({ error: String(e?.message ?? e) }))
    .then((res) => chrome.scripting.executeScript({ target: { tabId: id }, args: [JSON.stringify(res)], func: (s) => void (document.documentElement.dataset.result = s) }));
});
`);
const body = `<!doctype html><title>ff test</title><body style="margin:0;font:16px Arial"><h1>Firefox capture</h1><p>A paragraph with <a href="#">a link</a> in it.</p>
<div style="height:200px;overflow:auto;border:1px solid #999"><div style="height:900px">A panel that scrolls</div></div>
${Array.from({ length: 30 }, (_, i) => `<p>Line ${i}</p>`).join('')}</body>`;
const server = createServer((_, res) => res.writeHead(200, { 'content-type': 'text/html' }).end(body));
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const profile = mkdtempSync(`${tmpdir()}/ffprof-`);
const ff = spawn('/Applications/Firefox.app/Contents/MacOS/firefox', ['--headless', '--remote-debugging-port', '9333', '--profile', profile, '--no-remote'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 40 && !ws; i++) {
  await sleep(500);
  try {
    ws = await new Promise((ok, no) => { const s = new WebSocket('ws://127.0.0.1:9333/session'); s.onopen = () => ok(s); s.onerror = no; });
  } catch {}
}
let n = 0;
const waiting = new Map();
ws.onmessage = (e) => { const d = JSON.parse(e.data); if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const id = ++n; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
try {
  await send('session.new', { capabilities: {} });
  const inst = await send('webExtension.install', { extensionData: { type: 'path', path: ext } });
  if (inst.type !== 'success') throw new Error(`Firefox wouldn't load the package: ${inst.message}`);
  const { result: { contexts } } = await send('browsingContext.getTree', {});
  const context = contexts[0].context;
  await send('browsingContext.navigate', { context, url: `http://127.0.0.1:${server.address().port}/#capture`, wait: 'complete' });
  let result;
  for (let i = 0; i < 60 && !result; i++) {
    await sleep(1000);
    const r = await send('script.evaluate', { expression: 'document.documentElement.dataset.result ?? null', target: { context }, awaitPromise: false });
    result = r.result?.result?.value;
  }
  const fails = [];
  const res = result ? JSON.parse(result) : { error: 'no result on the page after 60 seconds' };
  if (res.error) fails.push(`the capture failed: ${res.error}`);
  else {
    const doc = JSON.parse(Buffer.from(res.snapshot.match(/\(figh2d\)(.*?)\(\/figh2d\)/)[1], 'base64').toString('utf8'));
    const texts = [];
    (function w(x) { if (x.nodeType === 3) texts.push(x.text); (x.childNodes || []).forEach(w); })(doc.root);
    if (doc.version !== 2 || doc.root.tag !== 'HTML') fails.push("the copy isn't a version 2 page snapshot");
    for (const t of ['Firefox capture', 'a link', 'A panel that scrolls', 'Line 29']) if (!texts.some((x) => x.includes(t))) fails.push(`"${t}" is missing from the copy`);
    if (!res.covered) fails.push('no picture of the window covered the page while it captured');
    if (!res.notes?.some((n) => n.includes('cut off'))) fails.push(`no note that the panel is cut off: ${JSON.stringify(res.notes)}`);
  }
  const after = await send('script.evaluate', { expression: 'document.querySelectorAll("[data-capture-cover]").length', target: { context }, awaitPromise: false });
  if (after.result?.result?.value !== 0) fails.push('the picture over the window was left on the page');
  // "Copy part of the page": the heading, picked with the mouse, alone in the copy.
  await send('browsingContext.navigate', { context, url: `http://127.0.0.1:${server.address().port}/part#part`, wait: 'complete' });
  let picking = false;
  for (let i = 0; i < 30 && !picking; i++) {
    await sleep(500);
    const r = await send('script.evaluate', { expression: '[...document.querySelectorAll("[data-capture-cover]")].some((e) => e.textContent.startsWith("Click the part"))', target: { context }, awaitPromise: false });
    picking = r.result?.result?.value === true;
  }
  if (!picking) fails.push("copying part of the page: the picker didn't show");
  else {
    const at = (await send('script.evaluate', { expression: 'JSON.stringify(document.querySelector("h1").getBoundingClientRect())', target: { context }, awaitPromise: false })).result.result.value;
    const { x, y } = JSON.parse(at);
    await send('input.performActions', { context, actions: [{ type: 'pointer', id: 'mouse', actions: [{ type: 'pointerMove', x: Math.round(x + 4), y: Math.round(y + 4) }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] });
    let part;
    for (let i = 0; i < 60 && !part; i++) {
      await sleep(1000);
      part = (await send('script.evaluate', { expression: 'document.documentElement.dataset.result ?? null', target: { context }, awaitPromise: false })).result?.result?.value;
    }
    const got = part ? JSON.parse(part) : { error: 'no result on the page after 60 seconds' };
    const doc = got.snapshot && JSON.parse(Buffer.from(got.snapshot.match(/\(figh2d\)(.*?)\(\/figh2d\)/)[1], 'base64').toString('utf8'));
    const words = JSON.stringify(doc?.root ?? '');
    if (got.error || !words.includes('Firefox capture') || words.includes('Line 0') || doc.documentRect.height > 60) fails.push(`copying part of the page: ${got.error ?? JSON.stringify({ size: doc.documentRect, words: words.match(/Firefox capture|Line \d+/g) })}`);
  }
  if (fails.length) {
    console.error(fails.join('\n'));
    process.exitCode = 1;
  } else console.log("ok (the Firefox package): a capture, the picture over the window, the copy's text, the note about the panel, and a part of the page");
} finally {
  ws?.close();
  ff.kill();
  server.close();
  await sleep(500); // Firefox lets go of its profile
  for (const dir of [ext, profile]) rmSync(dir, { recursive: true, force: true });
}
