/**
 * The film's sound, made from code alone: a soft pad, a pluck as each caption lands, and small UI sounds on the film's
 * own moments (clicks, the paste landing, typing, the rings, the cards). No samples, so nothing to license. The film
 * makes sense with it muted. Writes public/audio/lofting.wav (kept out of git; deliver.mjs makes it first).
 *   npx tsx scripts/audio.ts
 */
import {mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {B, CAPTIONS, CLICKS, FPS, T, TOTAL} from '../src/timeline';

const SR = 48000;
const LEN = Math.ceil((TOTAL / FPS + 0.1) * SR);
const L = new Float32Array(LEN);
const R = new Float32Array(LEN);
const sec = (frame: number) => frame / FPS;
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
let seed = 11;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0), seed / 2 ** 32);
const add = (i: number, l: number, r = l) => {
  if (i >= 0 && i < LEN) (L[i] += l), (R[i] += r);
};

// Pad: four chords, detuned additive voices through a low-pass that opens after the first beat and closes at the end.
const CHORDS = [
  [57, 60, 64, 67], // Am7
  [53, 57, 60, 64], // Fmaj7
  [48, 55, 59, 64], // Cmaj7
  [55, 59, 62, 66], // G6-ish, back to Am
];
const BAR = 2.4;
const tEnd = TOTAL / FPS;
const tOpen = sec(B.paste);
const tEndCard = sec(T.endIn);
{
  const padL = new Float32Array(LEN);
  const padR = new Float32Array(LEN);
  for (let b = 0; b * BAR < tEnd; b++) {
    const chord = b * BAR >= tEndCard - 0.01 ? CHORDS[2] : CHORDS[b % 4];
    const [t0, t1] = [b * BAR, b * BAR + BAR + 0.8];
    for (const note of chord) {
      for (const [det, pan] of [[-0.003, 0.3], [0.0035, 0.7]]) {
        const f0 = mtof(note) * (1 + det);
        const ph = rnd() * Math.PI * 2;
        for (let i = Math.floor(t0 * SR); i < Math.min(LEN, t1 * SR); i++) {
          const t = i / SR - t0;
          const env = Math.min(1, t / 0.5) * Math.min(1, Math.max(0, (t1 - t0 - t) / 0.8));
          let v = 0;
          for (let h = 1; h <= 4; h++) v += Math.sin(2 * Math.PI * f0 * h * (i / SR) + ph * h) / (h * 1.6);
          v *= env * 0.016;
          padL[i] += v * (1 - pan);
          padR[i] += v * pan;
        }
      }
    }
  }
  let [yl, yr] = [0, 0];
  for (let i = 0; i < LEN; i++) {
    const t = i / SR;
    const cutoff = t < tOpen ? 600 + 900 * (t / tOpen) : t < tEndCard ? 1500 : 1500 - 700 * Math.min(1, (t - tEndCard) / 2.5);
    const a = 1 - Math.exp((-2 * Math.PI * cutoff) / SR);
    yl += a * (padL[i] - yl);
    yr += a * (padR[i] - yr);
    const fade = Math.min(1, t / 0.6) * (t > tEnd - 1.5 ? Math.max(0, (tEnd - t) / 1.5) : 1);
    add(i, yl * fade, yr * fade);
  }
}

