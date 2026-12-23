import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class QuantizerModule extends BaseAudioModule {
  private readonly cvIn: GainNode;
  private readonly worklet: AudioWorkletNode;
  private lastSemitone: number | null = null;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'quantizer');

    this.cvIn = ctx.createGain();
    this.worklet = new AudioWorkletNode(ctx, 'xr-quantizer-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 2,
      outputChannelCount: [1, 1],
    });

    this.cvIn.connect(this.worklet);
    this.worklet.port.onmessage = (event: MessageEvent) => {
      if (typeof event.data?.semitone === 'number') {
        this.lastSemitone = event.data.semitone;
      }
    };

    this.inputs.set('in', { node: this.cvIn });
    this.outputs.set('out', { node: this.worklet, outputIndex: 0 });
    this.outputs.set('trig', { node: this.worklet, outputIndex: 1 });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;
    const param = this.worklet.parameters.get(name);
    if (!param) return;

    switch (name) {
      case 'scale':
        param.setValueAtTime(clamp(Math.round(value), 0, 5), this.ctx.currentTime);
        break;
      case 'root':
        param.setValueAtTime(clamp(Math.round(value), 0, 11), this.ctx.currentTime);
        break;
      case 'octave':
        param.setValueAtTime(clamp(Math.round(value), -2, 2), this.ctx.currentTime);
        break;
    }
  }

  public getLastSemitone(): number | null {
    return this.lastSemitone;
  }

  public dispose(): void {
    this.worklet.port.onmessage = null;
    this.cvIn.disconnect();
    this.worklet.disconnect();
  }
}
