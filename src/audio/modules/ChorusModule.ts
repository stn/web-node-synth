import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

/**
 * Lush stereo BBD-style ensemble chorus using dual modulated delay lines.
 */
export class ChorusModule extends BaseAudioModule {
  private readonly inNode: GainNode;
  private readonly dryGain: GainNode;
  private readonly wetGain: GainNode;
  private readonly delayL: DelayNode;
  private readonly delayR: DelayNode;
  private readonly fbL: GainNode;
  private readonly fbR: GainNode;
  private readonly lfoL: OscillatorNode;
  private readonly lfoR: OscillatorNode;
  private readonly depthL: GainNode;
  private readonly depthR: GainNode;
  private readonly merger: ChannelMergerNode;
  private readonly outNode: GainNode;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'chorus');

    this.inNode = ctx.createGain();
    this.dryGain = ctx.createGain();
    this.wetGain = ctx.createGain();

    this.delayL = ctx.createDelay(0.1);
    this.delayR = ctx.createDelay(0.1);
    this.delayL.delayTime.value = 0.015;
    this.delayR.delayTime.value = 0.021;

    this.fbL = ctx.createGain();
    this.fbR = ctx.createGain();
    this.fbL.gain.value = 0.15;
    this.fbR.gain.value = 0.15;

    // Slight detune between L/R LFOs creates wide, organic stereo movement
    this.lfoL = ctx.createOscillator();
    this.lfoR = ctx.createOscillator();
    this.lfoL.type = 'sine';
    this.lfoR.type = 'sine';
    this.lfoL.frequency.value = 0.65;
    this.lfoR.frequency.value = 0.65 * 1.13;

    this.depthL = ctx.createGain();
    this.depthR = ctx.createGain();
    this.depthL.gain.value = 0.003;
    this.depthR.gain.value = -0.003;

    this.lfoL.connect(this.depthL);
    this.lfoR.connect(this.depthR);
    this.depthL.connect(this.delayL.delayTime);
    this.depthR.connect(this.delayR.delayTime);

    this.merger = ctx.createChannelMerger(2);
    this.outNode = ctx.createGain();

    // Dry path (centered stereo)
    this.inNode.connect(this.dryGain);
    this.dryGain.connect(this.outNode);

    // Wet stereo BBD paths
    this.inNode.connect(this.delayL);
    this.inNode.connect(this.delayR);
    this.delayL.connect(this.fbL);
    this.fbL.connect(this.delayL);
    this.delayR.connect(this.fbR);
    this.fbR.connect(this.delayR);

    this.delayL.connect(this.merger, 0, 0);
    this.delayR.connect(this.merger, 0, 1);
    this.merger.connect(this.wetGain);
    this.wetGain.connect(this.outNode);

    this.inputs.set('in', { node: this.inNode });
    this.outputs.set('out', { node: this.outNode });

    this.applyInitialParams(initialParams);
    this.lfoL.start();
    this.lfoR.start();
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;

    switch (name) {
      case 'rate': {
        const r = clamp(value, 0.1, 5.0);
        this.smoothParam(this.lfoL.frequency, r);
        this.smoothParam(this.lfoR.frequency, r * 1.13);
        break;
      }
      case 'depth': {
        const d = clamp(value, 0, 1) * 0.006;
        this.smoothParam(this.depthL.gain, d);
        this.smoothParam(this.depthR.gain, -d);
        break;
      }
      case 'feedback': {
        const fb = clamp(value, 0, 0.6);
        this.smoothParam(this.fbL.gain, fb);
        this.smoothParam(this.fbR.gain, fb);
        break;
      }
      case 'mix': {
        const mix = clamp(value, 0, 1);
        this.smoothParam(this.dryGain.gain, Math.cos(mix * Math.PI * 0.5));
        this.smoothParam(this.wetGain.gain, Math.sin(mix * Math.PI * 0.5));
        break;
      }
    }
  }

  public dispose(): void {
    try {
      this.lfoL.stop();
      this.lfoR.stop();
    } catch {
      // Ignore
    }
    this.inNode.disconnect();
    this.dryGain.disconnect();
    this.wetGain.disconnect();
    this.delayL.disconnect();
    this.delayR.disconnect();
    this.fbL.disconnect();
    this.fbR.disconnect();
    this.lfoL.disconnect();
    this.lfoR.disconnect();
    this.depthL.disconnect();
    this.depthR.disconnect();
    this.merger.disconnect();
    this.outNode.disconnect();
  }
}
