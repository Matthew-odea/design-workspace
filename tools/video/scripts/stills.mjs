// Render some frames of one cut and lay them out as a contact sheet, 4 wide, each labelled with its frame.
//   node scripts/stills.mjs <Demo-16x9|Demo-1x1> <f1,f2,...> [sheet.png]
// Stills land in ../../out/video/stills/, the sheet in ../../out/video/ unless named. Silent: stills need no sound.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const [comp, framesArg, outArg] = process.argv.slice(2);
if (!comp || !framesArg) throw new Error('Usage: node scripts/stills.mjs <composition> <f1,f2,...> [sheet.png]');
const OUT = new URL('../../../out/video/', import.meta.url).pathname;
mkdirSync(`${OUT}stills`, { recursive: true });
const frames = framesArg.split(',').map(Number);
const out = outArg ?? `${OUT}sheet-${comp}.png`;

const files = [];
for (const f of frames) {
  const file = `${OUT}stills/${comp}-${String(f).padStart(4, '0')}.png`;
  execFileSync('npx', ['remotion', 'still', 'src/index.ts', comp, file, `--frame=${f}`, '--props={"audio":false}', '--log=error'], { stdio: 'inherit' });
  files.push({ f, file });
}

const meta = await sharp(files[0].file).metadata();
const cols = 4;
const cellW = 480;
const cellH = Math.round((meta.height / meta.width) * cellW);
const label = 26;
const tiles = [];
for (let i = 0; i < files.length; i++) {
  const x = (i % cols) * (cellW + 8);
  const y = Math.floor(i / cols) * (cellH + label + 8);
  tiles.push({ input: await sharp(files[i].file).resize(cellW, cellH).toBuffer(), left: x, top: y + label });
  tiles.push({ input: Buffer.from(`<svg width="${cellW}" height="${label}"><text x="4" y="19" font-family="Helvetica" font-size="16" fill="#fff">f${files[i].f}</text></svg>`), left: x, top: y });
}
const rows = Math.ceil(files.length / cols);
await sharp({ create: { width: cols * (cellW + 8), height: rows * (cellH + label + 8), channels: 3, background: '#444' } })
  .composite(tiles)
  .png()
  .toFile(out);
console.log(out);
