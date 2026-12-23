import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

const FILTER_MODES: BiquadFilterType[] = ['lowpass', 'highpass', 'bandpass', 'notch'];

export class VcfModule extends BaseAudioModule {
  private readonly inGain: GainNode;
  private readonly filter: BiquadFilterNode;
  private readonly cvIn: GainNode;
  private readonly outGain: GainNode;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'vcf');

    this.inGain = ctx.createGain();
    this.inGain.gain.value = 1;

    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 1800;
    this.filter.Q.value = 2.5;

    // Bipolar Cutoff CV attenuverter driving exponential detune (±4 octaves = ±4800 cents)
    this.cvIn = ctx.createGain();
    this.cvIn.gain.value = 0.55 * 4800;
    this.cvIn.connect(this.filter.detune);

    this.outGain = ctx.createGain();
    this.outGain.gain.value = 1;

    this.inGain.connect(this.filter);
    this.filter.connect(this.outGain);

    this.inputs.set('in', { node: this.inGain });
    this.inputs.set('cutoffCv', { node: this.cvIn });
    this.outputs.set('out', { node: this.outGain });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;

    switch (name) {
      case 'mode': {
        const idx = clamp(Math.round(value), 0, FILTER_MODES.length - 1);
        this.filter.type = FILTER_MODES[idx];
        break;
      }
      case 'cutoff': {
        this.smoothParam(this.filter.frequency, clamp(value, 30, 16000));
        break;
      }
      case 'resonance': {
        this.smoothParam(this.filter.Q, clamp(value, 0.5, 18));
        break;
      }
      case 'cvDepth': {
        const depth = clamp(value, -1, 1);
        this.smoothParam(this.cvIn.gain, depth * 4800);
        break;
      }
    }
  }

  public dispose(): void {
    this.inGain.disconnect();
    this.filter.disconnect();
    this.cvIn.disconnect();
    this.outGain.disconnect();
  }
}
