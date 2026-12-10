// Checks the fixes for what the converter drew wrong on the oral assessment screens (QA.md, "What changed").
//   node check-native.mjs
// It captures a made-up page with one of each case, decodes the layers and fails on the first one that comes out wrong:
// Heroicons circles and half circles, native controls, a textarea with a blank line, a dashed border, rings with a
// gap, an inside list marker, symbols, a raised menu and a webcam under a dialog, a modal <dialog> and its backdrop
// over a sticky bar with a focused button in it, a border spinner, tabular digits, an outside bullet, a code block's
// scroll cue (sized background gradients) with calt off, wrapped text, a ligature,
// a Material Symbols icon and a picture with two masks. Then it does the same through the extension (extension/), in the
// Chromium Playwright brings, with a strict CSP on the page, and checks the page snapshot the extension copies (Figma's
// own capture format, snapshot.mjs): the page's text, spaces between inline pieces, a paragraph beside a float, SVG
// brightness, the icon, the masked picture, MUI names and the page's height, and the fixes from sampling complex pages
// on 10 Dec 2026: a WebGL canvas, a frame, a stray z-index, gradient text, SVG gradients, shadow DOM, <details>, a masked
// ::before icon and a link's edge spaces.
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { tmpdir } from 'node:os';
import { composeClipboardHtml, decodeFigmaData, parseClipboardHtml } from '@figit/fig-kiwi';
import { loadLibrary } from './extension/library.mjs';
import { findLibrary, linksComponents, withInstances } from './extension/figma.mjs';
import { encodeFigmaData } from '@figit/fig-kiwi';
import { fontFamily } from './fonts.mjs';

// A font file's name that isn't one (react.dev's Optimistic Text calls itself ".\x7f") leaves the page's own.
const named = (familyName) => fontFamily({ familyName, getName: () => undefined });
if (named('.\x7f') !== undefined || named('Inter') !== 'Inter') throw new Error(`a font file's junk name came out ${JSON.stringify(named('.\x7f'))}`);

// A library as Figma's API describes it: one component set named after MUI's button, with its properties' ids.
const BUTTON = {
  Size: { type: 'VARIANT', variantOptions: ['Large', 'Medium', 'Small'] },
  Color: { type: 'VARIANT', variantOptions: ['Primary', 'Secondary', 'Error'] },
  State: { type: 'VARIANT', variantOptions: ['Enabled', 'Hovered', 'Focused', 'Pressed', 'Disabled'] },
  Variant: { type: 'VARIANT', variantOptions: ['Contained', 'Outlined', 'Text'] },
  'Label#11069:169': { type: 'TEXT' },
  'Start Icon#9973:33': { type: 'BOOLEAN' },
  'End Icon#9974:219': { type: 'BOOLEAN' },
  '↳ Start Icon#9975:0': { type: 'INSTANCE_SWAP' },
};
const api = async (url) => ({
  ok: true,
  status: 200,
  json: async () => (url.includes('component_sets')
    ? { meta: { component_sets: [{ key: '1d78fa5a60e798eef0263e92307d0a5d8c9463f7', name: '<Button>', node_id: '1:2' }, { key: 'x', name: 'Card / header', node_id: '1:3' }, { key: 'stack', name: '<Stack>', node_id: '1:4' }, { key: 'link', name: 'Link', node_id: '1:5' }] } }
    : { name: 'Test library', nodes: { '1:2': { document: { componentPropertyDefinitions: BUTTON } }, '1:3': { document: {} }, '1:4': { document: {} }, '1:5': { document: { componentPropertyDefinitions: { 'Text#1:1': { type: 'TEXT' } } } } } }),
});
const library = await loadLibrary('https://www.figma.com/design/AbC123/Test-library', 'token', api);
const button = library.components.Button;
if (Object.keys(library.components).join() !== 'Button,Stack,Link' || button.text !== 'Label' || JSON.stringify(button.parts) !== '{"Start Icon":"startIcon","End Icon":"endIcon"}' || button.variants.Variant?.length !== 3)
  throw new Error(`the library table came out ${JSON.stringify(library)}`);

