// Finds jumps and dead air: the mean change between each frame and the next, at 320px grey, through Remotion's own
// ffmpeg (whose build has no raw output, so frames go through small PNGs).
//   node scripts/framediff.mjs <file.mp4> [how many, default 12]   the biggest changes with their frames, to find jumps
//   node scripts/framediff.mjs <file.mp4> --static                  the longest stretch where nothing moves, before
//                                                                    the end card; exits 1 if it is over 0.7 s
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import sharp from 'sharp';

const [file, arg = '12'] = process.argv.slice(2);
if (!file) throw new Error('Usage: node scripts/framediff.mjs <file.mp4> [how many | --static]');
// A frame "changes" when its mean grey level moves by more than this. Measured on the 16:9 render, 28 Nov 2026: a still
// frame (the end card's hold) 0.000 to 0.003; the pointer alone gliding across the page 0.05 to 0.14.
const STILL = 0.03;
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

if (arg === '--static') {
  const { stillness, FPS } = JSON.parse(execFileSync('npx', ['tsx', '-e', "import {T, FPS} from './src/timeline'; console.log(JSON.stringify({stillness: T.stillness, FPS}))"], { encoding: 'utf8' }));
  let [run, worst, at] = [0, 0, 0];
  const runs = [];
  for (const { f, d } of diffs) {
    if (f >= stillness) break;
    if (d < STILL) run++;
    else if (run) runs.push([f - run, run]), (run = 0);
    if (run > worst) [worst, at] = [run, f - run + 1];
  }
  console.log(`still stretches of half a second or more: ${runs.filter(([, n]) => n >= 15).map(([f, n]) => `f${f} (${n})`).join(', ') || 'none'}`);
  const ok = worst / FPS <= 0.7;
  console.log(`longest still stretch before the end card: ${worst} frames (${(worst / FPS).toFixed(2)} s) from f${at}${ok ? '' : '  FAIL: over 0.7 s'}`);
  process.exit(ok ? 0 : 1);
}
for (const { f, d } of [...diffs].sort((a, b) => b.d - a.d).slice(0, Number(arg))) console.log(`f${f}: ${d.toFixed(2)}`);
