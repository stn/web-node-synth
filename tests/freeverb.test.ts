import { describe, expect, it } from 'vitest';
import { FreeverbCore } from '../src/audio/dsp/FreeverbCore';

describe('FreeverbCore', () => {
  const SR = 48000;

  it('produces a decaying stereo tail without NaN or blow-up at max roomSize', () => {
    const reverb = new FreeverbCore(SR);

    // Feed a unit impulse
    const first = reverb.processSample(1, 1, 1.0, 0.2, 0.5);
    expect(Number.isFinite(first.left)).toBe(true);
    expect(Number.isFinite(first.right)).toBe(true);

    let energyEarly = 0;
    let energyLate = 0;
    let maxAbs = 0;

    for (let i = 0; i < SR * 2; i++) {
      const s = reverb.processSample(0, 0, 1.0, 0.2, 1.0);
      expect(Number.isFinite(s.left)).toBe(true);
      expect(Number.isFinite(s.right)).toBe(true);
      const peak = Math.max(Math.abs(s.left), Math.abs(s.right));
      if (peak > maxAbs) maxAbs = peak;
      if (i >= 1000 && i < 12000) energyEarly += s.left * s.left + s.right * s.right;
      if (i >= SR * 1.5) energyLate += s.left * s.left + s.right * s.right;
    }

    expect(energyEarly).toBeGreaterThan(0.001);
    expect(energyLate).toBeLessThan(energyEarly);
    expect(maxAbs).toBeLessThan(2.0);
  });

  it('passes pure dry signal when mix is 0', () => {
    const reverb = new FreeverbCore(SR);
    const out = reverb.processSample(0.42, -0.25, 0.8, 0.3, 0);
    expect(out.left).toBeCloseTo(0.42, 6);
    expect(out.right).toBeCloseTo(-0.25, 6);
  });
});
