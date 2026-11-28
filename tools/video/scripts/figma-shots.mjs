// Turns the Figma screenshots (cdp.py `shot` at --size 1600x1000, so 3200x2000) into the film's footage: JPEGs, with
// the account avatar in the top right painted over. README.md, "Footage", says how each shot was taken.
//   node scripts/figma-shots.mjs <dir with fig-*.png>
import { readdirSync } from 'node:fs';
import sharp from 'sharp';

const [dir] = process.argv.slice(2);
const out = new URL('../public/footage/', import.meta.url).pathname;
const cover = Buffer.from('<svg width="140" height="80"><rect width="140" height="80" fill="#fff"/></svg>');
for (const f of readdirSync(dir).filter((f) => /^fig-.*\.png$/.test(f))) {
  const img = sharp(`${dir}/${f}`);
  const { width, height } = await img.metadata();
  if (width !== 3200 || height !== 2000) throw new Error(`${f} is ${width}x${height}, not 3200x2000`);
  await img.composite([{ input: cover, left: 2715, top: 8 }]).jpeg({ quality: 86, mozjpeg: true }).toFile(`${out}${f.replace('.png', '.jpg')}`);
  console.log(f);
}
