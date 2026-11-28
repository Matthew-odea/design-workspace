// Finds jumps: the mean change between each frame and the next, at 320px grey, through Remotion's own ffmpeg (whose
// build has no raw output, so frames go through small PNGs). Prints the biggest changes with their frames; a smooth film
// shows only its crossfades and the paste landing near the top.
//   node scripts/framediff.mjs <file.mp4> [how many, default 12]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import sharp from 'sharp';

const [file, n = 12] = process.argv.slice(2);
if (!file) throw new Error('Usage: node scripts/framediff.mjs <file.mp4> [how many]');
const dir = new URL('../../../out/video/diff/', import.meta.url).pathname;
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
execFileSync('npx', ['remotion', 'ffmpeg', '-v', 'error', '-i', file, '-vf', 'scale=320:-2,format=gray', `${dir}%04d.png`]);
const files = readdirSync(dir).sort();
let prev = null;
const diffs = [];
for (let i = 0; i < files.length; i++) {
  const buf = await sharp(`${dir}${files[i]}`).greyscale().raw().toBuffer();
  if (prev) {
    let s = 0;
    for (let j = 0; j < buf.length; j++) s += Math.abs(buf[j] - prev[j]);
    diffs.push({ f: i, d: s / buf.length }); // frame i (0-based) against the one before
  }
  prev = buf;
}
rmSync(dir, { recursive: true, force: true });
console.log(`${files.length} frames`);
for (const { f, d } of [...diffs].sort((a, b) => b.d - a.d).slice(0, Number(n))) console.log(`f${f}: ${d.toFixed(2)}`);
