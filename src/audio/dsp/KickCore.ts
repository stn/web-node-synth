/**
 * Analog-inspired TR-808/909 Kick Drum synthesizer core.
 * Triggered on rising edge of gate/trig input with rapid exponential pitch envelope,
 * punch click transient, and warm saturation drive.
 */
export class KickCore {
  private readonly sampleRate: number;
  private phase = 0;
  private ampEnv = 0;
  private pitchEnv = 0;
  private clickEnv = 0;
  private prevTrigHigh = false;

  constructor(sampleRate: number) {
    this.sampleRate = Math.max(1000, sampleRate);
  }

  public trigger(): void {
    this.phase = 0;
    this.ampEnv = 1.0;
    this.pitchEnv = 1.0;
    this.clickEnv = 1.0;
  }

  public getEnvelope(): number {
    return this.ampEnv;
  }

  public processSample(
    trigIn: number,
    pitchCv: number,
    basePitchHz: number,
    decaySec: number,
    punch: number,
    drive: number,
  ): number {
    const trigHigh = trigIn > 0.5;
    if (trigHigh && !this.prevTrigHigh) {
      this.trigger();
    }
    this.prevTrigHigh = trigHigh;

    if (this.ampEnv < 1e-5) {
      this.ampEnv = 0;
      return 0;
    }

    const clampedBase = Math.min(140, Math.max(25, basePitchHz)) * Math.pow(2, pitchCv);
    const clampedPunch = Math.min(1, Math.max(0, punch));
    const clampedDecay = Math.min(2.0, Math.max(0.04, decaySec));
    const clampedDrive = Math.min(1, Math.max(0, drive));

    // Rapid pitch drop (e.g. 5x base pitch down to base pitch over ~25ms)
    const sweepHz = clampedBase * (1 + clampedPunch * 5.2 * this.pitchEnv);
    this.phase += (2 * Math.PI * sweepHz) / this.sampleRate;
    if (this.phase > 2 * Math.PI) {
      this.phase -= 2 * Math.PI;
    }

    // Body sine + sharp beater click
    const body = Math.sin(this.phase);
    const click = Math.sin(this.phase * 4.2) * this.clickEnv * clampedPunch * 0.45;
    let sample = (body + click) * this.ampEnv;

    // Warm analog drive
    const gain = 1 + clampedDrive * 3.5;
    sample = Math.tanh(sample * gain) * 0.85;

    // Decay envelopes
    this.ampEnv *= Math.exp(-5.2 / (clampedDecay * this.sampleRate));
    this.pitchEnv *= Math.exp(-1 / (0.022 * this.sampleRate));
    this.clickEnv *= Math.exp(-1 / (0.004 * this.sampleRate));

    return sample;
  }
}
