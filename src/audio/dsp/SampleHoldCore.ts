/**
 * Sample & Hold core with optional internal random voltage source and slew limiter (glide).
 */
export class SampleHoldCore {
  private readonly sampleRate: number;
  private rngState: number;
  private heldValue = 0;
  private smoothedValue = 0;
  private prevTrigHigh = false;

  constructor(sampleRate: number, seed = 0x517cc1b7) {
    this.sampleRate = Math.max(1000, sampleRate);
    this.rngState = seed >>> 0 || 1;
  }

  private nextRandomBipolar(): number {
    let x = this.rngState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rngState = x >>> 0;
    return (this.rngState / 0xffffffff) * 2 - 1;
  }

  public getHeldValue(): number {
    return this.heldValue;
  }

  /**
   * @param extInput External signal input voltage
   * @param trigIn Trigger voltage (> 0.5 rising edge latches new sample)
   * @param useInternalRandom >= 0.5 samples internal uniform [-1, +1] random source instead of extInput
   * @param range Output amplitude scale [0.1..2.0]
   * @param slew Slew / glide time in seconds [0..0.35]
   */
  public processSample(
    extInput: number,
    trigIn: number,
    useInternalRandom: number,
    range: number,
    slew: number,
  ): number {
    const trigHigh = trigIn > 0.5;
    if (trigHigh && !this.prevTrigHigh) {
      const raw = useInternalRandom >= 0.5 ? this.nextRandomBipolar() : extInput;
      this.heldValue = raw * Math.min(2.5, Math.max(0.05, range));
    }
    this.prevTrigHigh = trigHigh;

    if (slew <= 0.0005) {
      this.smoothedValue = this.heldValue;
    } else {
      const coeff = 1 - Math.exp(-1 / (slew * 0.25 * this.sampleRate));
      this.smoothedValue += (this.heldValue - this.smoothedValue) * coeff;
    }

    return this.smoothedValue;
  }
}
