import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class AdsrModule extends BaseAudioModule {
  private readonly gateIn: GainNode;
  private readonly worklet: AudioWorkletNode;
  private lastLevel = 0;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'adsr');

    this.gateIn = ctx.createGain();
    this.gateIn.gain.value = 1;

    this.worklet = new AudioWorkletNode(ctx, 'xr-adsr-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
    });

    this.gateIn.connect(this.worklet);

    this.worklet.port.onmessage = (event: MessageEvent) => {
      if (typeof event.data?.level === 'number') {
        this.lastLevel = event.data.level;
      }
    };

    this.inputs.set('gate', { node: this.gateIn });
    this.outputs.set('env', { node: this.worklet });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;
    const param = this.worklet.parameters.get(name);
    if (!param) return;

    switch (name) {
      case 'attack':
      case 'decay':
      case 'release':
        param.setValueAtTime(clamp(value, 0.001, 5), this.ctx.currentTime);
        break;
      case 'sustain':
        param.setValueAtTime(clamp(value, 0, 1), this.ctx.currentTime);
        break;
    }
  }

  public setManualGate(active: boolean): void {
    const param = this.worklet.parameters.get('manualGate');
    if (param) {
      param.setValueAtTime(active ? 1 : 0, this.ctx.currentTime);
    }
  }

  public override getActivityLevel(): number {
    return this.lastLevel;
  }

  public dispose(): void {
    this.worklet.port.onmessage = null;
    this.gateIn.disconnect();
    this.worklet.disconnect();
  }
}
