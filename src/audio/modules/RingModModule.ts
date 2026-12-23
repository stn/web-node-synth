import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

/**
 * 4-Quadrant Analog Ring Modulator (Carrier × Modulator) with Dry/Wet mix & Drive.
 */
export class RingModModule extends BaseAudioModule {
  private readonly carrierIn: GainNode;
  private readonly modIn: GainNode;
  private readonly multiplyNode: GainNode;
  private readonly dryGain: GainNode;
  private readonly wetGain: GainNode;
  private readonly outNode: GainNode;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'ringMod');

    this.carrierIn = ctx.createGain();
    this.modIn = ctx.createGain();
    this.modIn.gain.value = 1.4;

    // Base gain = 0 so effective gain = modIn signal -> true 4-quadrant multiplication
    this.multiplyNode = ctx.createGain();
    this.multiplyNode.gain.value = 0;

    this.dryGain = ctx.createGain();
    this.wetGain = ctx.createGain();
    this.outNode = ctx.createGain();

    this.carrierIn.connect(this.multiplyNode);
    this.modIn.connect(this.multiplyNode.gain);

    this.carrierIn.connect(this.dryGain);
    this.dryGain.connect(this.outNode);

    this.multiplyNode.connect(this.wetGain);
    this.wetGain.connect(this.outNode);

    this.inputs.set('carrier', { node: this.carrierIn });
    this.inputs.set('mod', { node: this.modIn });
    this.outputs.set('out', { node: this.outNode });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;

    switch (name) {
      case 'drive':
        this.smoothParam(this.modIn.gain, clamp(value, 0.5, 3.0));
        break;
      case 'mix': {
        const mix = clamp(value, 0, 1);
        this.smoothParam(this.dryGain.gain, 1 - mix);
        this.smoothParam(this.wetGain.gain, mix);
        break;
      }
    }
  }

  public dispose(): void {
    this.carrierIn.disconnect();
    this.modIn.disconnect();
    this.multiplyNode.disconnect();
    this.dryGain.disconnect();
    this.wetGain.disconnect();
    this.outNode.disconnect();
  }
}
