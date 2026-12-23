/**
 * Analog saturation, West-Coast sine wavefolder, and diode fuzz DSP core.
 */
export class WavefolderCore {
  /**
   * @param input Audio sample
   * @param foldCv Modulation CV added to drive
   * @param mode 0 = Soft Saturation, 1 = Wavefolder, 2 = Hard Fuzz
   * @param drive Pre-gain [1..16]
   * @param symmetry Pre-shaper DC bias [-0.8..+0.8] (adds asymmetric even harmonics)
   * @param mix Dry/wet mix [0..1]
   */
  public processSample(
    input: number,
    foldCv: number,
    mode: number,
    drive: number,
    symmetry: number,
    mix: number,
  ): number {
    const clampedMix = Math.min(1, Math.max(0, mix));
    const effectiveDrive = Math.min(24, Math.max(0.5, drive + foldCv * 6));
    const bias = Math.min(0.8, Math.max(-0.8, symmetry));
    const driven = input * effectiveDrive + bias;

    let wet: number;
    const modeIdx = Math.round(mode);

    if (modeIdx === 1) {
      // West-Coast Buchla-style sine wavefolder with gentle outer tanh limiting
      const folded = Math.sin(driven * Math.PI * 0.5);
      // Subtract DC offset caused by bias
      const dcOffset = Math.sin(bias * Math.PI * 0.5);
      wet = Math.tanh((folded - dcOffset) * 1.15);
    } else if (modeIdx === 2) {
      // Aggressive asymmetric diode fuzz
      const clipped = Math.max(-1, Math.min(1, driven * 1.4));
      const dcOffset = Math.max(-1, Math.min(1, bias * 1.4));
      wet = Math.tanh((clipped - dcOffset) * 1.5) * 0.85;
    } else {
      // Warm analog tape/tube soft saturation with DC compensation bounded inside [-1, +1]
      wet = Math.tanh((Math.tanh(driven) - Math.tanh(bias)) * 0.95);
    }

    return input * (1 - clampedMix) + wet * clampedMix;
  }
}
