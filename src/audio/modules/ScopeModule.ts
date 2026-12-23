import { BaseAudioModule } from './BaseAudioModule';

export class ScopeModule extends BaseAudioModule {
  private readonly inNode: GainNode;
  private readonly analyser: AnalyserNode;
  private readonly outNode: GainNode;
  private readonly buffer: Float32Array<ArrayBuffer>;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'scope');

    this.inNode = ctx.createGain();
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.buffer = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));

    this.outNode = ctx.createGain();

    // Pass-through so scope can be inserted inline anywhere in the patch
    this.inNode.connect(this.analyser);
    this.inNode.connect(this.outNode);

    this.inputs.set('in', { node: this.inNode });
    this.outputs.set('thru', { node: this.outNode });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;
  }

  public getWaveformData(): Float32Array {
    this.analyser.getFloatTimeDomainData(this.buffer);
    return this.buffer;
  }

  public dispose(): void {
    this.inNode.disconnect();
    this.analyser.disconnect();
    this.outNode.disconnect();
  }
}
