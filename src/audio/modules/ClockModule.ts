import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class ClockModule extends BaseAudioModule {
  private readonly worklet: AudioWorkletNode;
  private lastGate = 0;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'clock');

    this.worklet = new AudioWorkletNode(ctx, 'xr-clock-processor', {
      numberOfInputs: 0,
      numberOfOutputs: 2,
      outputChannelCount: [1, 1],
    });

    this.worklet.port.onmessage = (event: MessageEvent) => {
      if (typeof event.data?.gate === 'number') {
        this.lastGate = event.data.gate;
      }
    };

    this.outputs.set('gate', { node: this.worklet, outputIndex: 0 });
    this.outputs.set('trig', { node: this.worklet, outputIndex: 1 });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;
    const param = this.worklet.parameters.get(name);
    if (!param) return;

    switch (name) {
      case 'bpm':
        this.smoothParam(param, clamp(value, 40, 240), 0.01);
        break;
      case 'gateLength':
        this.smoothParam(param, clamp(value, 0.05, 0.9), 0.01);
        break;
      case 'running':
        param.setValueAtTime(value >= 0.5 ? 1 : 0, this.ctx.currentTime);
        break;
    }
  }

  public triggerManual(): void {
    this.worklet.port.postMessage({ type: 'trigger' });
  }

  public override getActivityLevel(): number {
    return this.lastGate;
  }

  public dispose(): void {
    this.worklet.port.onmessage = null;
    this.worklet.disconnect();
  }
}