// Finding the library by itself, from a signed-in Figma with two libraries: the one with both of the page's components
// wins, and each set's variants, text and icons come from its canvas.
{
  // A set's canvas as Figma serves it: the set, its two variants, and in each a label and an icon its properties drive
  // (the variant's own property ids, which point at the set's), the icon drawn from the canvas's one blob.
  const g = (sessionID, localID) => ({ sessionID, localID });
  const at = (guid, parent, rest) => ({ guid, phase: 'CREATED', parentIndex: { guid: parent, position: '!' }, ...rest });
  const variant = (n, size) => [
    at(g(1, n), g(1, 2), { type: 'SYMBOL', name: `Size=${size}`, componentKey: `${size}-key`, componentPropDefs: [{ id: g(5, n), parentPropDefId: g(3, 4) }, { id: g(6, n), parentPropDefId: g(3, 5) }] }),
    at(g(1, n + 1), g(1, n), { type: 'TEXT', name: 'Label', componentPropRefs: [{ defID: g(5, n), componentPropNodeField: 'TEXT_DATA' }] }),
    at(g(1, n + 2), g(1, n), { type: 'VECTOR', name: 'Icon', visible: false, componentPropRefs: [{ defID: g(6, n), componentPropNodeField: 'VISIBLE' }], vectorData: { vectorNetworkBlob: 0 } }),
  ];
  const canvas = (key) => encodeFigmaData({ type: 'NODE_CHANGES', sessionID: 0, ackID: 0, blobs: [{ bytes: new Uint8Array([7]) }], nodeChanges: [
    { guid: g(0, 0), phase: 'CREATED', type: 'DOCUMENT', name: 'Document', sourceLibraryKey: 'lk-B' },
    at(g(20000000, 2), g(0, 0), { type: 'CANVAS', name: 'Internal Only Canvas', internalOnly: true }),
    at(g(1, 2), g(20000000, 2), { type: 'FRAME', name: '<Button>', isStateGroup: true, componentKey: key,
      stateGroupPropertyValueOrders: [{ property: 'Size', values: ['Large', 'Small'] }],
      componentPropDefs: [{ id: g(3, 4), name: 'Label', type: 'TEXT' }, { id: g(3, 5), name: 'Icon?', type: 'BOOL' }] }),
    ...variant(10, 'Large'), ...variant(20, 'Small'),
  ] }).figBytes;
  const reply = (body) => ({ ok: true, status: 200, json: async () => body, arrayBuffer: async () => body });
  const figma = async (path) => {
    if (path.includes('query=Button')) return reply({ meta: { state_groups: [{ name: '<Button>', key: 'a', version: '1', library_key: 'lk-A' }, { name: 'Button', key: 'b', version: '1', library_key: 'lk-B' }] } });
    if (path.includes('query=Chip')) return reply({ meta: { state_groups: [{ name: '<Chip>', key: 'c', version: '1', library_key: 'lk-B' }] } });
    const set = /state_group\/(\w)\//.exec(path)?.[1];
    return set ? reply(canvas(set).buffer) : { ok: false, status: 404 };
  };
  const cache = {};
  const found = await findLibrary(['Button', 'Chip'], { get: figma, cache });
  const button = found?.components.Button;
  if (found?.key !== 'lk-B' || button?.key !== 'b' || button.text !== 'Label' || button.variants.Size?.join() !== 'Large,Small' || button.parts['Icon?'] !== 'icon' || Object.keys(cache).join() !== 'b@1,c@1')
    throw new Error(`finding the library by itself came out ${JSON.stringify(found)}`);
  if ((await findLibrary(['Button'], { get: async () => ({ ok: false, status: 401 }) })) !== null) throw new Error("signed out of Figma, finding the library by itself didn't give up");
  // Figma's switch for linking components, as its pages carry it (JSON inside a string).
  const page = (flag) => async () => ({ ok: true, text: async () => `{"feature_flags":"{\\"h2d_link_components\\":${flag}}"}` });
  const links = [await linksComponents({ get: page('true') }), await linksComponents({ get: page('false') }), await linksComponents({ get: async () => ({ ok: false, status: 401 }) })];
  if (links.join() !== 'true,false,false') throw new Error(`Figma's switch for linking components read as ${links}`);

  // Our layers with a button swapped for an instance of the set's Small variant, its label and icon set: the frame's own
  // layers go, the set comes along with its blob after ours, and nothing is left without a parent.
  const ours = { type: 'NODE_CHANGES', sessionID: 0, ackID: 0, blobs: [{ bytes: new Uint8Array([1]) }], nodeChanges: [
    { guid: g(0, 0), phase: 'CREATED', type: 'DOCUMENT', name: 'Document' },
    at(g(0, 1), g(0, 0), { type: 'CANVAS', name: 'Page 1' }),
    at(g(0, 2), g(0, 1), { type: 'FRAME', name: 'Button / outlined', size: { x: 80, y: 30 }, transform: { m00: 1, m01: 0, m02: 5, m10: 0, m11: 1, m12: 6 }, fillPaints: [] }),
    at(g(0, 3), g(0, 2), { type: 'TEXT', name: 'Save' }),
  ] };
  const swapped = await withInstances(composeClipboardHtml(encodeFigmaData(ours).base64), [{ guid: '0:2', assetKey: 'b', variantProps: { Size: 'Small', Label: 'Save', 'Icon?': true } }], found, { get: figma });
  const out = decodeFigmaData(parseClipboardHtml(swapped.html).fig).message;
  const node = (s, l) => out.nodeChanges.find((n) => n.guid.sessionID === s && n.guid.localID === l);
  const inst = node(0, 2);
  const ids = new Set(out.nodeChanges.map((n) => `${n.guid.sessionID}:${n.guid.localID}`));
  const overrides = (inst?.symbolData?.symbolOverrides ?? []).map((o) => `${o.guidPath.guids[0].localID}:${o.textData?.characters ?? o.visible}`).join();
  if (swapped.made !== 1 || inst?.type !== 'INSTANCE' || inst.symbolData.symbolID.localID !== 20 || inst.size.x !== 80 || inst.transform.m02 !== 5 || 'fillPaints' in inst
    || overrides !== '21:Save,22:true'
    || node(0, 3) || node(1, 22)?.vectorData.vectorNetworkBlob !== 1 || out.blobs.length !== 2 || out.nodeChanges.filter((n) => n.type === 'DOCUMENT').length !== 1
    || out.nodeChanges.some((n) => n.parentIndex && !ids.has(`${n.parentIndex.guid.sessionID}:${n.parentIndex.guid.localID}`)))
    throw new Error(`swapping a layer for a library instance came out ${JSON.stringify({ made: swapped.made, inst, nodes: out.nodeChanges.length, blobs: out.blobs.length })}`);
}

