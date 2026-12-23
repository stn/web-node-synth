import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class ReverbModule extends BaseAudioModule {
  private readonly inNode: GainNode;
  private readonly worklet: AudioWorkletNode;
  private readonly outNode: GainNode;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'reverb');

    this.inNode = ctx.createGain();
    this.inNode.gain.value = 1;

    this.worklet = new AudioWorkletNode(ctx, 'xr-freeverb-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    });

    this.outNode = ctx.createGain();
    this.outNode.gain.value = 1;

    this.inNode.connect(this.worklet);
    this.worklet.connect(this.outNode);

    this.inputs.set('in', { node: this.inNode });
    this.outputs.set('out', { node: this.outNode });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;
    const param = this.worklet.parameters.get(name);
    if (!param) return;

    this.smoothParam(param, clamp(value, 0, 1));
  }

  public dispose(): void {
    this.inNode.disconnect();
    this.worklet.disconnect();
    this.outNode.disconnect();
  }
}
