import { describe, expect, it } from 'vitest';
import {
  C4_HZ,
  cvToFreq,
  dbToGain,
  formatParamValue,
  freqToCv,
  gainToDb,
  midiToCv,
  midiToFreq,
  normalizedToParam,
  paramToNormalized,
  semitoneToNoteName,
} from '../src/audio/math';

describe('audio math utilities', () => {
  it('converts 1V/Oct CV to frequency accurately', () => {
    expect(cvToFreq(0)).toBeCloseTo(C4_HZ, 5);
    expect(cvToFreq(1)).toBeCloseTo(C4_HZ * 2, 5);
    expect(cvToFreq(-1)).toBeCloseTo(C4_HZ / 2, 5);
    // A4 is 9 semitones above C4
    expect(cvToFreq(9 / 12)).toBeCloseTo(440, 5);
  });

  it('round-trips freqToCv and cvToFreq', () => {
    for (const freq of [55, 110, 261.6256, 440, 880, 3520]) {
      expect(cvToFreq(freqToCv(freq))).toBeCloseTo(freq, 4);
    }
  });

  it('maps MIDI notes cleanly to 1V/Oct CV and frequency', () => {
    expect(midiToCv(60)).toBe(0);
    expect(midiToCv(72)).toBe(1);
    expect(midiToCv(48)).toBe(-1);
    expect(midiToFreq(69)).toBeCloseTo(440, 5);
    expect(cvToFreq(midiToCv(69))).toBeCloseTo(440, 5);
  });

  it('round-trips normalized parameter mappings across linear, log, and exp curves', () => {
    // Linear
    expect(normalizedToParam(0.5, -1, 1, 'linear')).toBeCloseTo(0, 6);
    expect(paramToNormalized(0, -1, 1, 'linear')).toBeCloseTo(0.5, 6);

    // Log (20 Hz .. 20000 Hz)
    const midFreq = normalizedToParam(0.5, 20, 20000, 'log');
    expect(midFreq).toBeCloseTo(Math.sqrt(20 * 20000), 4);
    expect(paramToNormalized(midFreq, 20, 20000, 'log')).toBeCloseTo(0.5, 6);

    // Exp
    const expVal = normalizedToParam(0.5, 0, 10, 'exp');
    expect(expVal).toBeCloseTo(2.5, 6);
    expect(paramToNormalized(expVal, 0, 10, 'exp')).toBeCloseTo(0.5, 6);
  });

  it('converts dB and linear gain consistently', () => {
    expect(dbToGain(0)).toBeCloseTo(1, 6);
    expect(dbToGain(-6)).toBeCloseTo(0.501187, 4);
    expect(dbToGain(-60)).toBe(0);
    expect(gainToDb(1)).toBeCloseTo(0, 6);
    expect(gainToDb(0)).toBe(-100);
  });

  it('formats musical note names and parameter readouts', () => {
    expect(semitoneToNoteName(0)).toBe('C4');
    expect(semitoneToNoteName(9)).toBe('A4');
    expect(semitoneToNoteName(-12)).toBe('C3');
    expect(formatParamValue(2400, 'Hz')).toBe('2.40 kHz');
    expect(formatParamValue(0.125, 's')).toBe('125 ms');
    expect(formatParamValue(1.5, 's')).toBe('1.50 s');
    expect(formatParamValue(0.5, 'bipolar%')).toBe('+50%');
  });
});
