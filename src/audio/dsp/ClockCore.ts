export interface ClockSampleOutput {
  gate: number;
  trig: number;
}

/**
 * Sample-accurate BPM clock and trigger generator.
 * Emits both a variable-width gate pulse and a crisp 5ms trigger pulse on every beat.
 */
export class ClockCore {
  private readonly sampleRate: number;
  private beatSamples = 0;
  private lastSamplesPerBeat = 0;
  private wasRunning = false;
  private manualTrigRemaining = 0;
  private manualGateRemaining = 0;
  private readonly trigSamples: number;
  private readonly manualGateSamples: number;

  constructor(sampleRate: number) {
    this.sampleRate = Math.max(1000, sampleRate);
    // 5ms trigger pulse
    this.trigSamples = Math.max(1, Math.round(this.sampleRate * 0.005));
    // 80ms manual gate pulse when clicking the manual Trig button
    this.manualGateSamples = Math.max(1, Math.round(this.sampleRate * 0.08));
  }

  public triggerManual(): void {
    this.manualTrigRemaining = this.trigSamples;
    this.manualGateRemaining = this.manualGateSamples;
  }

  public reset(): void {
    this.beatSamples = 0;
    this.lastSamplesPerBeat = 0;
    this.wasRunning = false;
    this.manualTrigRemaining = 0;
    this.manualGateRemaining = 0;
  }

  public processSample(bpm: number, gateLength: number, running: boolean): ClockSampleOutput {
    const clampedBpm = Math.min(300, Math.max(20, bpm));
    const clampedGateLen = Math.min(0.95, Math.max(0.05, gateLength));
    const samplesPerBeat = (60 / clampedBpm) * this.sampleRate;
    const gateWidthSamples = samplesPerBeat * clampedGateLen;
    const trigWidthSamples = Math.min(samplesPerBeat * 0.25, this.trigSamples);

    let gate = 0;
    let trig = 0;

    if (running) {
      if (!this.wasRunning) {
        // Start immediately on beat 0 for instant musical response
        this.beatSamples = 0;
      } else if (this.lastSamplesPerBeat > 0 && this.lastSamplesPerBeat !== samplesPerBeat) {
        // Preserve relative phase smoothly when BPM knob turns
        this.beatSamples = (this.beatSamples / this.lastSamplesPerBeat) * samplesPerBeat;
      }
      this.lastSamplesPerBeat = samplesPerBeat;

      if (this.beatSamples < gateWidthSamples) {
        gate = 1;
      }
      if (this.beatSamples < trigWidthSamples) {
        trig = 1;
      }

      this.beatSamples += 1;
      if (this.beatSamples >= samplesPerBeat) {
        this.beatSamples -= samplesPerBeat;
      }
    }
    this.wasRunning = running;

    if (this.manualTrigRemaining > 0) {
      trig = 1;
      this.manualTrigRemaining--;
    }
    if (this.manualGateRemaining > 0) {
      gate = 1;
      this.manualGateRemaining--;
    }

    return { gate, trig };
  }
}
