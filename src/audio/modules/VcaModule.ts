import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class VcaModule extends BaseAudioModule {
  private readonly inNode: GainNode;
  private readonly vcaGain: GainNode;
  private readonly biasSource: ConstantSourceNode;
  private readonly cvIn: GainNode;
  private readonly outNode: GainNode;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'vca');

    this.inNode = ctx.createGain();
    this.inNode.gain.value = 1;

    // Base gain is 0 so actual gain = biasSource + (cvIn * cvDepth)
    this.vcaGain = ctx.createGain();
    this.vcaGain.gain.value = 0;

    this.biasSource = ctx.createConstantSource();
    this.biasSource.offset.value = 0;
    this.biasSource.connect(this.vcaGain.gain);

    this.cvIn = ctx.createGain();
    this.cvIn.gain.value = 1;
    this.cvIn.connect(this.vcaGain.gain);

    this.outNode = ctx.createGain();
    this.outNode.gain.value = 1;

    this.inNode.connect(this.vcaGain);
    this.vcaGain.connect(this.outNode);

    this.inputs.set('in', { node: this.inNode });
    this.inputs.set('cv', { node: this.cvIn });
    this.outputs.set('out', { node: this.outNode });

    this.applyInitialParams(initialParams);
    this.biasSource.start();
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;

    switch (name) {
      case 'bias':
        this.smoothParam(this.biasSource.offset, clamp(value, 0, 1));
        break;
      case 'cvDepth':
        this.smoothParam(this.cvIn.gain, clamp(value, 0, 1));
        break;
    }
  }

  public dispose(): void {
    try {
      this.biasSource.stop();
    } catch {
      // Ignore
    }
    this.inNode.disconnect();
    this.vcaGain.disconnect();
    this.biasSource.disconnect();
    this.cvIn.disconnect();
    this.outNode.disconnect();
  }
}
