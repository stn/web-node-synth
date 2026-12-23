import { describe, expect, it } from 'vitest';
import { BitcrusherCore } from '../src/audio/dsp/BitcrusherCore';
import { KickCore } from '../src/audio/dsp/KickCore';
import { PercCore } from '../src/audio/dsp/PercCore';
import { QuantizerCore } from '../src/audio/dsp/QuantizerCore';
import { SampleHoldCore } from '../src/audio/dsp/SampleHoldCore';
import { SequencerCore } from '../src/audio/dsp/SequencerCore';
import { WavefolderCore } from '../src/audio/dsp/WavefolderCore';

describe('New modular DSP cores', () => {
  const SR = 48000;

  it('SequencerCore advances on rising clock edges, obeys step count, and resets cleanly', () => {
    const seq = new SequencerCore(SR);
    seq.setStepCount(4);
    seq.setStepPitch(0, 0);
    seq.setStepPitch(1, 7);
    seq.setStepPitch(2, 12);
    seq.setStepPitch(3, -12);
    seq.setStepGate(0, true);
    seq.setStepGate(1, false);
    seq.setStepGate(2, true);
    seq.setStepGate(3, true);

    // Beat 0
    const s0 = seq.processSample(1, 0);
    expect(seq.getStepIndex()).toBe(0);
    expect(s0.pitchCv).toBeCloseTo(0, 5);
    expect(s0.gate).toBe(1);
    seq.processSample(0, 0);

    // Beat 1 (gate disabled)
    const s1 = seq.processSample(1, 0);
    expect(seq.getStepIndex()).toBe(1);
    expect(s1.pitchCv).toBeCloseTo(7 / 12, 5);
    expect(s1.gate).toBe(0);
    seq.processSample(0, 0);

    // Beat 2
    const s2 = seq.processSample(1, 0);
    expect(seq.getStepIndex()).toBe(2);
    expect(s2.pitchCv).toBeCloseTo(1, 5);
    seq.processSample(0, 0);

    // Beat 3 -> wraps to 0 on next
    seq.processSample(1, 0);
    expect(seq.getStepIndex()).toBe(3);
    seq.processSample(0, 0);
    seq.processSample(1, 0);
    expect(seq.getStepIndex()).toBe(0);

    // Reset pulse resets back to step 0 cleanly
    seq.processSample(0, 0);
    seq.processSample(1, 0);
    expect(seq.getStepIndex()).toBe(1);
    seq.processSample(0, 1);
    expect(seq.getStepIndex()).toBe(0);
  });

  it('QuantizerCore snaps CV to Minor Pentatonic and fires a trigger on note change', () => {
    const q = new QuantizerCore(SR);
    // Scale 4 = Minor Pentatonic [0, 3, 5, 7, 10], root C (0), oct 0
    const first = q.processSample(0.02, 4, 0, 0); // near C4 -> 0
    expect(first.cv).toBeCloseTo(0, 5);
    expect(first.trig).toBe(0); // initial sample has no previous note

    // Move near D#4 (+3/12 = 0.25) -> snaps to 3/12 and emits trigger!
    const changed = q.processSample(0.24, 4, 0, 0);
    expect(changed.cv).toBeCloseTo(3 / 12, 5);
    expect(changed.trig).toBe(1);

    // Next octave wrap: 11.7 semitones -> wraps up to +12 (C5)
    expect(q.quantizeSemitone(11.7 / 12, 4, 0, 0)).toBe(12);
  });

  it('SampleHoldCore latches external voltage on trigger and stays constant between triggers', () => {
    const sh = new SampleHoldCore(SR, 42);
    // External mode (source = 0), range = 1, slew = 0
    expect(sh.processSample(0.5, 0, 0, 1, 0)).toBe(0);
    expect(sh.processSample(0.75, 1, 0, 1, 0)).toBeCloseTo(0.75, 5);
    // Input changes while trigger is low -> holds 0.75
    expect(sh.processSample(-0.9, 0, 0, 1, 0)).toBeCloseTo(0.75, 5);
    // Next trigger latches -0.9
    expect(sh.processSample(-0.9, 1, 0, 1, 0)).toBeCloseTo(-0.9, 5);
  });

  it('WavefolderCore remains bounded across saturation, fold, and fuzz modes', () => {
    const wf = new WavefolderCore();
    for (const mode of [0, 1, 2]) {
      for (const x of [-1, -0.5, 0, 0.5, 1]) {
        const y = wf.processSample(x, 0.5, mode, 12, 0.3, 1.0);
        expect(Number.isFinite(y)).toBe(true);
        expect(Math.abs(y)).toBeLessThanOrEqual(1.1);
      }
    }
    // Zero mix returns dry input
    expect(wf.processSample(0.37, 0, 1, 10, 0.2, 0)).toBeCloseTo(0.37, 6);
  });

  it('BitcrusherCore quantizes amplitude and decimates sample rate', () => {
    const bc = new BitcrusherCore();
    // 4x downsample, 3 bits, 100% wet
    const outputs: number[] = [];
    for (let i = 0; i < 8; i++) {
      outputs.push(bc.processSample(i / 8, 0, 3, 4, 1));
    }
    // First 3 samples hold 0 until phase reaches 4
    expect(outputs[0]).toBe(0);
    expect(outputs[1]).toBe(0);
    expect(outputs[2]).toBe(0);
    // Sample 3 updates heldSample and stays held for samples 4, 5, 6
    expect(outputs[4]).toBe(outputs[3]);
    expect(outputs[5]).toBe(outputs[3]);
  });

  it('KickCore and PercCore produce decaying bounded hits on trigger', () => {
    const kick = new KickCore(SR);
    expect(kick.processSample(0, 0, 52, 0.3, 0.7, 0.4)).toBe(0);

    let kickPeak = 0;
    kick.processSample(1, 0, 52, 0.25, 0.7, 0.4);
    for (let i = 0; i < SR; i++) {
      const s = kick.processSample(0, 0, 52, 0.25, 0.7, 0.4);
      expect(Number.isFinite(s)).toBe(true);
      kickPeak = Math.max(kickPeak, Math.abs(s));
    }
    expect(kickPeak).toBeGreaterThan(0.5);
    expect(kickPeak).toBeLessThanOrEqual(1.0);
    expect(kick.getEnvelope()).toBeLessThan(0.01);

    // Test all 4 PercCore voices (Snare, ClHat, OpHat, Clap)
    for (const voice of [0, 1, 2, 3]) {
      const perc = new PercCore(SR);
      let percPeak = 0;
      perc.processSample(1, voice, 2400, 0.15, 0.65);
      for (let i = 0; i < SR; i++) {
        const s = perc.processSample(0, voice, 2400, 0.15, 0.65);
        expect(Number.isFinite(s)).toBe(true);
        percPeak = Math.max(percPeak, Math.abs(s));
      }
      expect(percPeak).toBeGreaterThan(0.15);
      expect(percPeak).toBeLessThanOrEqual(1.0);
    }
  });
});
