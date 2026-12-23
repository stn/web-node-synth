import { describe, expect, it } from 'vitest';
import { AdsrCore } from '../src/audio/dsp/AdsrCore';

describe('AdsrCore', () => {
  const SR = 48000;

  it('transitions cleanly through Attack -> Decay -> Sustain -> Release -> Idle', () => {
    const env = new AdsrCore(SR);
    expect(env.getStage()).toBe('idle');

    // Gate high: attack (10ms = 480 samples)
    let peak = 0;
    for (let i = 0; i < 600; i++) {
      peak = Math.max(peak, env.processSample(1, 0.01, 0.05, 0.5, 0.05));
    }
    expect(peak).toBeCloseTo(1.0, 2);
    expect(['decay', 'sustain']).toContain(env.getStage());

    // Continue holding gate through decay (50ms = 2400 samples) -> sustain
    let val = 0;
    for (let i = 0; i < 6000; i++) {
      val = env.processSample(1, 0.01, 0.05, 0.5, 0.05);
    }
    expect(env.getStage()).toBe('sustain');
    expect(val).toBeCloseTo(0.5, 2);

    // Gate low: release (50ms) -> idle
    for (let i = 0; i < 6000; i++) {
      val = env.processSample(0, 0.01, 0.05, 0.5, 0.05);
    }
    expect(env.getStage()).toBe('idle');
    expect(val).toBe(0);
  });

  it('retriggers smoothly without discontinuity jumps', () => {
    const env = new AdsrCore(SR);
    // Rise partway and release partway
    for (let i = 0; i < 1000; i++) {
      env.processSample(1, 0.01, 0.05, 0.7, 0.1);
    }
    let beforeRetrig = 0;
    for (let i = 0; i < 500; i++) {
      beforeRetrig = env.processSample(0, 0.01, 0.05, 0.7, 0.1);
    }
    expect(beforeRetrig).toBeGreaterThan(0.1);

    // Retrigger gate high: first sample must continue smoothly from beforeRetrig
    const afterRetrig = env.processSample(1, 0.02, 0.05, 0.7, 0.1);
    expect(Math.abs(afterRetrig - beforeRetrig)).toBeLessThan(0.05);
    expect(env.getStage()).toBe('attack');
  });
});
