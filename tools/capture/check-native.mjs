// Checks the fixes for what the converter drew wrong on the oral assessment screens (QA.md, "What changed").
//   node check-native.mjs
// It captures a made-up page with one of each (a Heroicons circle, a select, radios, a date field, a textarea with a
// blank line, a dashed border on an auto-layout box, a ring with an offset, an inside list marker, arrows, a raised menu under later
// content), decodes the layers and fails on the first one that comes out wrong.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { decodeFigmaData, parseClipboardHtml } from '@figit/fig-kiwi';

const here = new URL('.', import.meta.url).pathname;
const dir = mkdtempSync(`${tmpdir()}/native-`);
writeFileSync(`${dir}/page.html`, `<!doctype html><body style="margin:0;font:16px Inter, sans-serif">
<header style="height:60px"><div style="position:relative"><div id="menu" style="position:absolute;top:30px;left:20px;z-index:50;width:200px;height:80px;background:#fff">Raised menu</div></div></header>
<main style="background:#eee;padding:20px">
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000"><path stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
  <select><option>Option A</option><option selected>Option B</option></select>
  <label><input type="radio" name="r" checked> One</label><label><input type="radio" name="r"> Two</label>
  <input type="date">
  <textarea>Line one\n\nLine three</textarea>
  <div style="border:2px dashed #0a0;display:flex;gap:8px;padding:8px"><span>Drop</span><span>here</span></div>
  <button style="border:0;outline:2px solid transparent;box-shadow:#fff 0 0 0 2px, #0a7 0 0 0 4px">Ringed</button>
  <ul style="list-style:disc inside"><li>Inside</li></ul>
  <p>Settings → Tokens ⇧</p>
</main>`);
writeFileSync(`${dir}/native-check.mjs`, `export const baseUrl = 'file://${dir}/page.html';\nexport default [{ name: 'page', path: '' }];`);

const fail = (what) => {
  throw new Error(what);
};
try {
  execFileSync(process.execPath, [`${here}capture.mjs`, '--profile', `${dir}/profile`, `${dir}/native-check.mjs`], { cwd: here, stdio: 'pipe' });
  const nodes = decodeFigmaData(parseClipboardHtml(readFileSync(`${here}out/native-check/page.html`, 'utf8')).fig).message.nodeChanges;
  const key = (g) => `${g.sessionID}:${g.localID}`;
  const byGuid = new Map(nodes.map((n) => [key(n.guid), n]));
  const text = (re) => nodes.find((n) => re.test(n.textData?.characters ?? ''));
  const circle = nodes.filter((n) => n.type === 'VECTOR').map((n) => n.size).find((s) => s.x > 15);
  if (!circle || Math.abs(circle.x - 18) > 1.5 || Math.abs(circle.y - 18) > 1.5) fail(`the Heroicons circle came out ${JSON.stringify(circle)}, not 18x18`);
  if (!nodes.some((n) => n.name === '::select') || !text(/^Option B$/)) fail('the select has no text');
  if (nodes.filter((n) => n.name === '::input').length !== 3) fail('the radios weren\'t drawn'); // and the date field's
  if (!text(/^(dd|mm|yyyy)[/.-]/)) fail('the date field has no format');
  if (!text(/Line one\n\u00a0\nLine three/)) fail('the textarea lost its blank line');
  if (!nodes.some((n) => JSON.stringify(n.dashPattern) === '[6,4]')) fail('the dashed border came out solid');
  if (!nodes.some((n) => n.name === 'Outline' && n.strokeWeight === 2)) fail('the offset ring has no gap');
  if (!nodes.some((n) => n.name === '::marker' && n.textData?.characters === '•')) fail('the inside list marker is missing');
  if (text(/^→$/)?.fontName?.family !== 'Noto Sans Symbols') fail('→ isn\'t drawn from Noto Sans Symbols');
  if (text(/^⇧$/)?.fontName?.family !== 'Noto Sans Symbols 2') fail('⇧ isn\'t drawn from Noto Sans Symbols 2, the one that has it');
  const menu = text(/^Raised menu$/);
  let lifted = false;
  for (let n = menu; n?.parentIndex; n = byGuid.get(key(n.parentIndex.guid))) lifted ||= n.parentIndex.position.startsWith('~');
  if (!lifted) fail('the raised menu still paints under the content after it');
  console.log('ok: circle, select, radios, date, textarea, dashes, offset ring, marker, arrows and raised menu all drawn');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
