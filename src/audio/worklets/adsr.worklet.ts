import { AdsrCore } from '../dsp/AdsrCore';

class AdsrWorkletProcessor extends AudioWorkletProcessor {
  private readonly core: AdsrCore;
  private framesSincePost = 0;

  static get parameterDescriptors(): AudioParamDescriptor[] {
    return [
      { name: 'attack', defaultValue: 0.015, minValue: 0.001, maxValue: 5, automationRate: 'k-rate' },
      { name: 'decay', defaultValue: 0.25, minValue: 0.001, maxValue: 5, automationRate: 'k-rate' },
      { name: 'sustain', defaultValue: 0.65, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'release', defaultValue: 0.35, minValue: 0.001, maxValue: 5, automationRate: 'k-rate' },
      { name: 'manualGate', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this.core = new AdsrCore(sampleRate);
  }

  process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>,
  ): boolean {
    const out = outputs[0]?.[0];
    if (!out) return true;

    const gateIn = inputs[0]?.[0];
    const attack = parameters.attack[0];
    const decay = parameters.decay[0];
    const sustain = parameters.sustain[0];
    const release = parameters.release[0];
    const manualGate = parameters.manualGate[0];

    let maxLevel = 0;
    for (let i = 0; i < out.length; i++) {
      const extGate = gateIn ? gateIn[i] : 0;
      const gate = Math.max(extGate, manualGate);
      const val = this.core.processSample(gate, attack, decay, sustain, release);
      out[i] = val;
      if (val > maxLevel) maxLevel = val;
    }

    this.framesSincePost += out.length;
    if (this.framesSincePost >= 1536) {
      this.framesSincePost = 0;
      this.port.postMessage({ level: maxLevel });
    }

    return true;
  }
}

registerProcessor('xr-adsr-processor', AdsrWorkletProcessor);
