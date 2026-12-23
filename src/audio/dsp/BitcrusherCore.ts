/**
 * Lo-Fi Bitcrusher (bit-depth quantization + sample-rate decimation) DSP core.
 */
export class BitcrusherCore {
  private phase = 0;
  private heldSample = 0;

  public reset(): void {
    this.phase = 0;
    this.heldSample = 0;
  }

  /**
   * @param input Audio sample
   * @param rateCv CV modulation for downsample factor
   * @param bits Bit depth [2..16]
   * @param downsample Sample-hold decimation factor [1..32]
   * @param mix Dry/wet mix [0..1]
   */
  public processSample(
    input: number,
    rateCv: number,
    bits: number,
    downsample: number,
    mix: number,
  ): number {
    const clampedMix = Math.min(1, Math.max(0, mix));
    const clampedBits = Math.min(16, Math.max(2, bits));
    const effectiveDown = Math.min(48, Math.max(1, downsample * Math.pow(2, rateCv * 2)));

    this.phase += 1;
    if (this.phase >= effectiveDown) {
      this.phase -= effectiveDown;
      const levels = Math.pow(2, clampedBits - 1);
      this.heldSample = Math.round(input * levels) / levels;
    }

    return input * (1 - clampedMix) + this.heldSample * clampedMix;
  }
}
