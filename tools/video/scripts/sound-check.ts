/**
 * Checks the sound, since no one listens to it here: loudness and peak, whether the kick actually lands on the beat
 * grid and on every cut, and a picture (waveform over spectrogram, with the beat grid, the cuts and the selling points
 * drawn on) to look at. Takes the WAV, or a rendered MP4, whose sound it pulls out with Remotion's ffmpeg.
 *   npx tsx scripts/sound-check.ts [public/audio/lofting.wav | ../../out/video/lofting-demo-16x9.mp4] [picture.png]
 * Exits 1 if the film is too loud, clips, or a cut misses its beat by more than 10 ms.
 */
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {B, BEAT, BEATS, FPS, INTRO, TOTAL} from '../src/timeline';
import {loudness, peakDb, readWav, SR} from './sound';

const here = path.dirname(fileURLToPath(import.meta.url));
const input = process.argv[2] ?? path.join(here, '../public/audio/lofting.wav');
const picture = process.argv[3] ?? path.join(here, '../../../out/video/lofting-demo-sound.png');

let buf: Buffer;
if (input.endsWith('.mp4')) {
  const dir = mkdtempSync(path.join(tmpdir(), 'lofting-sound-'));
  execFileSync('npx', ['remotion', 'ffmpeg', '-v', 'error', '-i', input, '-vn', '-ac', '2', '-ar', String(SR), '-c:a', 'pcm_s16le', `${dir}/a.wav`], {cwd: path.join(here, '..')});
  buf = readFileSync(`${dir}/a.wav`);
  rmSync(dir, {recursive: true, force: true});
} else buf = readFileSync(input);
const {L, R} = readWav(buf);

// Onsets: the low band's energy in 1 ms steps; near each grid time, where it rises fastest.
const lowpass = (x: Float32Array, hz: number) => {
  const a = 1 - Math.exp((-2 * Math.PI * hz) / SR);
  const y = new Float32Array(x.length);
  let [s1, s2] = [0, 0];
  for (let i = 0; i < x.length; i++) (s1 += a * (x[i] - s1)), (s2 += a * (s1 - s2)), (y[i] = s2);
  return y;
};
const mono = new Float32Array(L.length).map((_, i) => (L[i] + R[i]) / 2);
const low = lowpass(mono, 160);
const step = SR / 1000;
const env = new Float32Array(Math.floor(low.length / step));
for (let k = 0; k < env.length; k++) {
  let s = 0;
  for (let i = k * step; i < (k + 1) * step; i++) s += low[i] * low[i];
  env[k] = s / step;
}
const onsetNear = (sec: number) => {
  // The first moment the low band has climbed half way from its quietest point before to its loudest after.
  const c = Math.round(sec * 1000);
  const [from, to] = [Math.max(0, c - 40), Math.min(env.length, c + 80)];
  let peak = 0;
  for (let k = from; k < to; k++) peak = Math.max(peak, env[k]);
  let floor = Infinity;
  for (let k = from; k < to; k++) {
    floor = Math.min(floor, env[k]);
    if (env[k] - floor > 0.5 * (peak - floor)) return (k - c) / 1000;
  }
  return 0;
};
const endBeat = B.end / BEAT;
const grid = Array.from({length: endBeat + 1}, (_, b) => (b * BEAT) / FPS);
const offsets = grid.map(onsetNear);
const cuts = BEATS.slice(1).map((b) => ({id: b.id, t: B[b.id] / FPS, off: onsetNear(B[b.id] / FPS)}));

const lufs = loudness(L, R);
const peak = peakDb(L, R);
const ms = (s: number) => `${(s * 1000).toFixed(0)} ms`;
console.log(`${input}\n  ${(L.length / SR).toFixed(2)} s, integrated ${lufs.toFixed(1)} LUFS, sample peak ${peak.toFixed(2)} dBFS`);
console.log(`  kick against the beat grid (${grid.length} beats): mean ${ms(offsets.reduce((a, b) => a + Math.abs(b), 0) / offsets.length)}, worst ${ms(Math.max(...offsets.map(Math.abs)))}`);
for (const c of cuts) console.log(`  cut to ${c.id.padEnd(7)} at ${c.t.toFixed(2)} s: kick ${c.off >= 0 ? '+' : ''}${ms(c.off)}`);

