import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

/**
 * Bipolar CV Attenuverter (-200% to +200%) + DC Offset (-100% to +100%).
 * Essential modular utility for inverting envelopes, scaling LFOs, or biasing pitch/cutoff CV.
 */
export class AttenuverterModule extends BaseAudioModule {
  private readonly scaleGain: GainNode;
  private readonly offsetSource: ConstantSourceNode;
  private readonly outSum: GainNode;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'attenuverter');

    this.scaleGain = ctx.createGain();
    this.scaleGain.gain.value = 1;

    this.offsetSource = ctx.createConstantSource();
    this.offsetSource.offset.value = 0;

    this.outSum = ctx.createGain();
    this.outSum.gain.value = 1;

    this.scaleGain.connect(this.outSum);
    this.offsetSource.connect(this.outSum);

    this.inputs.set('in', { node: this.scaleGain });
    this.outputs.set('out', { node: this.outSum });

    this.applyInitialParams(initialParams);
    this.offsetSource.start();
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;

    switch (name) {
      case 'scale':
        this.smoothParam(this.scaleGain.gain, clamp(value, -2, 2));
        break;
      case 'offset':
        this.smoothParam(this.offsetSource.offset, clamp(value, -1, 1));
        break;
    }
  }

  public dispose(): void {
    try {
      this.offsetSource.stop();
    } catch {
      // Ignore
    }
    this.scaleGain.disconnect();
    this.offsetSource.disconnect();
    this.outSum.disconnect();
  }
}
