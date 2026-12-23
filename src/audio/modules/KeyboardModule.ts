import { clamp, midiToCv } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class KeyboardModule extends BaseAudioModule {
  private readonly pitchSource: ConstantSourceNode;
  private readonly gateSource: ConstantSourceNode;
  private octaveOffset = 0;
  private glide = 0.008;
  private hold = false;
  private activeMidi: number | null = 60;
  private gateHigh = false;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'keyboard');

    this.pitchSource = ctx.createConstantSource();
    this.pitchSource.offset.value = 0; // C4

    this.gateSource = ctx.createConstantSource();
    this.gateSource.offset.value = 0;

    this.outputs.set('pitch', { node: this.pitchSource });
    this.outputs.set('gate', { node: this.gateSource });

    this.applyInitialParams(initialParams);
    this.pitchSource.start();
    this.gateSource.start();
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;

    switch (name) {
      case 'octave': {
        this.octaveOffset = clamp(Math.round(value), -2, 2);
        if (this.activeMidi !== null) {
          const cv = midiToCv(this.activeMidi + this.octaveOffset * 12);
          this.smoothParam(this.pitchSource.offset, cv, Math.max(0.003, this.glide * 0.3));
        }
        break;
      }
      case 'glide': {
        this.glide = clamp(value, 0, 0.35);
        break;
      }
      case 'hold': {
        const nextHold = value >= 0.5;
        if (this.hold && !nextHold) {
          this.gateHigh = false;
          this.gateSource.offset.setValueAtTime(0, this.ctx.currentTime);
        }
        this.hold = nextHold;
        break;
      }
    }
  }

  public noteOn(baseMidiNote: number): void {
    this.activeMidi = baseMidiNote;
    const cv = midiToCv(baseMidiNote + this.octaveOffset * 12);
    const now = this.ctx.currentTime;

    const glideTc = Math.max(0.002, this.glide * 0.28);
    this.pitchSource.offset.cancelScheduledValues(now);
    this.pitchSource.offset.setTargetAtTime(cv, now, glideTc);

    // Brief 2ms retrigger dip when already held so ADSR cleanly retriggers on legato press
    if (this.gateHigh) {
      this.gateSource.offset.setValueAtTime(0, now);
      this.gateSource.offset.setValueAtTime(1, now + 0.003);
    } else {
      this.gateSource.offset.setValueAtTime(1, now);
    }
    this.gateHigh = true;
  }

  public noteOff(baseMidiNote?: number): void {
    if (this.hold) return;
    if (baseMidiNote !== undefined && this.activeMidi !== baseMidiNote) {
      return;
    }
    this.gateHigh = false;
    this.gateSource.offset.setValueAtTime(0, this.ctx.currentTime);
  }

  public override getActivityLevel(): number {
    return this.gateHigh ? 1 : 0;
  }

  public dispose(): void {
    try {
      this.pitchSource.stop();
      this.gateSource.stop();
    } catch {
      // Ignore
    }
    this.pitchSource.disconnect();
    this.gateSource.disconnect();
  }
}
