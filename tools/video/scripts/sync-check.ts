/**
 * Checks that the sound in a Remotion render plays on time. Renders the first 3 s of Demo-1x1, small, through Remotion's
 * own AAC path, and measures how far its sound sits from public/audio/lofting.wav. Remotion before 4.0.530 dropped the
 * AAC encoder's 2048-sample start-up delay on the way into the MP4, so the sound came out 42.7 ms late
 * (remotion-dev/remotion#11704).
 *   npx tsx scripts/sync-check.ts
 * Exits 1 if the sound is more than 2 ms off.
 */
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readWav, SR} from './sound';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(path.join(tmpdir(), 'lofting-sync-'));
const run = (args: string[]) => execFileSync('npx', ['remotion', ...args], {cwd: root, stdio: ['ignore', 'ignore', 'inherit']});
let got: Float32Array;
try {
  run(['render', 'src/index.ts', 'Demo-1x1', `${dir}/a.mp4`, '--frames=0-89', '--scale=0.25', '--concurrency=1', '--log=error']);
  run(['ffmpeg', '-v', 'error', '-i', `${dir}/a.mp4`, '-vn', '-ac', '2', '-ar', String(SR), '-c:a', 'pcm_s16le', `${dir}/a.wav`]);
  got = readWav(readFileSync(`${dir}/a.wav`)).L;
} finally {
  rmSync(dir, {recursive: true, force: true});
}
const ref = readWav(readFileSync(path.join(root, 'public/audio/lofting.wav'))).L;

// The lag, within 50 ms either way, at which the render's sound best matches the WAV over 0.5 to 2.5 s.
const [from, to, max] = [SR / 2, (SR * 5) / 2, SR / 20];
let [best, lag] = [-Infinity, 0];
for (let d = -max; d <= max; d++) {
  let s = 0;
  for (let i = from; i < to; i++) s += ref[i] * (got[i + d] ?? 0);
  if (s > best) [best, lag] = [s, d];
}
const ms = (lag / SR) * 1000;
console.log(`sound in the render: ${ms >= 0 ? '+' : ''}${ms.toFixed(2)} ms (${lag} samples) against the WAV`);
if (Math.abs(ms) > 2) console.log('FAIL: the render plays its sound off time');
process.exit(Math.abs(ms) > 2 ? 1 : 0);
