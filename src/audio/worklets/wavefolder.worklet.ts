import { WavefolderCore } from '../dsp/WavefolderCore';

class WavefolderWorkletProcessor extends AudioWorkletProcessor {
  private readonly core = new WavefolderCore();

  static get parameterDescriptors(): AudioParamDescriptor[] {
    return [
      { name: 'mode', defaultValue: 1, minValue: 0, maxValue: 2, automationRate: 'k-rate' },
      { name: 'drive', defaultValue: 3.5, minValue: 1, maxValue: 16, automationRate: 'k-rate' },
      { name: 'symmetry', defaultValue: 0, minValue: -0.8, maxValue: 0.8, automationRate: 'k-rate' },
      { name: 'mix', defaultValue: 0.85, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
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
    const foldCv = inputs[1]?.[0];
    const mode = parameters.mode[0];
    const drive = parameters.drive[0];
    const symmetry = parameters.symmetry[0];
    const mix = parameters.mix[0];

    for (let i = 0; i < out.length; i++) {
      const sample = audioIn ? audioIn[i] : 0;
      const cv = foldCv ? foldCv[i] : 0;
      out[i] = this.core.processSample(sample, cv, mode, drive, symmetry, mix);
    }

    return true;
  }
}

registerProcessor('xr-wavefolder-processor', WavefolderWorkletProcessor);