const here = new URL('.', import.meta.url).pathname;
const dir = mkdtempSync(`${tmpdir()}/native-`);
const ring = 'border:1px solid transparent;outline:2px solid transparent;box-shadow:#fff 0 0 0 2px, #0a7 0 0 0 4px';
writeFileSync(`${dir}/page.html`, `<!doctype html><link href="https://fonts.googleapis.com/css2?family=Inter&family=Fira+Code&display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined" rel="stylesheet">
<body style="margin:0;font:16px Inter, sans-serif">
<header style="height:60px"><div style="position:relative"><div style="position:absolute;top:30px;left:20px;z-index:50;width:200px;height:80px;background:#fff">Raised menu</div></div></header>
<main style="background:#eee;padding:20px">
  <div style="position:sticky;top:0;z-index:30;background:#fafafa">Top bar</div>
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000"><path stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#c00"><path stroke-width="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636"/></svg>
  <select style="padding:0 8px;border:1px solid #888;font:14px Inter"><option>Option A</option><option selected>Option B</option></select>
  <label><input type="radio" name="r" checked> One</label><label><input type="radio" name="r"> Two</label>
  <input type="date">
  <textarea>Line one\n\nLine three</textarea>
  <textarea style="${ring}">Ringed answer</textarea>
  <div style="border:2px dashed #0a0;display:flex;gap:8px;padding:8px"><span>Drop</span><span>here</span></div>
  <button style="${ring}">Ringed</button>
  <ul style="list-style:disc inside"><li>Inside</li></ul>
  <p>Settings → Tokens ⇧</p>
  <p>Press ↵</p>
  <p style="white-space:pre-line;line-height:20px">First para.\n\nSecond para.</p>
  <div style="width:24px;height:24px;border-radius:50%;border:4px solid #ddd;border-top-color:#07a;transform:rotate(45deg)"></div>
  <p style="font-variant-numeric:tabular-nums">111</p>
  <p>1 row</p>
  <div style="position:relative;width:24px;height:24px"><svg width="24" height="24"><rect width="24" height="24" fill="#f0f"/></svg><div style="position:absolute;inset:0;background:#fff">Cover</div></div>
  <ul style="padding-left:40px"><li>Outside</li></ul>
  <pre class="cue" style="width:200px;overflow:auto;padding:16px;margin:0;font:13px 'Fira Code';font-feature-settings:'calt' 0">a <= b and a very long line that runs past the box</pre>
  <p style="width:60px">alpha beta gamma</p>
  <p style="font:16px 'Fira Code'">n <= 1 = 2</p>
  <span style="font:24px 'Material Symbols Outlined'">home</span>
  <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='4'%3E%3Crect width='8' height='4' fill='red'/%3E%3C/svg%3E" style="width:80px;height:40px;mask-image:linear-gradient(to right, transparent, #000), linear-gradient(#000, transparent);mask-composite:intersect">
  <button id="mui-button" class="MuiButton-root MuiButton-outlined MuiButton-sizeSmall MuiButton-colorSecondary"><span class="MuiButton-startIcon"><svg width="16" height="16"><rect width="16" height="16"/></svg></span>Save draft</button>
  <style>:root { --bs-body-font-family: Inter }</style>
  <button id="ant-button" class="ant-btn ant-btn-default ant-btn-sm ant-btn-dangerous">Delete</button>
  <button id="bs-button" class="btn btn-outline-secondary btn-sm">Cancel</button>
  <button id="mantine-button" class="mantine-Button-root" data-variant="outline" data-size="lg">Next</button>
  <button id="shadcn-button" data-slot="button" data-variant="destructive" data-size="sm" disabled>Remove</button>
  <button id="chakra-button" class="chakra-button">Open</button>
  <div id="mui-stack" class="MuiStack-root"><button id="in-stack" class="MuiButton-root MuiButton-text">Inside</button></div>
  <p>A <a id="mui-link" class="MuiLink-root" href="#">link in a paragraph</a> stays text.</p>
  <button id="tagged" data-figma-asset-key="1d78fa5a60e798eef0263e92307d0a5d8c9463f7" data-figma-variant-props='{"Variant":"Outlined","Label":"Save"}'>Save</button>
  <p id="inline">Inline <b>bold</b> <a href="#">link</a> 4.6<span>&nbsp;</span>billion end</p>
  <p id="boxed" style="width:300px">An orrery (<span style="border-bottom:1px dotted">/ˈɒr.ə.ri/</span> <span style="display:inline-block;width:18px;height:14px;background:#36c"></span>) is a mechanical model of the Solar System that shows the planets.</p>
  <div style="width:320px"><div style="float:right;width:120px;height:140px;background:#ccc"></div><p id="beside">Words that wrap beside <a href="#">the float</a> over a few short lines of text, then stop.</p><p id="spanned">One run of words that wraps beside the float over a few short lines<sup>[1]</sup></p></div>
  <svg width="60" height="20" style="font:12px 'Helvetica Neue', Arial"><text id="label" x="0" y="15">Jan</text></svg>
  <svg width="20" height="20"><rect id="bright" width="20" height="20" fill="rgb(0, 100, 200)" style="filter:brightness(150%)"/></svg>
  <div class="MuiChip-root MuiChip-filled" style="display:inline-block">Chip</div>
  <canvas id="gl" width="50" height="30"></canvas>
  <iframe srcdoc="<p>Framed</p>" style="width:70px;height:44px;border:0"></iframe>
  <div style="position:relative"><div id="stray" style="z-index:1;height:20px;background:#ddd">Stray z-index</div></div>
  <span id="gtext" style="background:linear-gradient(90deg, red, blue);-webkit-background-clip:text;background-clip:text;color:transparent;font-size:24px">Gradient text</span>
  <svg width="40" height="20"><defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="lab(50 40 20)"/><stop offset="1" stop-color="lab(50 40 20)" stop-opacity="0.1"/></linearGradient></defs><rect id="faded" width="40" height="20" fill="url(#fade)"/></svg>
  <shadow-host id="host">Slotted words</shadow-host>
  <details id="det" style="margin-left:30px"><summary style="margin-left:-20px">More</summary>Hidden</details>
  <style>.chev::before{content:"";display:inline-block;width:12px;height:12px;background:#333;mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'%3E%3Cpath d='m9 18 6-6-6-6'/%3E%3C/svg%3E")}</style>
  <span id="chev" class="chev">Next</span>
  <div id="cell" style="width:160px">September 27, 2016<span><span>;</span><span> </span><span>10</span> <span>years ago</span></span></div>
  <style>.alt::before{content:"[" / ""}.alt::after{content:"]" / ""}</style><span id="alt" class="alt">edit</span>
  <ul><li><a id="trail" href="#">
    About
  </a></li></ul>
</main>
<img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='3'%3E%3Crect width='4' height='3' fill='green'/%3E%3C/svg%3E" style="position:fixed;right:16px;bottom:16px;width:160px;height:120px;z-index:40">
<div style="position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.5)"><div style="margin:200px auto;width:300px;background:#fff">A dialog</div></div>
<style>#modal::backdrop{background:rgb(0 102 0 / 0.3)}</style>
<dialog id="modal" style="margin:0 0 0 auto;height:100vh;width:300px;border:0;padding:0">A modal</dialog>
<style>.cue{background:linear-gradient(to right, #eee 30%, rgb(238 238 238 / 0)) left / 32px 100% no-repeat local, linear-gradient(to left, #eee 30%, rgb(238 238 238 / 0)) right / 32px 100% no-repeat local, radial-gradient(farthest-side at 0 50%, rgb(0 0 0 / .2), transparent) left / 12px 100% no-repeat, radial-gradient(farthest-side at 100% 50%, rgb(0 0 0 / .2), transparent) right / 12px 100% no-repeat, #eee}
#upper button:focus-visible{outline:2px solid #36c;outline-offset:2px}</style>
<dialog id="upper" style="width:200px;height:100px;border:0">Upper modal <button>Close</button></dialog>
<script>
customElements.define('shadow-host', class extends HTMLElement { constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = '<b>In the shadow</b> <slot></slot>'; } });
{ const gl = document.getElementById('gl').getContext('webgl', { preserveDrawingBuffer: true }); gl?.clearColor(0, 0.5, 0, 1); gl?.clear(gl.COLOR_BUFFER_BIT); }
document.getElementById('modal').showModal(); document.getElementById('upper').showModal(); document.querySelector('#upper button').focus({ focusVisible: true })</script>`);
writeFileSync(`${dir}/native-check.mjs`, `export const baseUrl = 'file://${dir}/page.html';\nexport default [{ name: 'page', path: '' }];`);

