import { ClockCore } from '../dsp/ClockCore';

class ClockWorkletProcessor extends AudioWorkletProcessor {
  private readonly core: ClockCore;
  private framesSincePost = 0;
  private lastGate = 0;

  static get parameterDescriptors(): AudioParamDescriptor[] {
    return [
      { name: 'bpm', defaultValue: 120, minValue: 20, maxValue: 300, automationRate: 'k-rate' },
      { name: 'gateLength', defaultValue: 0.5, minValue: 0.05, maxValue: 0.95, automationRate: 'k-rate' },
      { name: 'running', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this.core = new ClockCore(sampleRate);
    this.port.onmessage = (event: MessageEvent) => {
      if (event.data?.type === 'trigger') {
        this.core.triggerManual();
      } else if (event.data?.type === 'reset') {
        this.core.reset();
      }
    };
  }

  process(
    _inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>,
  ): boolean {
    const gateOut = outputs[0]?.[0];
    const trigOut = outputs[1]?.[0];
    const len = gateOut?.length ?? trigOut?.length ?? 128;

    const bpm = parameters.bpm[0];
    const gateLength = parameters.gateLength[0];
    const running = parameters.running[0] >= 0.5;

    let gatePeak = 0;
    for (let i = 0; i < len; i++) {
      const sample = this.core.processSample(bpm, gateLength, running);
      if (gateOut) gateOut[i] = sample.gate;
      if (trigOut) trigOut[i] = sample.trig;
      if (sample.gate > gatePeak) gatePeak = sample.gate;
    }

    this.framesSincePost += len;
    if (gatePeak !== this.lastGate || this.framesSincePost >= 2048) {
      this.lastGate = gatePeak;
      this.framesSincePost = 0;
      this.port.postMessage({ gate: gatePeak });
    }

    return true;
  }
}

registerProcessor('xr-clock-processor', ClockWorkletProcessor);
