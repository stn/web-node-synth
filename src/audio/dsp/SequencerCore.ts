export interface SequencerSampleOutput {
  pitchCv: number;
  gate: number;
}

/**
 * Sample-accurate 8-step CV/Gate sequencer core.
 * Advances on rising edge of clock input (or manual step command),
 * resets to step 0 on rising edge of reset input.
 */
export class SequencerCore {
  private readonly sampleRate: number;
  private stepIndex = 0;
  private hasStepped = false;
  private prevClockHigh = false;
  private prevResetHigh = false;
  private manualGateRemaining = 0;
  private readonly manualGateSamples: number;
  private readonly stepPitches = new Float32Array([0, 3, 5, 7, 10, 7, 5, 3]);
  private readonly stepGates = new Uint8Array([1, 1, 0, 1, 1, 0, 1, 1]);
  private stepCount = 8;

  constructor(sampleRate: number) {
    this.sampleRate = Math.max(1000, sampleRate);
    this.manualGateSamples = Math.max(1, Math.round(this.sampleRate * 0.1));
  }

  public getStepIndex(): number {
    return this.stepIndex;
  }

  public setStepCount(count: number): void {
    this.stepCount = Math.min(8, Math.max(1, Math.round(count)));
    if (this.stepIndex >= this.stepCount) {
      this.stepIndex = 0;
    }
  }

  public setStepPitch(index: number, semitonesFromC4: number): void {
    if (index >= 0 && index < 8) {
      this.stepPitches[index] = Math.min(24, Math.max(-24, semitonesFromC4));
    }
  }

  public setStepGate(index: number, enabled: boolean): void {
    if (index >= 0 && index < 8) {
      this.stepGates[index] = enabled ? 1 : 0;
    }
  }

  public manualStep(): void {
    if (!this.hasStepped) {
      this.stepIndex = 0;
      this.hasStepped = true;
    } else {
      this.stepIndex = (this.stepIndex + 1) % this.stepCount;
    }
    this.manualGateRemaining = this.manualGateSamples;
  }

  public reset(): void {
    this.stepIndex = 0;
    this.hasStepped = false;
    this.manualGateRemaining = 0;
  }

  public processSample(clockIn: number, resetIn: number): SequencerSampleOutput {
    const resetHigh = resetIn > 0.5;
    if (resetHigh && !this.prevResetHigh) {
      this.stepIndex = 0;
      this.hasStepped = false;
    }
    this.prevResetHigh = resetHigh;

    const clockHigh = clockIn > 0.5;
    if (clockHigh && !this.prevClockHigh) {
      if (!this.hasStepped) {
        this.stepIndex = 0;
        this.hasStepped = true;
      } else {
        this.stepIndex = (this.stepIndex + 1) % this.stepCount;
      }
    }
    this.prevClockHigh = clockHigh;

    const pitchCv = this.stepPitches[this.stepIndex] / 12;
    const stepActive = this.stepGates[this.stepIndex] > 0;

    let gate = 0;
    if (clockHigh && stepActive) {
      gate = 1;
    }
    if (this.manualGateRemaining > 0) {
      this.manualGateRemaining--;
      if (stepActive) {
        gate = 1;
      }
    }

    return { pitchCv, gate };
  }
}
