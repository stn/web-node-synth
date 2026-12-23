import { SampleHoldCore } from '../dsp/SampleHoldCore';

class SampleHoldWorkletProcessor extends AudioWorkletProcessor {
  private readonly core: SampleHoldCore;
  private framesSincePost = 0;

  static get parameterDescriptors(): AudioParamDescriptor[] {
    return [
      { name: 'source', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'range', defaultValue: 1.0, minValue: 0.1, maxValue: 2.0, automationRate: 'k-rate' },
      { name: 'slew', defaultValue: 0, minValue: 0, maxValue: 0.35, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this.core = new SampleHoldCore(sampleRate, Math.floor(Math.random() * 0xffffffff) || 0x517cc1b7);
  }

  process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>,
  ): boolean {
    const out = outputs[0]?.[0];
    if (!out) return true;

    const sigIn = inputs[0]?.[0];
    const trigIn = inputs[1]?.[0];
    const source = parameters.source[0];
    const range = parameters.range[0];
    const slew = parameters.slew[0];

    for (let i = 0; i < out.length; i++) {
      const ext = sigIn ? sigIn[i] : 0;
      const trg = trigIn ? trigIn[i] : 0;
      out[i] = this.core.processSample(ext, trg, source, range, slew);
    }

    this.framesSincePost += out.length;
    if (this.framesSincePost >= 1536) {
      this.framesSincePost = 0;
      this.port.postMessage({ value: this.core.getHeldValue() });
    }

    return true;
  }
}

registerProcessor('xr-sample-hold-processor', SampleHoldWorkletProcessor);
