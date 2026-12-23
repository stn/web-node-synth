import type { ParamCurve, ParamOption } from './types';

/** Exact frequency of Middle C (C4, MIDI 60) referenced to A4 = 440 Hz */
export const C4_HZ = 440 * Math.pow(2, -9 / 12);

export const A4_HZ = 440;

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Convert 1V/Oct pitch CV to frequency in Hz.
 * 0.0 V = C4 (261.6256 Hz), +1.0 V = C5, -1.0 V = C3.
 */
export function cvToFreq(cv: number, baseHz: number = C4_HZ): number {
  return baseHz * Math.pow(2, cv);
}

/**
 * Convert frequency in Hz to 1V/Oct pitch CV.
 */
export function freqToCv(hz: number, baseHz: number = C4_HZ): number {
  return Math.log2(Math.max(hz, 1e-4) / baseHz);
}

/**
 * Convert MIDI note number (60 = C4) to 1V/Oct pitch CV (0.0 = C4).
 */
export function midiToCv(midiNote: number): number {
  return (midiNote - 60) / 12;
}

/**
 * Convert MIDI note number to frequency in Hz.
 */
export function midiToFreq(midiNote: number): number {
  return A4_HZ * Math.pow(2, (midiNote - 69) / 12);
}

/**
 * Convert decibels to linear gain. Values at or below -60 dB mute smoothly to 0.
 */
export function dbToGain(db: number): number {
  if (db <= -60) return 0;
  return Math.pow(10, db / 20);
}

/**
 * Convert linear gain to decibels.
 */
export function gainToDb(gain: number): number {
  if (gain <= 1e-5) return -100;
  return 20 * Math.log10(gain);
}

/**
 * Map a normalized [0, 1] rotary knob angle to an engineering parameter value.
 */
export function normalizedToParam(
  norm: number,
  min: number,
  max: number,
  curve: ParamCurve = 'linear',
): number {
  const t = clamp(norm, 0, 1);
  if (max === min) return min;

  if (curve === 'log' && min > 0 && max > 0) {
    return min * Math.pow(max / min, t);
  }
  if (curve === 'exp') {
    return min + (max - min) * t * t;
  }
  return min + (max - min) * t;
}

/**
 * Inverse of normalizedToParam: map an engineering parameter value back to [0, 1].
 */
export function paramToNormalized(
  value: number,
  min: number,
  max: number,
  curve: ParamCurve = 'linear',
): number {
  if (max === min) return 0;
  const clamped = clamp(value, Math.min(min, max), Math.max(min, max));

  if (curve === 'log' && min > 0 && max > 0) {
    return clamp(Math.log(clamped / min) / Math.log(max / min), 0, 1);
  }
  if (curve === 'exp') {
    return clamp(Math.sqrt((clamped - min) / (max - min)), 0, 1);
  }
  return clamp((clamped - min) / (max - min), 0, 1);
}

/**
 * Format a semitone offset from C4 (0 = C4) as musical note name.
 */
export function semitoneToNoteName(semitoneOffsetFromC4: number): string {
  const midi = Math.round(60 + semitoneOffsetFromC4);
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}

/**
 * Format parameter values cleanly for hardware-style monospace readouts.
 */
export function formatParamValue(
  value: number,
  unit?: string,
  options?: ParamOption[],
): string {
  if (options && options.length > 0) {
    const match = options.find((o) => Math.round(o.value) === Math.round(value));
    if (match) return match.label;
  }

  switch (unit) {
    case 'Hz': {
      if (value >= 1000) return `${(value / 1000).toFixed(2)} kHz`;
      if (value >= 100) return `${Math.round(value)} Hz`;
      if (value >= 10) return `${value.toFixed(1)} Hz`;
      return `${value.toFixed(2)} Hz`;
    }
    case 's': {
      if (value < 1) return `${Math.round(value * 1000)} ms`;
      return `${value.toFixed(2)} s`;
    }
    case 'ms': {
      if (value >= 1000) return `${(value / 1000).toFixed(2)} s`;
      return `${Math.round(value)} ms`;
    }
    case '%': {
      const pct = Math.round(value * 100);
      return `${pct}%`;
    }
    case 'bipolar%': {
      const pct = Math.round(value * 100);
      return `${pct > 0 ? '+' : ''}${pct}%`;
    }
    case 'semi': {
      const rounded = Math.round(value);
      return `${rounded > 0 ? '+' : ''}${rounded} st`;
    }
    case 'cent': {
      const rounded = Math.round(value);
      return `${rounded > 0 ? '+' : ''}${rounded} ct`;
    }
    case 'BPM': {
      return `${Math.round(value)} BPM`;
    }
    case 'Q': {
      return value.toFixed(1);
    }
    case 'oct': {
      const rounded = Math.round(value);
      return `OCT ${rounded >= 0 ? '+' : ''}${rounded}`;
    }
    case 'note': {
      return NOTE_NAMES[((Math.round(value) % 12) + 12) % 12];
    }
    case 'bit': {
      return `${value.toFixed(1)} bit`;
    }
    case 'x': {
      return `${value.toFixed(1)}x`;
    }
    case 'steps': {
      return `${Math.round(value)} ST`;
    }
    case 'ch': {
      const ch = Math.round(value);
      return ch <= 0 ? 'ALL' : `CH ${ch}`;
    }
    default: {
      if (Math.abs(value) >= 100) return `${Math.round(value)}`;
      if (Math.abs(value) >= 10) return value.toFixed(1);
      return value.toFixed(2);
    }
  }
}
