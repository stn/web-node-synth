import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class DelayModule extends BaseAudioModule {
  private readonly inNode: GainNode;
  private readonly dryGain: GainNode;
  private readonly wetGain: GainNode;
  private readonly delayNode: DelayNode;
  private readonly toneFilter: BiquadFilterNode;
  private readonly feedbackGain: GainNode;
  private readonly timeCvIn: GainNode;
  private readonly outNode: GainNode;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'delay');

    this.inNode = ctx.createGain();
    this.inNode.gain.value = 1;

    this.dryGain = ctx.createGain();
    this.wetGain = ctx.createGain();

    this.delayNode = ctx.createDelay(2.0);
    this.delayNode.delayTime.value = 0.32;

    this.toneFilter = ctx.createBiquadFilter();
    this.toneFilter.type = 'lowpass';
    this.toneFilter.frequency.value = 3600;
    this.toneFilter.Q.value = 0.7;

    this.feedbackGain = ctx.createGain();
    this.feedbackGain.gain.value = 0.42;

    // Time CV modulation (±250ms) for tape warble / chorus / flanger effects
    this.timeCvIn = ctx.createGain();
    this.timeCvIn.gain.value = 0.2;
    this.timeCvIn.connect(this.delayNode.delayTime);

    this.outNode = ctx.createGain();
    this.outNode.gain.value = 1;

    // Dry path
    this.inNode.connect(this.dryGain);
    this.dryGain.connect(this.outNode);

    // Wet + warm filtered feedback path
    this.inNode.connect(this.delayNode);
    this.delayNode.connect(this.toneFilter);
    this.toneFilter.connect(this.wetGain);
    this.wetGain.connect(this.outNode);
    this.toneFilter.connect(this.feedbackGain);
    this.feedbackGain.connect(this.delayNode);

    this.inputs.set('in', { node: this.inNode });
    this.inputs.set('timeCv', { node: this.timeCvIn });
    this.outputs.set('out', { node: this.outNode });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;

    switch (name) {
      case 'time':
        // Slightly slower smoothing (35ms) produces pleasant analog tape pitch glide
        this.smoothParam(this.delayNode.delayTime, clamp(value, 0.02, 1.2), 0.035);
        break;
      case 'feedback':
        // Safety clamp below 1.0 to prevent runaway oscillation
        this.smoothParam(this.feedbackGain.gain, clamp(value, 0, 0.92));
        break;
      case 'tone':
        this.smoothParam(this.toneFilter.frequency, clamp(value, 400, 12000));
        break;
      case 'mix': {
        const mix = clamp(value, 0, 1);
        const dry = Math.cos(mix * Math.PI * 0.5);
        const wet = Math.sin(mix * Math.PI * 0.5);
        this.smoothParam(this.dryGain.gain, dry);
        this.smoothParam(this.wetGain.gain, wet);
        break;
      }
    }
  }

  public dispose(): void {
    this.inNode.disconnect();
    this.dryGain.disconnect();
    this.wetGain.disconnect();
    this.delayNode.disconnect();
    this.toneFilter.disconnect();
    this.feedbackGain.disconnect();
    this.timeCvIn.disconnect();
    this.outNode.disconnect();
  }
}