// The picture: 60 px a second, waveform on top, spectrogram (log frequency, 30 Hz to 16 kHz) below.
const W = Math.ceil((TOTAL / FPS) * 60);
const [WH, SH, PAD] = [160, 260, 24];
const H = WH + SH + PAD * 2;
const px = Buffer.alloc(W * H * 3, 24);
const put = (x: number, y: number, [r, g, b]: number[]) => {
  const o = (y * W + x) * 3;
  (px[o] = r), (px[o + 1] = g), (px[o + 2] = b);
};
const perPx = L.length / W;
for (let x = 0; x < W; x++) {
  let peakCol = 0;
  for (let i = Math.floor(x * perPx); i < Math.min(L.length, (x + 1) * perPx); i++) peakCol = Math.max(peakCol, Math.abs(mono[i]));
  const h = Math.round(peakCol * (WH / 2));
  for (let y = WH / 2 - h; y <= WH / 2 + h; y++) put(x, PAD + y, [143, 176, 255]);
}
const N = 2048;
const fft = (re: Float64Array, im: Float64Array) => {
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) ([re[i], re[j]] = [re[j], re[i]]), ([im[i], im[j]] = [im[j], im[i]]);
  }
  for (let len = 2; len <= N; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < N; i += len)
      for (let k = 0; k < len / 2; k++) {
        const [wr, wi] = [Math.cos(ang * k), Math.sin(ang * k)];
        const [ur, ui] = [re[i + k], im[i + k]];
        const [vr, vi] = [re[i + k + len / 2] * wr - im[i + k + len / 2] * wi, re[i + k + len / 2] * wi + im[i + k + len / 2] * wr];
        (re[i + k] = ur + vr), (im[i + k] = ui + vi), (re[i + k + len / 2] = ur - vr), (im[i + k + len / 2] = ui - vi);
      }
  }
};
for (let x = 0; x < W; x++) {
  const c = Math.floor(x * perPx);
  const [re, im] = [new Float64Array(N), new Float64Array(N)];
  for (let i = 0; i < N; i++) re[i] = (mono[c + i - N / 2] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  fft(re, im);
  for (let y = 0; y < SH; y++) {
    const hz = 30 * (16000 / 30) ** (1 - y / SH);
    const bin = Math.round((hz * N) / SR);
    const db = 10 * Math.log10(re[bin] ** 2 + im[bin] ** 2 + 1e-12);
    const v = Math.max(0, Math.min(1, (db + 20) / 70));
    put(x, PAD * 2 + WH + y, [Math.round(255 * Math.min(1, v * 1.6)), Math.round(201 * v * v), Math.round(60 * v + 40 * (1 - v))]);
  }
}
const line = (sec: number, colour: string, width: number, label?: string) => {
  const x = Math.round(sec * 60);
  return `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${colour}" stroke-width="${width}"/>` + (label ? `<text x="${x + 3}" y="16" font-family="Helvetica" font-size="13" fill="${colour}">${label}</text>` : '');
};
const svg = `<svg width="${W}" height="${H}">${grid.map((t) => line(t, 'rgba(255,255,255,0.18)', 1)).join('')}${INTRO.points.map((f, i) => line(f / FPS, '#b4e3a0', 2, i ? undefined : 'selling points')).join('')}${cuts.map((c) => line(c.t, '#ff6b8a', 2, c.id)).join('')}</svg>`;
await sharp(px, {raw: {width: W, height: H, channels: 3}}).composite([{input: Buffer.from(svg)}]).png().toFile(picture);
console.log(`  picture: ${picture}`);

const bad = lufs > -13 || peak > -1 || cuts.some((c) => Math.abs(c.off) > 0.01);
if (bad) console.log('  FAIL: too loud, clipping, or a cut off its beat');
process.exit(bad ? 1 : 0);
