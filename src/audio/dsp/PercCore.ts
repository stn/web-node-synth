/**
 * Multi-mode analog drum/percussion synthesizer core:
 * 0 = Snare (tuned body + filtered snappy noise)
 * 1 = Closed Hi-Hat (metallic 6-oscillator XOR-style ratio cluster + highpass noise)
 * 2 = Open Hi-Hat (longer metallic shimmer)
 * 3 = Clap (multi-burst staggered noise envelope)
 */
export class PercCore {
  private readonly sampleRate: number;
  private rng = 0x243f6a88;
  private ampEnv = 0;
  private bodyEnv = 0;
  private bodyPhase = 0;
  private sampleAge = 0;
  private active = false;
  private prevTrigHigh = false;

  // Metallic square phases (classic TR-808 inharmonic ratios)
  private readonly metalPhases = new Float32Array(6);
  private static readonly METAL_RATIOS = [1.0, 1.342, 1.2312, 1.6532, 1.9523, 2.1523];

  // Simple 1-pole highpass / lowpass state for tone shaping
  private hpPrevIn = 0;
  private hpPrevOut = 0;
  private lpOut = 0;

  constructor(sampleRate: number) {
    this.sampleRate = Math.max(1000, sampleRate);
  }

  public trigger(): void {
    this.active = true;
    this.ampEnv = 1.0;
    this.bodyEnv = 1.0;
    this.bodyPhase = 0;
    this.sampleAge = 0;
  }

  public getEnvelope(): number {
    return this.ampEnv;
  }

  private nextWhite(): number {
    let x = this.rng;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rng = x >>> 0;
    return (this.rng / 0xffffffff) * 2 - 1;
  }

  public processSample(
    trigIn: number,
    voice: number,
    toneHz: number,
    decaySec: number,
    snappy: number,
  ): number {
    const trigHigh = trigIn > 0.5;
    if (trigHigh && !this.prevTrigHigh) {
      this.trigger();
    }
    this.prevTrigHigh = trigHigh;

    if (!this.active) return 0;

    const mode = Math.round(voice);
    const clampedTone = Math.min(11000, Math.max(300, toneHz));
    const clampedDecay = Math.min(1.5, Math.max(0.015, decaySec));
    const clampedSnappy = Math.min(1, Math.max(0, snappy));

    const noise = this.nextWhite();

    // High-pass filter on noise
    const hpRc = 1 / (2 * Math.PI * Math.min(clampedTone * 0.7, 6500));
    const dt = 1 / this.sampleRate;
    const hpAlpha = hpRc / (hpRc + dt);
    const hpNoise = hpAlpha * (this.hpPrevOut + noise - this.hpPrevIn);
    this.hpPrevIn = noise;
    this.hpPrevOut = hpNoise;

    // Low-pass tone control
    const lpAlpha = Math.min(0.99, (2 * Math.PI * clampedTone) / (2 * Math.PI * clampedTone + this.sampleRate));
    this.lpOut += (hpNoise - this.lpOut) * lpAlpha;

    let sample = 0;

    if (mode === 0) {
      // Snare: punchy 185 Hz pitched triangle/sine body + snappy filtered noise
      const bodyFreq = 165 + 110 * this.bodyEnv;
      this.bodyPhase += (2 * Math.PI * bodyFreq) / this.sampleRate;
      const body = Math.sin(this.bodyPhase) * this.bodyEnv * (1 - clampedSnappy * 0.45);
      const wire = this.lpOut * this.ampEnv * (0.4 + clampedSnappy * 0.9);
      sample = Math.tanh((body + wire) * 1.35) * 0.78;
      this.bodyEnv *= Math.exp(-5.5 / (0.08 * this.sampleRate));
      this.ampEnv *= Math.exp(-5.2 / (clampedDecay * this.sampleRate));
    } else if (mode === 1 || mode === 2) {
      // Closed / Open Hi-Hat: 6 inharmonic metallic squares + crisp high-passed noise
      const baseMetal = 310 + clampedTone * 0.12;
      let metal = 0;
      for (let i = 0; i < 6; i++) {
        this.metalPhases[i] += (baseMetal * PercCore.METAL_RATIOS[i]) / this.sampleRate;
        if (this.metalPhases[i] >= 1) this.metalPhases[i] -= 1;
        metal += this.metalPhases[i] < 0.5 ? 0.16 : -0.16;
      }
      const hatDecay = mode === 1 ? Math.min(clampedDecay, 0.14) : Math.max(clampedDecay, 0.22);
      const mixed = hpNoise * (0.45 + clampedSnappy * 0.55) + metal * (0.8 - clampedSnappy * 0.3);
      sample = Math.tanh(mixed * this.ampEnv * 1.3) * 0.65;
      this.ampEnv *= Math.exp(-5.8 / (hatDecay * this.sampleRate));
    } else {
      // Handclap: 3 staggered 11ms burst strikes + diffused tail
      const ms = (this.sampleAge / this.sampleRate) * 1000;
      let burstEnv = 0;
      if (ms < 36) {
        const localMs = ms % 12;
        burstEnv = Math.exp(-localMs / 3.8);
      }
      const tailEnv = ms >= 24 ? this.ampEnv * 0.85 : 0;
      const env = Math.max(burstEnv, tailEnv);
      sample = Math.tanh(this.lpOut * env * (1.2 + clampedSnappy * 0.8)) * 0.78;
      if (ms >= 24) {
        this.ampEnv *= Math.exp(-5.2 / (clampedDecay * this.sampleRate));
      }
    }

    this.sampleAge++;
    if (this.ampEnv < 1e-4 && this.sampleAge > this.sampleRate * 0.04) {
      this.active = false;
      this.ampEnv = 0;
    }

    return sample;
  }
}