// The page through the extension: built, loaded with access to every site (a click on its button grants the tab alone,
// and a test can't click), and run by its worker. Returns our finished layers and the snapshot it copied.
let other; // the other site's server
async function throughExtension() {
  execFileSync(process.execPath, [`${here}extension/build.mjs`]);
  cpSync(`${here}extension`, `${dir}/extension`, { recursive: true });
  const manifest = JSON.parse(readFileSync(`${dir}/extension/manifest.json`, 'utf8'));
  writeFileSync(`${dir}/extension/manifest.json`, JSON.stringify({ ...manifest, host_permissions: ['<all_urls>'] }));
  const context = await chromium.launchPersistentContext(`${dir}/extension-profile`, {
    channel: 'chromium', // the headless shell can't load extensions
    viewport: { width: 1440, height: 1600 }, // the extension takes the window only, so all of the page is in it
    args: [`--disable-extensions-except=${dir}/extension`, `--load-extension=${dir}/extension`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    const page = context.pages()[0] ?? (await context.newPage());
    // A page that may fetch only from itself: the extension's fetches, of fonts and Fontsource, mustn't fall under it.
    // And a picture from another site (localhost, to the page's 127.0.0.1) that doesn't let pages read it, which the
    // extension reads from the browser's cache. Only here: capture.mjs's file:// page has no other site. From a real
    // server: Playwright's routes let any page read what they serve, and keep it out of the cache.
    other = createServer((req, res) => {
      if (req.url !== '/') return res.writeHead(200, { 'content-type': 'image/svg+xml' }).end('<svg xmlns="http://www.w3.org/2000/svg" width="3" height="2"><rect width="3" height="2" fill="#c0c"/></svg>');
      const foreign = `<img id="foreign" src="http://localhost:${other.address().port}/pic.svg" style="width:30px;height:20px">`;
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "connect-src 'self'" }).end(readFileSync(`${dir}/page.html`, 'utf8') + foreign);
    });
    await new Promise((r) => other.listen(0, '127.0.0.1', r));
    await page.goto(`http://127.0.0.1:${other.address().port}/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const { html, snapshot, covered } = await worker.evaluate(async (library) => {
      const [tab] = await chrome.tabs.query({ url: 'http://127.0.0.1/*' });
      return self.capture(tab, { layers: true, library });
    }, library);
    if (!covered) throw new Error('the extension: no picture of the window covered the page while it captured');
    writeFileSync(`${here}out/native-check/page.extension.html`, html); // beside capture.mjs's, to compare
    writeFileSync(`${here}out/native-check/page.snapshot.html`, snapshot);
    // The masked picture's left edge, which its mask fades out: opaque there, the screenshot drew something over it.
    const json = JSON.parse(Buffer.from(snapshot.match(/\(figh2d\)(.*?)\(\/figh2d\)/)[1], 'base64').toString('utf8'));
    const pictures = [];
    (function walk(n) {
      if (n.tag === 'IMG' && Math.round(n.rect.width) === 80) pictures.push(n.attributes.currentSrc);
      n.childNodes?.forEach(walk);
    })(json.root);
    maskedEdge = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const g = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d');
      g.drawImage(img, 0, 0);
      return g.getImageData(0, 5, 1, 1).data[3];
    }, pictures[0]);
    copied = snapshot;
    return html;
  } finally {
    await context.close();
    other?.close();
  }
}

let copied; // the snapshot the extension put on the clipboard
let maskedEdge; // the opacity at its masked picture's left edge
try {
  execFileSync(process.execPath, [`${here}capture.mjs`, '--profile', `${dir}/profile`, `${dir}/native-check.mjs`], { cwd: here, stdio: 'pipe' });
  for (const [how, html] of [['capture.mjs', readFileSync(`${here}out/native-check/page.html`, 'utf8')], ['the extension', await throughExtension()]]) {
    const fail = (what) => {
      throw new Error(`${how}: ${what}`);
    };
    const { nodeChanges: nodes, blobs } = decodeFigmaData(parseClipboardHtml(html).fig).message;
    const key = (g) => `${g.sessionID}:${g.localID}`;
    const byGuid = new Map(nodes.map((n) => [key(n.guid), n]));
    const text = (re) => nodes.find((n) => re.test(n.textData?.characters ?? ''));
    const parent = (n) => n && byGuid.get(key(n.parentIndex.guid));
    const kidsOf = (p) => nodes.filter((n) => p && n.parentIndex && key(n.parentIndex.guid) === key(p.guid));
    const chain = (n) => {
      const keys = [];
      for (; n?.parentIndex; n = byGuid.get(key(n.parentIndex.guid))) keys.push(n.parentIndex.position);
      return keys;
    };
    // A vector's points, from its network blob: counts, then each vertex as a style id and two floats.
    const vertices = (n) => {
      const v = new DataView(new Uint8Array(blobs[n.vectorData.vectorNetworkBlob].bytes).buffer);
      return Array.from({ length: v.getUint32(0, true) }, (_, i) => [v.getFloat32(16 + i * 12, true), v.getFloat32(20 + i * 12, true)]);
    };
    const vectors = nodes.filter((n) => n.type === 'VECTOR');
    const circle = vectors.map((n) => n.size).find((s) => s.x > 15 && s.x < 20);
    if (!circle || Math.abs(circle.x - 18) > 1.5 || Math.abs(circle.y - 18) > 1.5) fail(`the Heroicons circle came out ${JSON.stringify(circle)}, not 18x18`);
    const half = vectors.find((n) => Math.round(n.size.x) === 24 && n.strokePaints?.[0]?.color.r > 0.7);
    if (!half || !vertices(half).some(([x, y]) => x < 0.5 && Math.abs(y - 12) < 0.5)) fail('the half circles have no point at their edge, so they stretch');
    const select = nodes.find((n) => n.name === '::select');
    const option = text(/^Option B$/);
    if (!select || !option) fail('the select has no text');
    let inset = 0;
    for (let n = option; n && n !== select; n = byGuid.get(key(n.parentIndex.guid))) inset += n.transform.m02;
    if (Math.abs(inset - 13) > 0.5) fail(`the select's text is ${inset}px in, not 13 (border, padding and Chrome's 4px)`);
    if (nodes.filter((n) => n.name === '::input').length !== 3) fail('the radios weren\'t drawn'); // and the date field's
    if (!text(/^(dd|mm|yyyy)[/.-]/)) fail('the date field has no format');
    if (!text(/Line one\n\u00a0\nLine three/)) fail('the textarea lost its blank line');
    if (!nodes.some((n) => JSON.stringify(n.dashPattern) === '[6,4]')) fail('the dashed border came out solid');
    for (const name of ['::button', '::textarea']) if (!nodes.some((n) => n.name === name && n.strokeWeight === 2)) fail(`the ring round the ${name.slice(2)} has no gap`);
    if (!nodes.some((n) => n.name === '::marker' && n.textData?.characters === '•')) fail('the inside list marker is missing');
    if (text(/^→$/)?.fontName?.family !== 'Noto Sans Symbols') fail('→ isn\'t drawn from Noto Sans Symbols');
    if (text(/^⇧$/)?.fontName?.family !== 'Noto Sans Symbols2') fail('⇧ isn\'t drawn from Noto Sans Symbols 2, the one that has it, spelt as Figma spells it');
    if (text(/^Press ↵$/)?.fontName?.family !== 'Inter') fail('↵, in neither Noto font, didn\'t keep its own font');
    if (!chain(text(/^Raised menu$/)).some((p) => p.startsWith('~'))) fail('the raised menu still paints under the content after it');
    const [camera, dialog] = [nodes.find((n) => n.type !== 'TEXT' && Math.round(n.size?.x) === 160 && Math.round(n.size?.y) === 120), text(/^A dialog$/)];
    const top = (n) => chain(n).find((p) => p.startsWith('~'));
    if (!camera || !(top(dialog) > (top(camera) ?? ''))) fail('the webcam paints over the dialog above it');
    if (!nodes.some((n) => n.size?.x >= 1400 && n.fillPaints?.some((p) => p.color && !p.color.r && Math.round(p.color.g * 255) === 0x66))) fail('the modal dialog has no backdrop');
    if (!(top(text(/^A modal$/)) > (top(text(/^Top bar$/)) ?? ''))) fail('the sticky bar paints over the modal dialog');
    if (!(top(text(/^Upper modal$/)) > top(text(/^A modal$/)))) fail('the modal opened second paints under the first');
    if (vectors.filter((n) => n.strokePaints?.some((p) => p.color && Math.round(p.color.b * 255) === 0xaa)).length !== 1) fail('the border spinner isn\'t one coloured arc');
    const xs = text(/^111$/)?.derivedTextData.glyphs.map((g) => g.position.x) ?? [];
    if (xs.length !== 3 || Math.abs(xs[1] - xs[0] - (xs[2] - xs[1])) > 0.2 || xs[1] - xs[0] < 8) fail(`tabular digits are spaced ${xs}, not as Chrome draws them`);
    const one = (n) => n && blobs[n.derivedTextData.glyphs.find((g) => g.firstCharacter === 0).commandsBlob].bytes.join();
    if (one(text(/^111$/)) === one(text(/^1 row$/))) fail('the tabular "1" is drawn with the proportional "1", so "10" reads "1 0"');
    const bullet = nodes.find((n) => n.name === '::marker' && n.type === 'FRAME' && byGuid.get(key(n.parentIndex.guid)) === parent(text(/^Outside$/)));
    if (!bullet || !(bullet.transform.m02 + bullet.size.x <= text(/^Outside$/).transform.m02 - 8) || bullet.size.x > 8) fail(`the outside bullet is ${JSON.stringify(bullet?.size)} at ${bullet?.transform.m02}, not Chrome's dot 8px or more before the text`);
    const cue = parent(text(/^a <= b/));
    const cues = nodes.filter((n) => n.name === 'Background' && byGuid.get(key(n.parentIndex.guid)) === cue);
    if (cue.fillPaints.some((p) => p.type !== 'SOLID') || cues.length !== 3 || !cues.some((n) => Math.round(n.size.x) === 12 && Math.round(n.transform.m02) === Math.round(cue.size.x) - 12)) fail('the code block\'s scroll cue isn\'t a 32px fade and two 12px shadows, so it draws as bands');
    const magenta = nodes.find((n) => n.fillPaints?.some((p) => p.color && p.color.r === 1 && !p.color.g && p.color.b === 1));
    const covered = (n) => chain(n).reverse().join('/'); // its keys from the frame down, which sort in paint order
    if (!magenta || !(covered(magenta) < covered(parent(text(/^Cover$/))))) fail('an icon with nothing positioned in it was lifted over the positioned box that covers it');
    const lt = (n) => n && blobs[n.derivedTextData.glyphs.find((g) => g.firstCharacter === 2).commandsBlob].bytes.join();
    if (lt(text(/^a <= b/)) === lt(text(/^n <= 1 = 2$/))) fail('a code block with calt off drew Fira Code\'s <= ligature');
    if (!kidsOf(parent(text(/^Close$/))).some((n) => n.name === 'Outline')) fail('the focused button in a modal dialog lost its ring');
    if (new Set(text(/^alpha beta gamma$/)?.derivedTextData.glyphs.map((g) => g.position.y)).size < 2) fail('wrapped text came out on one line');
    const lig = text(/^n <= 1 = 2$/)?.derivedTextData.glyphs.filter((g) => g.firstCharacter === 3 || g.firstCharacter === 7).map((g) => g.commandsBlob);
    if (!lig || lig[0] === lig[1]) fail('Fira Code\'s <= isn\'t drawn as its ligature');
    const para = text(/^First para/);
    if (para?.derivedTextData?.baselines?.length !== 3) fail(`the blank line between paragraphs is gone (${para?.derivedTextData?.baselines?.length} lines, not 3)`);
    const outlines = {}; // each outline should stand for one letter; numbered wrong, the glyphs after a break sit at other letters' places
    for (const g of para.derivedTextData.glyphs) if (/\S/.test(para.textData.characters[g.firstCharacter])) (outlines[blobs[g.commandsBlob].bytes.join()] ??= new Set()).add(para.textData.characters[g.firstCharacter]);
    if (Object.values(outlines).some((s) => s.size > 1)) fail('the glyphs after a line break are numbered for the wrong characters');
    const mono = text(/^n <= 1 = 2$/)?.fontName;
    if (`${mono?.family} ${mono?.style}` !== 'Fira Code Regular') fail(`Fira Code 400 is named ${JSON.stringify(mono)}, after the name inside Google's file, which Figma lacks`);
    const icon = nodes.find((n) => n.name === 'Icon / home');
    if (!icon || text(/^home$/) || !nodes.some((n) => n.type === 'VECTOR' && byGuid.get(key(n.parentIndex.guid))?.parentIndex && chain(n).length > chain(icon).length)) fail('the Material Symbols icon isn\'t drawn as a vector');
    // Baked, it's a screenshot at least as wide as it shows (80px); unbaked, the 8px SVG drawn at 4x.
    const masked = nodes.find((n) => Math.round(n.size?.x) === 80 && Math.round(n.size?.y) === 40)?.fillPaints?.find((p) => p.type === 'IMAGE');
    if (!(new DataView(new Uint8Array(blobs[masked?.image.dataBlob]?.bytes ?? 24).buffer).getUint32(16) >= 80)) fail('the picture with two masks wasn\'t drawn through its masks');
    console.log(`ok (${how}): circles, half circles, select, radios, date, textarea, dashes, rings, marker, symbols, raised menu, webcam under the dialog, modal dialog and its focus ring, spinner, tabular digits, outside bullet, scroll cue, calt off, an icon under a positioned box, wrapping, blank lines, ligature, icon font and masked picture all drawn`);
  }
  checkSnapshot(copied);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

// The snapshot the extension copies, as Figma's import will read it.
function checkSnapshot(html) {
  const fail = (what) => {
    throw new Error(`the extension's snapshot: ${what}`);
  };
  const field = (name) => html.match(new RegExp(`\\(${name}\\)(.*?)\\(/${name}\\)`))?.[1];
  const decode = (b64) => JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
  if (decode(field('figmeta') ?? 'e30=').dataType !== 'h2d') fail('its metadata doesn\'t say h2d, so Figma won\'t read it as a page');
  const doc = decode(field('figh2d') ?? fail('there\'s no snapshot in it'));
  const all = [];
  const walk = (n, up = []) => {
    all.push([n, up]);
    for (const c of n.childNodes ?? []) walk(c, [...up, n]);
  };
  walk(doc.root);
  const plain = (t) => t.replace(/\u00a0/g, ' ');
  const textOf = (n) => (n.nodeType === 3 ? n.text : (n.childNodes ?? []).map(textOf).join(''));
  const byId = (attr) => all.find(([n]) => n.attributes?.id === attr)?.[0];
  if (all.some(([n]) => n.tag === 'CANVAS' || n.text?.includes('Capturing this page'))) fail('the picture over the window is in it');
  if (doc.version !== 2 || doc.root.tag !== 'HTML') fail('it isn\'t a version 2 snapshot of the page');
  if (doc.root.rect.height !== doc.documentRect.height || doc.root.styles.height !== `${doc.documentRect.height}px`) fail('the page isn\'t its whole height, clipped');
  if (all.some(([n]) => n.rect && n.rect.y + n.rect.height > doc.documentRect.height + 1)) fail('a box runs past the bottom of the page, so Figma would grow the frame');
  const words = plain(all.filter(([n]) => n.nodeType === 3).map(([n]) => n.text).join(' '));
  for (const t of ['Raised menu', 'Top bar', 'Inside', 'First para.', 'Second para.', '111', 'A dialog', 'A modal', 'Upper modal', 'Chip']) if (!words.includes(t)) fail(`"${t}" is missing`);
  const inline = plain(textOf(byId('inline') ?? fail('the inline paragraph is missing')));
  if (inline !== 'Inline bold link 4.6 billion end') fail(`the inline pieces came out "${inline}", without their spaces`);
  const beside = byId('beside');
  if (!beside || !(parseFloat(beside.styles.width) < 300)) fail(`the paragraph beside the float is ${beside?.styles.width} wide, so Figma runs it under the float`);
  const breaks = beside.childNodes.filter((c) => c.tag === 'BR').length;
  if (!/the float over/.test(plain(textOf(beside)))) fail(`the space after a link beside the float is lost: "${plain(textOf(beside))}"`);
  if (breaks < 2) fail(`the paragraph beside the float has ${breaks} line breaks, not one per line after the first`);
  if (beside.childNodes.some((c, i) => beside.childNodes[i - 1]?.tag === 'BR' && c.nodeType === 3 && /^\u00a0/.test(c.text))) fail('a line beside the float starts with a space');
  // page.mjs puts each line of a run that shares a line with its neighbours in a span of its own, leaving no bare text.
  const spanned = byId('spanned');
  if (!spanned || !(parseFloat(spanned.styles.width) < 300) || spanned.childNodes.filter((c) => c.tag === 'BR').length < 2) fail(`the paragraph beside the float whose lines are in spans is ${spanned?.styles.width} wide, with ${spanned?.childNodes.filter((c) => c.tag === 'BR').length} line breaks`);
  const bright = all.find(([n]) => n.content?.includes('id="bright"'))?.[0]?.content ?? '';
  if (!/fill="rgba\(0, 150, 255, 1\)"/.test(bright) || /filter=/.test(bright)) fail('the SVG\'s brightness filter wasn\'t put into its fill');
  const label = all.find(([n]) => n.content?.includes('id="label"'))?.[0]?.content ?? '';
  if (!/<text[^>]*font-family="'Helvetica Neue', [^"]*Arial"[^>]*font-size="12px"/.test(label)) fail(`the SVG's text lost its font, so Figma draws it in a serif: ${label}`);
  if (!all.some(([n]) => n.owningReactComponent === 'Icon / home' && (n.content?.startsWith('<svg') || n.childNodes?.some((c) => c.content?.startsWith('<svg'))))) fail('the Material Symbols icon isn\'t an SVG named for it');
  const baked = all.find(([n]) => n.tag === 'IMG' && Math.round(n.rect.width) === 80 && Math.round(n.rect.height) === 40)?.[0];
  if (!baked?.attributes.currentSrc?.startsWith('data:image/png') || !doc.assets[baked.attributes.currentSrc]?.blob) fail('the picture with two masks isn\'t its baked screenshot, with the picture in the assets');
  // The rest of the line after a box in a paragraph is its own box, where the browser put it: Figma started it back at
  // the paragraph's left, over the first line (Wikipedia's pronunciation and audio button).
  const boxed = byId('boxed');
  const after = boxed?.childNodes.find((c) => c.tag === 'SPAN' && c.styles.whiteSpace === 'nowrap' && /^\) is a/.test(plain(textOf(c))));
  const next = boxed?.childNodes[boxed.childNodes.indexOf(after) + 1];
  if (!after || !/^\) is a/.test(plain(textOf(after))) || !(after.rect.x > boxed.rect.x + 100) || ![next, boxed.childNodes[boxed.childNodes.indexOf(after) + 2]].some((n) => n?.nodeType === 3 && Math.abs(n.rect.x - boxed.rect.x) < 1)) fail('the text after a box in a paragraph isn\'t split into the rest of its line, where the browser put it, and the lines after');
  // An MUI button, as the chosen library's button: its variants from its classes, its label and its start icon.
  const linked = byId('mui-button')?.figmaComponentMetadata;
  const want = { Variant: 'Outlined', Size: 'Small', Color: 'Secondary', State: 'Enabled', Label: 'Save draft', 'Start Icon': true, 'End Icon': false };
  const sorted = (o) => JSON.stringify(Object.fromEntries(Object.entries(o ?? {}).sort()));
  if (linked?.assetKey !== '1d78fa5a60e798eef0263e92307d0a5d8c9463f7' || sorted(linked.variantProps) !== sorted(want)) fail(`the MUI button came out as ${JSON.stringify(linked)}, not the library's outlined small secondary button`);
  // The same button from other UI libraries, from their classes and data attributes: Ant Design's sm and dangerous,
  // Bootstrap's outline, Mantine's and shadcn/ui's data-variant and data-size, Chakra's state alone.
  const others = {
    'ant-button': { Size: 'Small', Color: 'Error', State: 'Enabled', Label: 'Delete' },
    'bs-button': { Variant: 'Outlined', Color: 'Secondary', Size: 'Small', State: 'Enabled', Label: 'Cancel' },
    'mantine-button': { Variant: 'Outlined', Size: 'Large', State: 'Enabled', Label: 'Next' },
    'shadcn-button': { Color: 'Error', Size: 'Small', State: 'Disabled', Label: 'Remove' },
    'chakra-button': { State: 'Enabled', Label: 'Open' },
  };
  for (const [id, values] of Object.entries(others)) {
    const got = byId(id)?.figmaComponentMetadata;
    const { 'Start Icon': _, 'End Icon': __, ...props } = got?.variantProps ?? {};
    if (got?.assetKey !== '1d78fa5a60e798eef0263e92307d0a5d8c9463f7' || sorted(props) !== sorted(values)) fail(`#${id} came out as ${JSON.stringify(got)}, not the library's button with ${JSON.stringify(values)}`);
  }
  // Only components the instance can carry swap: not a Stack holding a button (the button inside does), not a link in
  // a paragraph.
  if (byId('mui-stack')?.figmaComponentMetadata || byId('mui-link')?.figmaComponentMetadata) fail('a Stack holding a button, or a link in a paragraph, would be swapped for an instance and lose its content');
  if (byId('in-stack')?.figmaComponentMetadata?.variantProps?.Variant !== 'Text') fail("the button inside the Stack isn't the library's button");
  // A page's design-system tags, which Figma swaps for library instances, only for Figma Make's source.
  const meta = byId('tagged')?.figmaComponentMetadata;
  if (meta?.assetKey !== '1d78fa5a60e798eef0263e92307d0a5d8c9463f7' || meta.variantProps?.Variant !== 'Outlined') fail(`the tagged button's component came out ${JSON.stringify(meta)}`);
  if (decode(field('figmeta')).source !== 'make-local') fail("a page with design-system tags isn't marked as the source Figma links components for");
  const foreign = byId('foreign');
  if (!foreign || !doc.assets[foreign.attributes.currentSrc]?.blob?.base64Blob) fail("the picture from another site, which won't let the page read it, isn't in the assets");
  if (!(maskedEdge < 64)) fail(`the masked picture's left edge, faded out by its mask, came out ${maskedEdge}/255 opaque: something was drawn over it`);
  if (!all.some(([n]) => n.owningReactComponent === 'Chip / filled')) fail('the MUI chip isn\'t named "Chip / filled"');
  if (!doc.fonts.inter?.usages.length) fail('Inter isn\'t among its fonts');
  // Converter fixes from sampling complex pages (QA.md, 10 Dec 2026).
  if (!all.some(([n]) => n.tag === 'IMG' && Math.round(n.rect.width) === 50 && Math.round(n.rect.height) === 30 && n.attributes.currentSrc?.startsWith('data:image/png'))) fail('the WebGL canvas, which the page can\'t read, isn\'t its screenshot');
  if (!all.some(([n]) => n.tag === 'IMG' && Math.round(n.rect.width) === 70 && Math.round(n.rect.height) === 44 && n.attributes.currentSrc?.startsWith('data:image/png'))) fail('the frame isn\'t its screenshot, so Figma draws a grey box');
  if (byId('stray')?.styles.zIndex) fail('a z-index on a box it doesn\'t apply to is in it, which Figma obeys (Stripe\'s hero over its header)');
  if (byId('gtext')?.styles.backgroundClip !== 'text') fail('gradient text lost background-clip: text, so Figma draws a gradient box');
  if (all.find(([n]) => n.tag === 'LI' && /Inside/.test(textOf(n)))?.[0].styles.listStyleType !== 'none') fail('a list item with its marker drawn keeps its list style, so Figma adds a second bullet');
  const faded = all.find(([n]) => n.content?.includes('id="faded"'))?.[0]?.content ?? '';
  if (!/id="faded"[^>]*fill="url\(#fade\)"|fill="url\(#fade\)"[^>]*id="faded"/.test(faded) || /lab\(/.test(faded)) fail(`the SVG's gradient fill or its lab() stops won't reach Figma: ${faded}`);
  if (!/In the shadow/.test(words) || !/Slotted words/.test(words)) fail('a web component\'s shadow root, or what the page slotted into it, is missing');
  if (byId('det')?.tag !== 'DIV') fail('a <details> goes in as one, which Figma clips, cutting what hangs out of it');
  if (!(byId('chev')?.childNodes ?? []).some((c) => c.childNodes?.some((d) => /<svg[^>]*fill="none"/.test(d.content ?? '')))) fail('the ::before icon drawn through a mask isn\'t an unfilled line icon');
  if (doc.root.childNodes.find((c) => c.tag === 'BODY')?.styles.overflow !== 'hidden') fail("the page's body doesn't clip, so Figma's frame grows to fit what hangs past the window");
  const cell = byId('cell');
  if (!cell || !/2016; ?10 ?years ago/.test(plain(textOf(cell))) || cell.childNodes.some((c) => c.tag === 'SPAN' && !c.childNodes.length) || cell.childNodes.some((c) => c.tag === 'SPAN' && c.rect.height > 30)) fail(`a plain span over two lines is still one box, which Figma starts at the left: ${JSON.stringify(cell?.childNodes.map((c) => [c.tag, Math.round(c.rect.height), textOf(c)]))}`);
  if (plain(textOf(byId('alt') ?? {})) !== '[edit]') fail(`a ::before with alt text came out "${plain(textOf(byId('alt') ?? {}))}", not "[edit]"`);
  if (textOf(byId('trail') ?? {}) !== 'About') fail(`a link's collapsed edge spaces came out as spaces: "${textOf(byId('trail') ?? {})}"`);
  console.log('ok (the extension\'s snapshot): whole page, text, inline spaces, text beside a float, SVG brightness, SVG text fonts, icon, masked picture, MUI names and fonts, WebGL canvas, stray z-index, gradient text, list markers, SVG gradients, shadow DOM, details, masked ::before icon, a ::before with alt text, a plain span over two lines and edge spaces');
}
