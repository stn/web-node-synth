import { BitcrusherCore } from '../dsp/BitcrusherCore';

class BitcrusherWorkletProcessor extends AudioWorkletProcessor {
  private readonly core = new BitcrusherCore();

  static get parameterDescriptors(): AudioParamDescriptor[] {
    return [
      { name: 'bits', defaultValue: 8, minValue: 2, maxValue: 16, automationRate: 'k-rate' },
      { name: 'downsample', defaultValue: 4, minValue: 1, maxValue: 32, automationRate: 'k-rate' },
      { name: 'mix', defaultValue: 0.75, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }

  process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>,
  ): boolean {
    const out = outputs[0]?.[0];
    if (!out) return true;

    const audioIn = inputs[0]?.[0];
    const rateCv = inputs[1]?.[0];
    const bits = parameters.bits[0];
    const downsample = parameters.downsample[0];
    const mix = parameters.mix[0];

    for (let i = 0; i < out.length; i++) {
      const sample = audioIn ? audioIn[i] : 0;
      const cv = rateCv ? rateCv[i] : 0;
      out[i] = this.core.processSample(sample, cv, bits, downsample, mix);
    }

    return true;
  }
}

registerProcessor('xr-bitcrusher-processor', BitcrusherWorkletProcessor);
