import { describe, expect, it } from 'vitest';
import { NoiseCore } from '../src/audio/dsp/NoiseCore';

describe('NoiseCore', () => {
  it('generates bounded, non-constant white and pink noise', () => {
    const white = new NoiseCore(12345);
    const pink = new NoiseCore(12345);

    let whiteSumSq = 0;
    let pinkSumSq = 0;
    let whiteMax = 0;
    let pinkMax = 0;

    for (let i = 0; i < 4096; i++) {
      const w = white.processSample(0, 1);
      const p = pink.processSample(1, 1);
      expect(Number.isFinite(w)).toBe(true);
      expect(Number.isFinite(p)).toBe(true);
      whiteSumSq += w * w;
      pinkSumSq += p * p;
      whiteMax = Math.max(whiteMax, Math.abs(w));
      pinkMax = Math.max(pinkMax, Math.abs(p));
    }

    expect(Math.sqrt(whiteSumSq / 4096)).toBeGreaterThan(0.2);
    expect(Math.sqrt(pinkSumSq / 4096)).toBeGreaterThan(0.05);
    expect(whiteMax).toBeLessThanOrEqual(1.0);
    expect(pinkMax).toBeLessThan(1.5);
  });

  it('outputs silence when level is 0', () => {
    const noise = new NoiseCore(999);
    for (let i = 0; i < 64; i++) {
      expect(noise.processSample(0, 0)).toBe(0);
      expect(noise.processSample(1, 0)).toBe(0);
    }
  });
});
