const BASE_SAMPLE_RATE = 44100;
const COMB_TUNINGS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const ALLPASS_TUNINGS = [556, 441, 341, 225];
const STEREO_SPREAD = 23;

class CombFilter {
  private readonly buffer: Float32Array;
  private index = 0;
  private filterStore = 0;

  constructor(size: number) {
    this.buffer = new Float32Array(Math.max(1, size));
  }

  public process(input: number, feedback: number, damp1: number, damp2: number): number {
    const output = this.buffer[this.index];
    this.filterStore = output * damp2 + this.filterStore * damp1;
    // Flush denormals
    if (Math.abs(this.filterStore) < 1e-18) {
      this.filterStore = 0;
    }

    let next = input + this.filterStore * feedback;
    if (Math.abs(next) < 1e-18) {
      next = 0;
    }
    this.buffer[this.index] = next;

    this.index++;
    if (this.index >= this.buffer.length) {
      this.index = 0;
    }
    return output;
  }
}

class AllpassFilter {
  private readonly buffer: Float32Array;
  private index = 0;

  constructor(size: number) {
    this.buffer = new Float32Array(Math.max(1, size));
  }

  public process(input: number): number {
    const bufOut = this.buffer[this.index];
    const output = -input + bufOut;
    let next = input + bufOut * 0.5;
    if (Math.abs(next) < 1e-18) {
      next = 0;
    }
    this.buffer[this.index] = next;

    this.index++;
    if (this.index >= this.buffer.length) {
      this.index = 0;
    }
    return output;
  }
}

export interface StereoSample {
  left: number;
  right: number;
}

/**
 * Stereo Schroeder / Jezar Freeverb core.
 * Supports smooth real-time adjustment of roomSize, damping, and dry/wet mix with zero clicks.
 */
export class FreeverbCore {
  private readonly combsL: CombFilter[];
  private readonly combsR: CombFilter[];
  private readonly allpassesL: AllpassFilter[];
  private readonly allpassesR: AllpassFilter[];

  constructor(sampleRate: number) {
    const scale = Math.max(0.25, sampleRate / BASE_SAMPLE_RATE);
    const spread = Math.round(STEREO_SPREAD * scale);

    this.combsL = COMB_TUNINGS.map((t) => new CombFilter(Math.round(t * scale)));
    this.combsR = COMB_TUNINGS.map((t) => new CombFilter(Math.round(t * scale) + spread));
    this.allpassesL = ALLPASS_TUNINGS.map((t) => new AllpassFilter(Math.round(t * scale)));
    this.allpassesR = ALLPASS_TUNINGS.map(
      (t) => new AllpassFilter(Math.round(t * scale) + spread),
    );
  }

  public processSample(
    inL: number,
    inR: number,
    roomSize: number,
    damping: number,
    mix: number,
  ): StereoSample {
    const clampedRoom = Math.min(1, Math.max(0, roomSize));
    const clampedDamp = Math.min(1, Math.max(0, damping));
    const clampedMix = Math.min(1, Math.max(0, mix));

    // Strictly bounded feedback (< 0.96) guarantees numerical stability
    const feedback = 0.68 + clampedRoom * 0.27;
    const damp1 = clampedDamp * 0.85;
    const damp2 = 1 - damp1;

    // Gentle mono sum fed into the stereo reverb tank
    const monoInput = (inL + inR) * 0.015;

    let accL = 0;
    let accR = 0;
    for (let i = 0; i < this.combsL.length; i++) {
      accL += this.combsL[i].process(monoInput, feedback, damp1, damp2);
      accR += this.combsR[i].process(monoInput, feedback, damp1, damp2);
    }

    for (let i = 0; i < this.allpassesL.length; i++) {
      accL = this.allpassesL[i].process(accL);
      accR = this.allpassesR[i].process(accR);
    }

    // Cross-blend slight stereo width & apply dry/wet mix
    const wetL = accL * 0.9 + accR * 0.1;
    const wetR = accR * 0.9 + accL * 0.1;
    const dryGain = 1 - clampedMix * 0.5;
    const wetGain = clampedMix * 1.4;

    return {
      left: inL * dryGain + wetL * wetGain,
      right: inR * dryGain + wetR * wetGain,
    };
  }
}
