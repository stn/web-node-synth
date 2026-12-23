import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class WavefolderModule extends BaseAudioModule {
  private readonly audioIn: GainNode;
  private readonly foldCvIn: GainNode;
  private readonly worklet: AudioWorkletNode;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'wavefolder');

    this.audioIn = ctx.createGain();
    this.foldCvIn = ctx.createGain();

    this.worklet = new AudioWorkletNode(ctx, 'xr-wavefolder-processor', {
      numberOfInputs: 2,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });

    this.audioIn.connect(this.worklet, 0, 0);
    this.foldCvIn.connect(this.worklet, 0, 1);

    this.inputs.set('in', { node: this.audioIn });
    this.inputs.set('foldCv', { node: this.foldCvIn });
    this.outputs.set('out', { node: this.worklet });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;
    const param = this.worklet.parameters.get(name);
    if (!param) return;

    switch (name) {
      case 'mode':
        param.setValueAtTime(clamp(Math.round(value), 0, 2), this.ctx.currentTime);
        break;
      case 'drive':
        this.smoothParam(param, clamp(value, 1, 16));
        break;
      case 'symmetry':
        this.smoothParam(param, clamp(value, -0.8, 0.8));
        break;
      case 'mix':
        this.smoothParam(param, clamp(value, 0, 1));
        break;
    }
  }

  public dispose(): void {
    this.audioIn.disconnect();
    this.foldCvIn.disconnect();
    this.worklet.disconnect();
  }
}
