/**
 * The film's sound, made from code alone (no samples, nothing to license): a drum machine and a bassline at 120 bpm,
 * on the film's own grid (src/timeline.ts), so every cut and every selling point lands on a beat. A tight kick, a clap
 * on the backbeat, closed hats in sixteenths, a bassline over four chords, a snare fill into the whole-site section and
 * one last hit on the end card, left to ring out. No pads, plucks, bells or arpeggios. The film makes sense muted.
 * Mastered to -14 LUFS integrated with peaks under -1 dBFS. Writes public/audio/lofting.wav (kept out of git).
 * With `howto`, a calmer bed for the how-to (src/howto.ts) at its length: kick, clap and bass only, no selling-point
 * stabs, fill, hats or clicks, the end hit on its end card, at -20 LUFS. Writes public/audio/lofting-howto.wav;
 * `howto-short` does the same at the Short's length and writes public/audio/lofting-howto-short.wav.
 *   npx tsx scripts/audio.ts [howto|howto-short]
 */
import {mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {HOWTO_CUTS} from '../src/howto';
import {B, BEAT, CLICKS, FPS, INTRO, TOTAL} from '../src/timeline';
import {loudness, peakDb, SR, wav} from './sound';

const HOWTO = process.argv[2]?.startsWith('howto');
const CUT = HOWTO_CUTS[process.argv[2] === 'howto-short' ? '9x16' : '16x9'];
const LEN = Math.ceil(((HOWTO ? CUT.total : TOTAL) / FPS) * SR);
const L = new Float32Array(LEN);
const R = new Float32Array(LEN);
const beatSec = BEAT / FPS; // 0.5 s
const at = (beat: number) => beat * beatSec;
const beatOf = (frame: number) => frame / BEAT;
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0), seed / 2 ** 32);
const add = (i: number, l: number, r = l) => {
  if (i >= 0 && i < LEN) (L[i] += l), (R[i] += r);
};

// A two-pole band-pass (RBJ biquad), for the clap and snare noise.
const bandpass = (f0: number, q: number) => {
  const w = (2 * Math.PI * f0) / SR;
  const alpha = Math.sin(w) / (2 * q);
  const [b0, b2, a0, a1, a2] = [alpha, -alpha, 1 + alpha, -2 * Math.cos(w), 1 - alpha];
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return (x: number) => {
    const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    return y;
  };
};

const kicks: number[] = [];
/** Kick: a sine falling from 150 Hz to 48 Hz, with a 3 ms click on top. */
const kick = (t0: number, amp = 1) => {
  kicks.push(t0);
  let ph = 0;
  for (let i = 0; i < 0.4 * SR; i++) {
    const t = i / SR;
    ph += (2 * Math.PI * (48 + 102 * Math.exp(-t * 32))) / SR;
    const body = Math.sin(ph) * Math.exp(-t * 7.5);
    const click = i < 0.003 * SR ? (rnd() * 2 - 1) * (1 - t / 0.003) * 0.5 : 0;
    add(Math.floor(t0 * SR) + i, (body + click) * 0.9 * amp);
  }
};
/** Clap: three quick bursts of band-passed noise, then a short tail. */
const clap = (t0: number, amp = 1) => {
  const bp = bandpass(1300, 1.4);
  for (let i = 0; i < 0.22 * SR; i++) {
    const t = i / SR;
    const burst = [0, 0.011, 0.022].reduce((e, d) => e + (t >= d ? Math.exp(-(t - d) * 140) : 0), 0);
    const env = t < 0.03 ? burst : Math.exp(-(t - 0.03) * 22);
    const v = bp(rnd() * 2 - 1) * env * 1.6 * amp;
    add(Math.floor(t0 * SR) + i, v * 0.9, v * 1.1);
  }
};
/** Snare, for the fill: a 190 Hz knock and band-passed noise. */
const snare = (t0: number, amp = 1) => {
  const bp = bandpass(2400, 0.8);
  for (let i = 0; i < 0.16 * SR; i++) {
    const t = i / SR;
    const v = (Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t * 40) * 0.5 + bp(rnd() * 2 - 1) * Math.exp(-t * 28) * 1.2) * amp;
    add(Math.floor(t0 * SR) + i, v);
  }
};
/** Hats: noise through a first difference (bright), short for closed, longer for open. */
const hat = (t0: number, amp: number, open = false, pan = 0.6) => {
  let prev = 0;
  const decay = open ? 13 : 70;
  for (let i = 0; i < (open ? 0.25 : 0.06) * SR; i++) {
    const t = i / SR;
    const n = rnd() * 2 - 1;
    const v = (n - prev) * 0.5 * Math.exp(-t * decay) * amp;
    prev = n;
    add(Math.floor(t0 * SR) + i, v * (1 - pan) * 2, v * pan * 2);
  }
};
/** The pointer's click: a dry tick, quiet. */
const tick = (t0: number) => {
  for (let i = 0; i < 0.012 * SR; i++) add(Math.floor(t0 * SR) + i, (rnd() * 2 - 1) * Math.exp(-(i / SR) * 400) * 0.35);
};

// Bass: a saw and a sine an octave down, through two one-pole low-passes, ducked under the kick.
const bass = new Float32Array(LEN);
const note = (t0: number, dur: number, m: number, amp = 1, decay = 0) => {
  const f = mtof(m);
  let [y1, y2, ph] = [0, 0, 0];
  for (let i = 0; i < (dur + 0.08) * SR; i++) {
    const t = i / SR;
    ph = (ph + f / SR) % 1;
    const saw = 2 * ph - 1;
    const sub = Math.sin(2 * Math.PI * ph);
    const env = Math.min(1, t / 0.004) * (t < dur ? 0.75 + 0.25 * Math.exp(-t * 12) : Math.exp(-(t - dur) * 60)) * Math.exp(-t * decay);
    const cut = 1 - Math.exp((-2 * Math.PI * (260 + 900 * Math.exp(-t * 14))) / SR);
    y1 += cut * (saw * 0.6 + sub - y1);
    y2 += cut * (y1 - y2);
    const j = Math.floor(t0 * SR) + i;
    if (j < LEN) bass[j] += y2 * env * 0.55 * amp;
  }
};

