import { FreeverbCore } from '../dsp/FreeverbCore';

class FreeverbWorkletProcessor extends AudioWorkletProcessor {
  private readonly core: FreeverbCore;

  static get parameterDescriptors(): AudioParamDescriptor[] {
    return [
      { name: 'roomSize', defaultValue: 0.65, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'damping', defaultValue: 0.4, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'mix', defaultValue: 0.35, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this.core = new FreeverbCore(sampleRate);
  }

  process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>,
  ): boolean {
    const outL = outputs[0]?.[0];
    const outR = outputs[0]?.[1];
    if (!outL) return true;

    const inL = inputs[0]?.[0];
    const inR = inputs[0]?.[1] ?? inL;

    const roomSize = parameters.roomSize[0];
    const damping = parameters.damping[0];
    const mix = parameters.mix[0];

    for (let i = 0; i < outL.length; i++) {
      const sampleL = inL ? inL[i] : 0;
      const sampleR = inR ? inR[i] : sampleL;
      const res = this.core.processSample(sampleL, sampleR, roomSize, damping, mix);
      outL[i] = res.left;
      if (outR) {
        outR[i] = res.right;
      }
    }

    return true;
  }
}

registerProcessor('xr-freeverb-processor', FreeverbWorkletProcessor);
