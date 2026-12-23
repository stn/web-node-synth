import { clamp } from '../math';
import { BaseAudioModule } from './BaseAudioModule';

export class SequencerModule extends BaseAudioModule {
  private readonly clockIn: GainNode;
  private readonly resetIn: GainNode;
  private readonly worklet: AudioWorkletNode;
  private currentStep = 0;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'sequencer');

    this.clockIn = ctx.createGain();
    this.resetIn = ctx.createGain();

    this.worklet = new AudioWorkletNode(ctx, 'xr-sequencer-processor', {
      numberOfInputs: 2,
      numberOfOutputs: 2,
      outputChannelCount: [1, 1],
    });

    this.clockIn.connect(this.worklet, 0, 0);
    this.resetIn.connect(this.worklet, 0, 1);

    this.worklet.port.onmessage = (event: MessageEvent) => {
      if (typeof event.data?.stepIndex === 'number') {
        this.currentStep = event.data.stepIndex;
      }
    };

    this.inputs.set('clock', { node: this.clockIn });
    this.inputs.set('reset', { node: this.resetIn });
    this.outputs.set('pitch', { node: this.worklet, outputIndex: 0 });
    this.outputs.set('gate', { node: this.worklet, outputIndex: 1 });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;

    if (name === 'steps') {
      this.worklet.port.postMessage({ type: 'setSteps', count: clamp(Math.round(value), 1, 8) });
      return;
    }

    if (name.startsWith('s')) {
      const idx = Number.parseInt(name.slice(1), 10);
      if (idx >= 0 && idx < 8) {
        this.worklet.port.postMessage({
          type: 'setStepPitch',
          index: idx,
          value: clamp(value, -24, 24),
        });
      }
      return;
    }

    if (name.startsWith('g')) {
      const idx = Number.parseInt(name.slice(1), 10);
      if (idx >= 0 && idx < 8) {
        this.worklet.port.postMessage({
          type: 'setStepGate',
          index: idx,
          enabled: value >= 0.5,
        });
      }
    }
  }

  public manualStep(): void {
    this.worklet.port.postMessage({ type: 'step' });
  }

  public resetSequence(): void {
    this.currentStep = 0;
    this.worklet.port.postMessage({ type: 'reset' });
  }

  public getCurrentStep(): number {
    return this.currentStep;
  }

  public override getActivityLevel(): number {
    return (this.params[`g${this.currentStep}`] ?? 1) >= 0.5 ? 1 : 0.25;
  }

  public dispose(): void {
    this.worklet.port.onmessage = null;
    this.clockIn.disconnect();
    this.resetIn.disconnect();
    this.worklet.disconnect();
  }
}
