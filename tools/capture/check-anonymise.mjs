// Checks that a set's `anonymise` option keeps real names and photos out of the Figma layers.
//   node check-anonymise.mjs
// It captures a page of made-up people, decodes the layers and fails if any of their names or initials survive.
// Faces and logos it leaves in out/anonymise-check/page.png, to look at: a silhouette each, and a blurred logo.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { decodeFigmaData, parseClipboardHtml } from '@figit/fig-kiwi';

const here = new URL('.', import.meta.url).pathname;
const dir = mkdtempSync(`${tmpdir()}/anonymise-`);
writeFileSync(`${dir}/page.html`, `<!doctype html><title>Jane Doe - profile</title>
<ul>
  <li><img class="avatar" width="40" height="40" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E"> <span class="name">Jane Doe</span> Welder</li>
  <li><span class="avatar" style="display:inline-block;width:40px;height:40px;background-image:linear-gradient(red,blue)"></span> <a class="name" href="#" title="John Smith">John Smith</a></li>
  <li><span class="name">Mary <b>Major</b></span> Driver</li>
  <li><span class="avatar" style="display:inline-block;width:40px;height:40px">JS</span> <img class="logo" width="48" height="48" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 2 2'%3E%3Crect width='1' height='2' fill='red'/%3E%3Crect x='1' width='1' height='2' fill='blue'/%3E%3C/svg%3E"> SteelCo</li>
</ul>
<p>Hi Jane, thanks for your time. Johnson Controls is a company, not a person.</p>
<input value="John Smith">`);
writeFileSync(`${dir}/anonymise-check.mjs`, `export const baseUrl = 'file://${dir}/page.html';
export const anonymise = { names: '.name', photos: '.avatar', logos: '.logo' };
export default [{ name: 'page', path: '' }];`);

try {
  execFileSync(process.execPath, [`${here}capture.mjs`, '--profile', `${dir}/profile`, `${dir}/anonymise-check.mjs`], { cwd: here, stdio: 'pipe' });
  const html = readFileSync(`${here}out/anonymise-check/page.html`, 'utf8');
  const texts = decodeFigmaData(parseClipboardHtml(html).fig).message.nodeChanges.filter((n) => n.textData).map((n) => n.textData.characters);
  const leaked = texts.filter((t) => /\b(Jane|Doe|John|Smith|Mary|Major|JS)\b/.test(t)); // JS: an avatar's initials. Mary Major: a name split over two text nodes
  if (leaked.length) throw new Error(`real names reached the layers: ${JSON.stringify(leaked)}`);
  if (!texts.some((t) => t.startsWith('Hi Candidate A,')) || !texts.includes('Candidate B')) throw new Error(`names weren't swapped: ${JSON.stringify(texts)}`);
  if (!texts.some((t) => t.includes('Johnson Controls'))) throw new Error('a word that only starts like a name was swapped too');
  console.log('ok: names swapped, none left in the layers');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
