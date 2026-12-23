import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

const WAVEFORMS: OscillatorType[] = ['sine', 'triangle', 'sawtooth', 'square'];

export class LfoModule extends BaseAudioModule {
  private readonly osc: OscillatorNode;
  private readonly rateCvIn: GainNode;
  private readonly scaleGain: GainNode;
  private readonly offsetSource: ConstantSourceNode;
  private readonly outSum: GainNode;
  private readonly analyser: AnalyserNode;
  private readonly sampleBuf: Float32Array<ArrayBuffer>;
  private depth = 0.55;
  private bipolar = 1;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'lfo');

    this.osc = ctx.createOscillator();
    this.osc.type = 'sine';
    this.osc.frequency.value = 1.2;

    this.rateCvIn = ctx.createGain();
    this.rateCvIn.gain.value = 1200;
    this.rateCvIn.connect(this.osc.detune);

    this.scaleGain = ctx.createGain();
    this.offsetSource = ctx.createConstantSource();
    this.offsetSource.offset.value = 0;

    this.outSum = ctx.createGain();
    this.outSum.gain.value = 1;

    this.osc.connect(this.scaleGain);
    this.scaleGain.connect(this.outSum);
    this.offsetSource.connect(this.outSum);

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 32;
    this.sampleBuf = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));
    this.outSum.connect(this.analyser);

    this.inputs.set('rateCv', { node: this.rateCvIn });
    this.outputs.set('out', { node: this.outSum });

    this.applyInitialParams(initialParams);
    this.osc.start();
    this.offsetSource.start();
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;

    switch (name) {
      case 'waveform': {
        const idx = clamp(Math.round(value), 0, WAVEFORMS.length - 1);
        this.osc.type = WAVEFORMS[idx];
        break;
      }
      case 'rate': {
        this.smoothParam(this.osc.frequency, clamp(value, 0.05, 20));
        break;
      }
      case 'depth': {
        this.depth = clamp(value, 0, 1);
        this.updateOutputScaling();
        break;
      }
      case 'bipolar': {
        this.bipolar = value >= 0.5 ? 1 : 0;
        this.updateOutputScaling();
        break;
      }
    }
  }

  private updateOutputScaling(): void {
    if (this.bipolar >= 0.5) {
      this.smoothParam(this.scaleGain.gain, this.depth);
      this.smoothParam(this.offsetSource.offset, 0);
    } else {
      this.smoothParam(this.scaleGain.gain, this.depth * 0.5);
      this.smoothParam(this.offsetSource.offset, this.depth * 0.5);
    }
  }

  public override getActivityLevel(): number {
    this.analyser.getFloatTimeDomainData(this.sampleBuf);
    const val = this.sampleBuf[0] ?? 0;
    return clamp(Math.abs(val), 0, 1);
  }

  public dispose(): void {
    try {
      this.osc.stop();
      this.offsetSource.stop();
    } catch {
      // Ignore already stopped
    }
    this.osc.disconnect();
    this.rateCvIn.disconnect();
    this.scaleGain.disconnect();
    this.offsetSource.disconnect();
    this.outSum.disconnect();
    this.analyser.disconnect();
  }
}
