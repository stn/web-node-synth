export type AdsrStage = 'idle' | 'attack' | 'decay' | 'sustain' | 'release';

/**
 * Sample-accurate analog-style exponential ADSR envelope generator.
 * Pure TypeScript DSP core shared by AudioWorkletProcessor and Vitest unit tests.
 */
export class AdsrCore {
  private readonly sampleRate: number;
  private stage: AdsrStage = 'idle';
  private level = 0;
  private prevGateHigh = false;

  constructor(sampleRate: number) {
    this.sampleRate = Math.max(1000, sampleRate);
  }

  public getStage(): AdsrStage {
    return this.stage;
  }

  public getLevel(): number {
    return this.level;
  }

  public reset(): void {
    this.stage = 'idle';
    this.level = 0;
    this.prevGateHigh = false;
  }

  /**
   * Process a single audio sample.
   * @param gate Gate voltage (> 0.5 is high)
   * @param attack Attack time in seconds (min 0.001)
   * @param decay Decay time in seconds (min 0.001)
   * @param sustain Sustain level [0, 1]
   * @param release Release time in seconds (min 0.001)
   */
  public processSample(
    gate: number,
    attack: number,
    decay: number,
    sustain: number,
    release: number,
  ): number {
    const gateHigh = gate > 0.5;
    const clampedSustain = Math.min(1, Math.max(0, sustain));

    if (gateHigh && !this.prevGateHigh) {
      // Rising edge: start attack smoothly from current level (zero click on retrigger)
      this.stage = 'attack';
    } else if (!gateHigh && this.prevGateHigh) {
      // Falling edge: enter release if envelope is active
      if (this.stage !== 'idle') {
        this.stage = 'release';
      }
    }
    this.prevGateHigh = gateHigh;

    switch (this.stage) {
      case 'idle': {
        this.level = 0;
        break;
      }
      case 'attack': {
        const attackSamples = Math.max(1, Math.max(0.001, attack) * this.sampleRate);
        // Overshoot target 1.2 so exponential curve hits 1.0 cleanly in ~attack seconds
        const overshoot = 1.2;
        const coeff = 1 - Math.exp(-Math.log((overshoot - 0) / (overshoot - 1)) / attackSamples);
        this.level += (overshoot - this.level) * coeff;
        if (this.level >= 1.0) {
          this.level = 1.0;
          this.stage = 'decay';
        }
        break;
      }
      case 'decay': {
        const decaySamples = Math.max(1, Math.max(0.001, decay) * this.sampleRate);
        const coeff = Math.exp(-5 / decaySamples);
        this.level = clampedSustain + (this.level - clampedSustain) * coeff;
        if (Math.abs(this.level - clampedSustain) < 1e-4) {
          this.level = clampedSustain;
          this.stage = 'sustain';
        }
        break;
      }
      case 'sustain': {
        // Smoothly follow sustain knob changes without zipper clicks
        this.level += (clampedSustain - this.level) * 0.005;
        break;
      }
      case 'release': {
        const releaseSamples = Math.max(1, Math.max(0.001, release) * this.sampleRate);
        const coeff = Math.exp(-5 / releaseSamples);
        this.level *= coeff;
        if (this.level < 1e-4) {
          this.level = 0;
          this.stage = 'idle';
        }
        break;
      }
    }

    return this.level;
  }
}
