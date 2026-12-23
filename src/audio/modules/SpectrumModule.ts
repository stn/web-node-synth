import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class SpectrumModule extends BaseAudioModule {
  private readonly inNode: GainNode;
  private readonly analyser: AnalyserNode;
  private readonly outNode: GainNode;
  private readonly freqBuffer: Uint8Array<ArrayBuffer>;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'spectrum');

    this.inNode = ctx.createGain();
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.78;
    this.analyser.minDecibels = -88;
    this.analyser.maxDecibels = -6;
    this.freqBuffer = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

    this.outNode = ctx.createGain();

    this.inNode.connect(this.analyser);
    this.inNode.connect(this.outNode);

    this.inputs.set('in', { node: this.inNode });
    this.outputs.set('thru', { node: this.outNode });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;
    if (name === 'smoothing') {
      this.analyser.smoothingTimeConstant = clamp(value, 0.1, 0.95);
    }
  }

  public getFrequencyData(): Uint8Array {
    this.analyser.getByteFrequencyData(this.freqBuffer);
    return this.freqBuffer;
  }

  public dispose(): void {
    this.inNode.disconnect();
    this.analyser.disconnect();
    this.outNode.disconnect();
  }
}
