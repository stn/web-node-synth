import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class KickModule extends BaseAudioModule {
  private readonly trigIn: GainNode;
  private readonly pitchCvIn: GainNode;
  private readonly worklet: AudioWorkletNode;
  private lastEnv = 0;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'kick');

    this.trigIn = ctx.createGain();
    this.pitchCvIn = ctx.createGain();

    this.worklet = new AudioWorkletNode(ctx, 'xr-kick-processor', {
      numberOfInputs: 2,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });

    this.trigIn.connect(this.worklet, 0, 0);
    this.pitchCvIn.connect(this.worklet, 0, 1);

    this.worklet.port.onmessage = (event: MessageEvent) => {
      if (typeof event.data?.env === 'number') {
        this.lastEnv = event.data.env;
      }
    };

    this.inputs.set('trig', { node: this.trigIn });
    this.inputs.set('pitchCv', { node: this.pitchCvIn });
    this.outputs.set('out', { node: this.worklet });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;
    const param = this.worklet.parameters.get(name);
    if (!param) return;

    switch (name) {
      case 'pitch':
        this.smoothParam(param, clamp(value, 32, 110));
        break;
      case 'decay':
        this.smoothParam(param, clamp(value, 0.08, 1.2));
        break;
      case 'punch':
      case 'drive':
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
    this.pitchCvIn.disconnect();
    this.worklet.disconnect();
  }
}
