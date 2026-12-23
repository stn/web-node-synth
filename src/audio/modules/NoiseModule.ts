import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class NoiseModule extends BaseAudioModule {
  private readonly worklet: AudioWorkletNode;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'noise');

    this.worklet = new AudioWorkletNode(ctx, 'xr-noise-processor', {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });

    this.outputs.set('out', { node: this.worklet });
    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;
    const param = this.worklet.parameters.get(name);
    if (!param) return;

    if (name === 'noiseType') {
      param.setValueAtTime(value >= 0.5 ? 1 : 0, this.ctx.currentTime);
    } else if (name === 'level') {
      this.smoothParam(param, clamp(value, 0, 1));
    }
  }

  public dispose(): void {
    this.worklet.disconnect();
  }
}
