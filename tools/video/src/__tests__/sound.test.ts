import {describe, expect, it} from 'vitest';
import {loudness, readWav, SR, wav} from '../../scripts/sound';

const sine = (amp: number, hz = 997, sec = 3) => Float32Array.from({length: SR * sec}, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / SR));

describe('loudness meter (BS.1770)', () => {
  it('reads a full-scale 997 Hz sine in both channels as 0 LUFS, and 20 dB down as -20', () => {
    const s = sine(1);
    expect(loudness(s, s)).toBeCloseTo(0, 0);
    const q = sine(0.1);
    expect(loudness(q, q)).toBeCloseTo(-20, 0);
  });
  it('writes a WAV it can read back', () => {
    const s = sine(0.5, 440, 1);
    const {L, R} = readWav(wav(s, s));
    expect(L.length).toBe(s.length);
    expect(Math.abs(R[1000] - s[1000])).toBeLessThan(1e-4);
  });
});
