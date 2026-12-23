import { QuantizerCore } from '../dsp/QuantizerCore';

class QuantizerWorkletProcessor extends AudioWorkletProcessor {
  private readonly core: QuantizerCore;
  private lastPostedNote = Number.NaN;

  static get parameterDescriptors(): AudioParamDescriptor[] {
    return [
      { name: 'scale', defaultValue: 4, minValue: 0, maxValue: 5, automationRate: 'k-rate' },
      { name: 'root', defaultValue: 0, minValue: 0, maxValue: 11, automationRate: 'k-rate' },
      { name: 'octave', defaultValue: 0, minValue: -2, maxValue: 2, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this.core = new QuantizerCore(sampleRate);
  }

  process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>,
  ): boolean {
    const cvOut = outputs[0]?.[0];
    const trigOut = outputs[1]?.[0];
    const len = cvOut?.length ?? trigOut?.length ?? 128;

    const cvIn = inputs[0]?.[0];
    const scale = parameters.scale[0];
    const root = parameters.root[0];
    const octave = parameters.octave[0];

    let lastCv = 0;
    for (let i = 0; i < len; i++) {
      const inputVal = cvIn ? cvIn[i] : 0;
      const sample = this.core.processSample(inputVal, scale, root, octave);
      if (cvOut) cvOut[i] = sample.cv;
      if (trigOut) trigOut[i] = sample.trig;
      lastCv = sample.cv;
    }

    const semi = Math.round(lastCv * 12);
    if (semi !== this.lastPostedNote) {
      this.lastPostedNote = semi;
      this.port.postMessage({ semitone: semi });
    }

    return true;
  }
}

registerProcessor('xr-quantizer-processor', QuantizerWorkletProcessor);
