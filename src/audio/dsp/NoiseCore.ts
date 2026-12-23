/**
 * Fast xorshift32-based White and Pink noise generator.
 * Pink noise uses Paul Kellet's 7-stage filter for warm -3 dB/octave modular texture.
 */
export class NoiseCore {
  private state: number;
  private b0 = 0;
  private b1 = 0;
  private b2 = 0;
  private b3 = 0;
  private b4 = 0;
  private b5 = 0;
  private b6 = 0;

  constructor(seed = 0x9e3779b9) {
    this.state = seed >>> 0 || 1;
  }

  private nextWhite(): number {
    let x = this.state;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.state = x >>> 0;
    // Map uint32 [0, 2^32-1] to [-1, +1]
    return (this.state / 0xffffffff) * 2 - 1;
  }

  /**
   * @param noiseType 0 = White, 1 = Pink
   * @param level Linear output gain [0, 1]
   */
  public processSample(noiseType: number, level: number): number {
    if (level <= 0) return 0;
    const white = this.nextWhite();
    if (noiseType >= 0.5) {
      this.b0 = 0.99886 * this.b0 + white * 0.0555179;
      this.b1 = 0.99332 * this.b1 + white * 0.0750759;
      this.b2 = 0.96900 * this.b2 + white * 0.1538520;
      this.b3 = 0.86650 * this.b3 + white * 0.3104856;
      this.b4 = 0.55000 * this.b4 + white * 0.5329522;
      this.b5 = -0.7616 * this.b5 - white * 0.0168980;
      const pink =
        (this.b0 + this.b1 + this.b2 + this.b3 + this.b4 + this.b5 + this.b6 + white * 0.5362) *
        0.11;
      this.b6 = white * 0.115926;
      return pink * level;
    }

    // Scale white noise gently to sit comfortably next to oscillators
    return white * 0.65 * level;
  }
}
