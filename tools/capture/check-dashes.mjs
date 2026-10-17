// Checks that capture.mjs's bakeDashes redraws dashed strokes without moving them.
//   node check-dashes.mjs
// It draws four dashed circles: MUI's spinner (in a rotated box), one with its own transform attribute, one with a
// CSS transform, and one inside a <mask> (Jobright's match rings). It screenshots them before and after bakeDashes,
// and fails if it throws, leaves a dash, or any drawing changes by more than antialiasing at the dash ends.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('capture.mjs', import.meta.url), 'utf8');
const bake = src.slice(src.indexOf('const bakeDashes = () =>'), src.indexOf('\n// ', src.indexOf('const bakeDashes = () =>')));
const html = `<!doctype html><body style="margin:0;background:#fff">
<span style="display:inline-block;width:80px;height:80px;transform:rotate(-90deg)"><svg viewBox="22 22 44 44" width="80" height="80"><circle cx="44" cy="44" r="20.2" fill="none" stroke="#1976d2" stroke-width="3.6" style="stroke-dasharray:80px,200px;stroke-dashoffset:-15px"></circle></svg></span>
<svg width="100" height="100" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="#e53935" stroke-width="8" stroke-dasharray="60 20" transform="rotate(-90 50 50)"></circle></svg>
<svg width="100" height="100" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="#43a047" stroke-width="8" stroke-linecap="round" style="stroke-dasharray:180px 252px;transform:rotate(-90deg);transform-origin:50px 50px"></circle></svg>
<svg width="100" height="100" viewBox="0 0 100 100"><defs><mask id="m"><circle cx="50" cy="50" r="40" fill="none" stroke="#fff" stroke-width="8" stroke-dasharray="200 252" transform="rotate(-90 50 50)"></circle></mask></defs><foreignObject width="100" height="100" mask="url(#m)"><div style="width:100px;height:100px;background:conic-gradient(#00f0a0,#2060ff)"></div></foreignObject></svg>
</body>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 420, height: 110 } });
  await page.setContent(html);
  const boxes = await page.evaluate(() => [...document.body.children].map((el) => { const r = el.getBoundingClientRect(); return [r.left, r.right]; }));
  const before = await page.screenshot();
  await eval(`(async () => { ${bake}; await bakeDashes(); })()`);
  const after = await page.screenshot();
  const changed = await page.evaluate(async ([a, b, boxes]) => {
    const load = (d) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = `data:image/png;base64,${d}`; });
    const [ia, ib] = await Promise.all([load(a), load(b)]);
    const c = new OffscreenCanvas(ia.width, ia.height).getContext('2d');
    c.drawImage(ia, 0, 0);
    const da = c.getImageData(0, 0, ia.width, ia.height).data;
    c.drawImage(ib, 0, 0);
    const db = c.getImageData(0, 0, ia.width, ia.height).data;
    const counts = boxes.map(() => 0);
    for (let i = 0; i < da.length; i += 4) {
      if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) <= 150) continue;
      const x = (i / 4) % ia.width;
      const k = boxes.findIndex(([l, r]) => x >= l && x < r);
      if (k >= 0) counts[k]++;
    }
    return counts;
  }, [before.toString('base64'), after.toString('base64'), boxes]);
  const left = await page.evaluate(() => [...document.querySelectorAll('svg *')].filter((s) => s instanceof SVGGeometryElement && getComputedStyle(s).strokeDasharray !== 'none').length);
  if (left) throw new Error(`${left} dashed strokes weren't redrawn`);
  if (changed.some((n) => n > 20)) throw new Error(`drawings moved (changed pixels per drawing: ${changed.join(', ')})`);
  console.log(`ok: 4 dashed circles redrawn in place (changed pixels per drawing: ${changed.join(', ')})`);
} finally {
  await browser.close();
}
