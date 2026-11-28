// Shared by audio.ts and sound-check.ts: the sample rate, WAV in and out, and loudness after ITU-R BS.1770-4.
export const SR = 48000;

/** Integrated loudness in LUFS: K-weighted, 400 ms blocks at 75% overlap, gated at -70 LUFS and then 10 LU down. */
export const loudness = (L: Float32Array, R: Float32Array): number => {
  // The K-weighting filter's two stages at 48 kHz, coefficients from the standard.
  const stages = [
    {b: [1.53512485958697, -2.69169618940638, 1.19839281085285], a: [-1.69065929318241, 0.73248077421585]},
    {b: [1.0, -2.0, 1.0], a: [-1.99004745483398, 0.99007225036621]},
  ];
  const weigh = (x: Float32Array) => {
    let y: Float32Array = x;
    for (const {b, a} of stages) {
      const o = new Float32Array(y.length);
      let [x1, x2, y1, y2] = [0, 0, 0, 0];
      for (let i = 0; i < y.length; i++) {
        const v = b[0] * y[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2;
        [x2, x1, y2, y1] = [x1, y[i], y1, v];
        o[i] = v;
      }
      y = o;
    }
    return y;
  };
  const [l, r] = [weigh(L), weigh(R)];
  const block = Math.floor(0.4 * SR);
  const hop = Math.floor(block / 4);
  const powers: number[] = [];
  for (let s = 0; s + block <= l.length; s += hop) {
    let sum = 0;
    for (let i = s; i < s + block; i++) sum += l[i] * l[i] + r[i] * r[i];
    powers.push(sum / block);
  }
  const lufs = (p: number) => -0.691 + 10 * Math.log10(p);
  const mean = (ps: number[]) => ps.reduce((a, b) => a + b, 0) / ps.length;
  const abs = powers.filter((p) => lufs(p) > -70);
  const rel = lufs(mean(abs)) - 10;
  return lufs(mean(abs.filter((p) => lufs(p) > rel)));
};

export const peakDb = (L: Float32Array, R: Float32Array): number => {
  let peak = 0;
  for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  return 20 * Math.log10(peak);
};

/** 16-bit stereo PCM WAV. */
export const wav = (L: Float32Array, R: Float32Array): Buffer => {
  const pcm = Buffer.alloc(L.length * 4);
  const s16 = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * 32767);
  for (let i = 0; i < L.length; i++) {
    pcm.writeInt16LE(s16(L[i]), i * 4);
    pcm.writeInt16LE(s16(R[i]), i * 4 + 2);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(SR, 24);
  h.writeUInt32LE(SR * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
};

/** Reads a 16-bit stereo WAV at 48 kHz (what wav() writes, and what ffmpeg is asked for), finding its data chunk. */
export const readWav = (buf: Buffer): {L: Float32Array; R: Float32Array} => {
  let o = 12;
  let fmt = {ch: 0, sr: 0, bits: 0};
  while (o < buf.length) {
    const id = buf.toString('ascii', o, o + 4);
    const size = buf.readUInt32LE(o + 4);
    if (id === 'fmt ') fmt = {ch: buf.readUInt16LE(o + 10), sr: buf.readUInt32LE(o + 12), bits: buf.readUInt16LE(o + 22)};
    if (id === 'data') {
      if (fmt.ch !== 2 || fmt.sr !== SR || fmt.bits !== 16) throw new Error(`expected 16-bit stereo at ${SR} Hz, got ${JSON.stringify(fmt)}`);
      const n = Math.floor(Math.min(size, buf.length - o - 8) / 4);
      const [L, R] = [new Float32Array(n), new Float32Array(n)];
      for (let i = 0; i < n; i++) (L[i] = buf.readInt16LE(o + 8 + i * 4) / 32768), (R[i] = buf.readInt16LE(o + 10 + i * 4) / 32768);
      return {L, R};
    }
    o += 8 + size + (size % 2);
  }
  throw new Error('no data chunk');
};