// The grid. Beats from 0 at frame 0; the end card's hit is the last.
const END = beatOf(HOWTO ? CUT.step.end.from : B.end);
const FILL = HOWTO ? -Infinity : beatOf(B.site) - 2; // two beats of fill into "Or copy the whole site."
const ROOTS = [33, 29, 36, 31]; // A, F, C, G, a bar each
// One bar of bass in eighths: root, root, octave, root; root, fifth, octave, ghost.
const RIFF = [0, 0, 12, 0, 0, 7, 12, 0];
const RIFF_AMP = [1, 0.6, 0.8, 0.7, 1, 0.7, 0.8, 0.45];

for (let b = 0; b < END; b++) {
  const t = at(b);
  const inFill = b >= FILL && b < FILL + 2;
  const intro = !HOWTO && b < beatOf(B.copy);
  // Kick on every beat (four on the floor), pulled back during the fill's second beat for the snare roll.
  if (!(inFill && b === FILL + 1)) kick(t, intro ? 0.9 : 1);
  // Clap on the backbeat, from the first selling point.
  if (b % 2 === 1 && !inFill) clap(t, intro ? 0.8 : 1);
  // Hats: eighths in the intro, sixteenths after; open hat on the off-beat once the whole-site section starts.
  for (let s = 0; s < 4 && !HOWTO; s++) {
    if (intro && s % 2 === 1) continue;
    const accent = s === 2 ? 1 : s === 0 ? 0.55 : 0.4;
    const open = s === 2 && b >= beatOf(B.site) && !inFill;
    hat(t + (s * beatSec) / 4, (open ? 0.5 : 0.32) * accent, open, s % 2 ? 0.35 : 0.65);
  }
  // Fill: sixteenth snares rising in level, then thirty-seconds on the last half beat.
  if (inFill) {
    const steps = b === FILL ? 4 : 8;
    for (let s = 0; s < steps; s++) snare(t + (s * beatSec) / steps, 0.35 + 0.65 * ((b - FILL) * 4 + s * (4 / steps)) / 8);
  }
  // Bass: from the first selling point, on the riff, a bar per chord.
  if (b >= 1) {
    const root = ROOTS[Math.floor(b / 4) % 4];
    for (let e = 0; e < 2; e++) {
      const step = (b % 4) * 2 + e;
      if (intro && e === 1) continue; // the intro's bass lands only with the words
      if (inFill && b === FILL + 1) continue;
      note(t + (e * beatSec) / 2, beatSec / 2 - 0.04, root + RIFF[step], RIFF_AMP[step]);
    }
  }
}
// The selling points: each lands with a bass stab an octave up, on its beat.
if (!HOWTO) for (const f of INTRO.points) note(at(beatOf(f)), 0.18, 45, 0.8);
// The end card: one hit on the downbeat, kick, clap and a long low A, then nothing.
kick(at(END), 1.1);
clap(at(END), 0.9);
note(at(END), 1.8, 33, 1.2, 2.2); // dies away over about a second and a half
if (!HOWTO) for (const f of CLICKS) tick(f / FPS);

// Duck the bass under each kick, then mix it in.
for (const k of kicks) {
  const i0 = Math.floor(k * SR);
  for (let i = 0; i < 0.18 * SR && i0 + i < LEN; i++) bass[i0 + i] *= 1 - 0.55 * Math.exp(-(i / SR) * 18);
}
for (let i = 0; i < LEN; i++) add(i, bass[i]);

// Master: gentle saturation, then gain to -14 LUFS and a look-ahead limiter at -1.5 dBFS, twice to settle.
for (let i = 0; i < LEN; i++) (L[i] = Math.tanh(L[i] * 0.9)), (R[i] = Math.tanh(R[i] * 0.9));
const TARGET = HOWTO ? -20 : -14;
const ceiling = 10 ** (-1.5 / 20);
const limit = () => {
  const look = Math.floor(0.004 * SR);
  const need = new Float32Array(LEN);
  for (let i = 0; i < LEN; i++) need[i] = Math.min(1, ceiling / Math.max(1e-9, Math.abs(L[i]), Math.abs(R[i])));
  let g = 1;
  for (let i = 0; i < LEN; i++) {
    let m = 1;
    for (let j = i; j < Math.min(LEN, i + look); j++) m = Math.min(m, need[j]);
    g = m < g ? m : g + (m - g) * (1 - Math.exp(-1 / (0.06 * SR))); // instant attack (with look-ahead), 60 ms release
    L[i] *= g;
    R[i] *= g;
  }
};
for (let pass = 0; pass < 3; pass++) {
  const gain = 10 ** ((TARGET - loudness(L, R)) / 20);
  for (let i = 0; i < LEN; i++) (L[i] *= gain), (R[i] *= gain);
  limit();
}

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public', HOWTO ? CUT.audio : 'audio/lofting.wav');
mkdirSync(path.dirname(out), {recursive: true});
writeFileSync(out, wav(L, R));
console.log(`wrote ${out} (${(LEN / SR).toFixed(2)} s, ${loudness(L, R).toFixed(1)} LUFS, peak ${peakDb(L, R).toFixed(1)} dBFS)`);
