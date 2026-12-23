import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class PercModule extends BaseAudioModule {
  private readonly trigIn: GainNode;
  private readonly worklet: AudioWorkletNode;
  private lastEnv = 0;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'perc');

    this.trigIn = ctx.createGain();
    this.worklet = new AudioWorkletNode(ctx, 'xr-perc-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });

    this.trigIn.connect(this.worklet);
    this.worklet.port.onmessage = (event: MessageEvent) => {
      if (typeof event.data?.env === 'number') {
        this.lastEnv = event.data.env;
      }
    };

    this.inputs.set('trig', { node: this.trigIn });
    this.outputs.set('out', { node: this.worklet });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;
    const param = this.worklet.parameters.get(name);
    if (!param) return;

    switch (name) {
      case 'voice':
        param.setValueAtTime(clamp(Math.round(value), 0, 3), this.ctx.currentTime);
        break;
      case 'tone':
        this.smoothParam(param, clamp(value, 400, 9000));
        break;
      case 'decay':
        this.smoothParam(param, clamp(value, 0.02, 0.75));
        break;
      case 'snappy':
        this.smoothParam(param, clamp(value, 0, 1));
        break;
    }
  }

  public triggerManual(): void {
    this.worklet.port.postMessage({ type: 'trigger' });
  }

  public override getActivityLevel(): number {
    return this.lastEnv;
  }

  public dispose(): void {
    this.worklet.port.onmessage = null;
    this.trigIn.disconnect();
    this.worklet.disconnect();
  }
}
