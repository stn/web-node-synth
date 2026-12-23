import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class SampleHoldModule extends BaseAudioModule {
  private readonly sigIn: GainNode;
  private readonly trigIn: GainNode;
  private readonly worklet: AudioWorkletNode;
  private lastValue = 0;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'sampleHold');

    this.sigIn = ctx.createGain();
    this.trigIn = ctx.createGain();

    this.worklet = new AudioWorkletNode(ctx, 'xr-sample-hold-processor', {
      numberOfInputs: 2,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });

    this.sigIn.connect(this.worklet, 0, 0);
    this.trigIn.connect(this.worklet, 0, 1);

    this.worklet.port.onmessage = (event: MessageEvent) => {
      if (typeof event.data?.value === 'number') {
        this.lastValue = event.data.value;
      }
    };

    this.inputs.set('in', { node: this.sigIn });
    this.inputs.set('trig', { node: this.trigIn });
    this.outputs.set('out', { node: this.worklet });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;
    const param = this.worklet.parameters.get(name);
    if (!param) return;

    switch (name) {
      case 'source':
        param.setValueAtTime(value >= 0.5 ? 1 : 0, this.ctx.currentTime);
        break;
      case 'range':
        this.smoothParam(param, clamp(value, 0.1, 2.0));
        break;
      case 'slew':
        this.smoothParam(param, clamp(value, 0, 0.35));
        break;
    }
  }

  public override getActivityLevel(): number {
    return clamp(Math.abs(this.lastValue), 0, 1);
  }

  public dispose(): void {
    this.worklet.port.onmessage = null;
    this.sigIn.disconnect();
    this.trigIn.disconnect();
    this.worklet.disconnect();
  }
}
