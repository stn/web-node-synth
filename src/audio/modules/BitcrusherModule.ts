import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class BitcrusherModule extends BaseAudioModule {
  private readonly audioIn: GainNode;
  private readonly rateCvIn: GainNode;
  private readonly worklet: AudioWorkletNode;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'bitcrusher');

    this.audioIn = ctx.createGain();
    this.rateCvIn = ctx.createGain();

    this.worklet = new AudioWorkletNode(ctx, 'xr-bitcrusher-processor', {
      numberOfInputs: 2,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });

    this.audioIn.connect(this.worklet, 0, 0);
    this.rateCvIn.connect(this.worklet, 0, 1);

    this.inputs.set('in', { node: this.audioIn });
    this.inputs.set('rateCv', { node: this.rateCvIn });
    this.outputs.set('out', { node: this.worklet });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;
    const param = this.worklet.parameters.get(name);
    if (!param) return;

    switch (name) {
      case 'bits':
        this.smoothParam(param, clamp(value, 2, 16));
        break;
      case 'downsample':
        this.smoothParam(param, clamp(value, 1, 32));
        break;
      case 'mix':
        this.smoothParam(param, clamp(value, 0, 1));
        break;
    }
  }

  public dispose(): void {
    this.audioIn.disconnect();
    this.rateCvIn.disconnect();
    this.worklet.disconnect();
  }
}
