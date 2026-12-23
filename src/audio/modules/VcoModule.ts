import { C4_HZ, clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

const WAVEFORMS: OscillatorType[] = ['sine', 'triangle', 'sawtooth', 'square'];

export class VcoModule extends BaseAudioModule {
  private readonly osc: OscillatorNode;
  private readonly pitchIn: GainNode;
  private readonly fmIn: GainNode;
  private readonly outGain: GainNode;
  private coarse = 0;
  private fine = 0;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'vco');

    this.osc = ctx.createOscillator();
    this.osc.type = 'sawtooth';
    this.osc.frequency.value = C4_HZ;

    // 1V/Oct input: +1.0 CV = +1200 cents (+1 octave)
    this.pitchIn = ctx.createGain();
    this.pitchIn.gain.value = 1200;
    this.pitchIn.connect(this.osc.detune);

    // Exponential FM input scaled by fmDepth (up to ±2 octaves)
    this.fmIn = ctx.createGain();
    this.fmIn.gain.value = 0;
    this.fmIn.connect(this.osc.detune);

    // Comfortable oscillator headroom before mixer/filter
    this.outGain = ctx.createGain();
    this.outGain.gain.value = 0.42;
    this.osc.connect(this.outGain);

    this.inputs.set('pitch', { node: this.pitchIn });
    this.inputs.set('fm', { node: this.fmIn });
    this.outputs.set('out', { node: this.outGain });

    this.applyInitialParams(initialParams);
    this.osc.start();
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;

    switch (name) {
      case 'waveform': {
        const idx = clamp(Math.round(value), 0, WAVEFORMS.length - 1);
        this.osc.type = WAVEFORMS[idx];
        break;
      }
      case 'coarse': {
        this.coarse = clamp(value, -24, 24);
        this.updateBaseDetune();
        break;
      }
      case 'fine': {
        this.fine = clamp(value, -100, 100);
        this.updateBaseDetune();
        break;
      }
      case 'fmDepth': {
        const depth = clamp(value, 0, 1);
        this.smoothParam(this.fmIn.gain, depth * 2400);
        break;
      }
    }
  }

  private updateBaseDetune(): void {
    this.smoothParam(this.osc.detune, this.coarse * 100 + this.fine, 0.008);
  }

  public dispose(): void {
    try {
      this.osc.stop();
    } catch {
      // Ignore already stopped
    }
    this.osc.disconnect();
    this.pitchIn.disconnect();
    this.fmIn.disconnect();
    this.outGain.disconnect();
  }
}
