import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class MixerModule extends BaseAudioModule {
  private readonly channels: GainNode[];
  private readonly masterGain: GainNode;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'mixer');

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.85;

    this.channels = [0, 1, 2, 3].map((idx) => {
      const g = ctx.createGain();
      g.gain.value = idx < 2 ? 0.75 : 0.5;
      g.connect(this.masterGain);
      this.inputs.set(`in${idx + 1}`, { node: g });
      return g;
    });

    this.outputs.set('out', { node: this.masterGain });
    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;
    const clamped = clamp(value, 0, 1);

    switch (name) {
      case 'ch1':
        this.smoothParam(this.channels[0].gain, clamped);
        break;
      case 'ch2':
        this.smoothParam(this.channels[1].gain, clamped);
        break;
      case 'ch3':
        this.smoothParam(this.channels[2].gain, clamped);
        break;
      case 'ch4':
        this.smoothParam(this.channels[3].gain, clamped);
        break;
      case 'master':
        this.smoothParam(this.masterGain.gain, clamped);
        break;
    }
  }

  public dispose(): void {
    for (const ch of this.channels) {
      ch.disconnect();
    }
    this.masterGain.disconnect();
  }
}