// A pluck with a short echo.
const pluck = (t0: number, note: number, amp: number, pan = 0.5) => {
  const f = mtof(note);
  for (const [delay, g, p] of [[0, 1, pan], [0.3, 0.3, 1 - pan]]) {
    for (let i = 0; i < 0.5 * SR; i++) {
      const t = i / SR;
      const v = (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 18)) * Math.exp(-t * 7) * amp * g;
      add(Math.floor((t0 + delay) * SR) + i, v * (1 - p), v * p);
    }
  }
};
// A click: a high tick with a little body.
const click = (t0: number, amp: number) => {
  let prev = 0;
  for (let i = 0; i < 0.05 * SR; i++) {
    const t = i / SR;
    const n = rnd() * 2 - 1;
    const v = ((n - prev) * 0.6 * Math.exp(-t * 120) + Math.sin(2 * Math.PI * 1800 * t) * Math.exp(-t * 90) * 0.5) * amp;
    prev = n;
    add(Math.floor(t0 * SR) + i, v);
  }
};
// A soft thump, for the paste landing.
const thump = (t0: number, amp: number) => {
  let ph = 0;
  for (let i = 0; i < 0.35 * SR; i++) {
    const t = i / SR;
    ph += (2 * Math.PI * (55 + 70 * Math.exp(-t * 25))) / SR;
    add(Math.floor(t0 * SR) + i, Math.sin(ph) * Math.exp(-t * 10) * amp);
  }
};
// A short blip, for rings and cards.
const blip = (t0: number, note: number, amp: number, pan = 0.5) => {
  const f = mtof(note);
  for (let i = 0; i < 0.12 * SR; i++) {
    const t = i / SR;
    const v = Math.sin(2 * Math.PI * f * t) * Math.min(1, t / 0.004) * Math.exp(-t * 35) * amp;
    add(Math.floor(t0 * SR) + i, v * (1 - pan), v * pan);
  }
};
// A bell chord for the end card.
const bell = (t0: number, notes: number[], amp: number) => {
  notes.forEach((m, j) => {
    const f = mtof(m);
    for (let i = 0; i < 3 * SR; i++) {
      const t = i / SR;
      const v = (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t * 4)) * Math.exp(-t * 1.5) * amp;
      const pan = 0.3 + (0.4 * j) / (notes.length - 1);
      add(Math.floor((t0 + j * 0.035) * SR) + i, v * (1 - pan), v * pan);
    }
  });
};

const NOTES = [69, 72, 76, 74, 72, 76, 79, 81];
CAPTIONS.forEach((c, i) => pluck(sec(c.in), NOTES[i % NOTES.length], 0.06, 0.35 + 0.3 * (i % 2)));
for (const f of CLICKS) click(sec(f), 0.5);
click(sec(T.keys), 0.45);
thump(sec(T.land), 0.35);
blip(sec(T.land + 2), 76, 0.08);
for (let f = T.type; f < T.typed; f += 2) click(sec(f) + rnd() * 0.01, 0.16 + rnd() * 0.06);
T.rings.forEach((f, i) => blip(sec(f), [72, 76, 79][i], 0.07, 0.3 + i * 0.2));
for (let i = 0; i < 8; i++) blip(sec(T.cards + i * 3), 84 + (i % 4) * 2, 0.03, 0.3 + (i % 4) * 0.13);
blip(sec(T.copied), 79, 0.07);
blip(sec(T.near), 74, 0.06);
bell(sec(T.endIn + 6), [57, 64, 69, 72, 76], 0.045);

// Master: soft clip, then normalise to -1 dBFS.
let peak = 0;
for (let i = 0; i < LEN; i++) {
  L[i] = Math.tanh(L[i] * 1.2);
  R[i] = Math.tanh(R[i] * 1.2);
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const g = 0.89 / peak;
const pcm = Buffer.alloc(LEN * 4);
for (let i = 0; i < LEN; i++) {
  pcm.writeInt16LE(Math.round(L[i] * g * 32767), i * 4);
  pcm.writeInt16LE(Math.round(R[i] * g * 32767), i * 4 + 2);
}
const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + pcm.length, 4);
header.write('WAVEfmt ', 8);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(2, 22);
header.writeUInt32LE(SR, 24);
header.writeUInt32LE(SR * 4, 28);
header.writeUInt16LE(4, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(pcm.length, 40);
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/audio/lofting.wav');
mkdirSync(path.dirname(out), {recursive: true});
writeFileSync(out, Buffer.concat([header, pcm]));
console.log(`wrote ${out} (${(LEN / SR).toFixed(2)} s, gain ${g.toFixed(2)})`);
