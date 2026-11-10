// Checks the fixes for what the converter drew wrong on the oral assessment screens (QA.md, "What changed").
//   node check-native.mjs
// It captures a made-up page with one of each case, decodes the layers and fails on the first one that comes out wrong:
// Heroicons circles and half circles, native controls, a textarea with a blank line, a dashed border, rings with a
// gap, an inside list marker, symbols, a raised menu and a webcam under a dialog, a modal <dialog> and its backdrop
// over a sticky bar, a border spinner, tabular digits, wrapped text and a ligature.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { decodeFigmaData, parseClipboardHtml } from '@figit/fig-kiwi';

const here = new URL('.', import.meta.url).pathname;
const dir = mkdtempSync(`${tmpdir()}/native-`);
const ring = 'border:1px solid transparent;outline:2px solid transparent;box-shadow:#fff 0 0 0 2px, #0a7 0 0 0 4px';
writeFileSync(`${dir}/page.html`, `<!doctype html><link href="https://fonts.googleapis.com/css2?family=Inter&family=Fira+Code&display=swap" rel="stylesheet">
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
  <p style="width:60px">alpha beta gamma</p>
  <p style="font:16px 'Fira Code'">n <= 1 = 2</p>
</main>
<img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='3'%3E%3Crect width='4' height='3' fill='green'/%3E%3C/svg%3E" style="position:fixed;right:16px;bottom:16px;width:160px;height:120px;z-index:40">
<div style="position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.5)"><div style="margin:200px auto;width:300px;background:#fff">A dialog</div></div>
<style>#modal::backdrop{background:rgb(0 102 0 / 0.3)}</style>
<dialog id="modal" style="margin:0 0 0 auto;height:100vh;width:300px;border:0;padding:0">A modal</dialog>
<dialog id="upper" style="width:200px;height:100px;border:0">Upper modal</dialog>
<script>document.getElementById('modal').showModal(); document.getElementById('upper').showModal()</script>`);
writeFileSync(`${dir}/native-check.mjs`, `export const baseUrl = 'file://${dir}/page.html';\nexport default [{ name: 'page', path: '' }];`);

const fail = (what) => {
  throw new Error(what);
};
try {
  execFileSync(process.execPath, [`${here}capture.mjs`, '--profile', `${dir}/profile`, `${dir}/native-check.mjs`], { cwd: here, stdio: 'pipe' });
  const { nodeChanges: nodes, blobs } = decodeFigmaData(parseClipboardHtml(readFileSync(`${here}out/native-check/page.html`, 'utf8')).fig).message;
  const key = (g) => `${g.sessionID}:${g.localID}`;
  const byGuid = new Map(nodes.map((n) => [key(n.guid), n]));
  const text = (re) => nodes.find((n) => re.test(n.textData?.characters ?? ''));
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
  console.log('ok: circles, half circles, select, radios, date, textarea, dashes, rings, marker, symbols, raised menu, webcam under the dialog, modal dialog, spinner, tabular digits, wrapping, blank lines and ligature all drawn');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
