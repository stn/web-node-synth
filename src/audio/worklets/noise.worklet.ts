import { NoiseCore } from '../dsp/NoiseCore';

class NoiseWorkletProcessor extends AudioWorkletProcessor {
  private readonly core: NoiseCore;

  static get parameterDescriptors(): AudioParamDescriptor[] {
    return [
      { name: 'noiseType', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'level', defaultValue: 0.5, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this.core = new NoiseCore(Math.floor(Math.random() * 0xffffffff) || 0x12345678);
  }

  process(
    _inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>,
  ): boolean {
    const out = outputs[0]?.[0];
    if (!out) return true;

    const noiseType = parameters.noiseType[0];
    const level = parameters.level[0];

    for (let i = 0; i < out.length; i++) {
      out[i] = this.core.processSample(noiseType, level);
    }

    return true;
  }
}

registerProcessor('xr-noise-processor', NoiseWorkletProcessor);
