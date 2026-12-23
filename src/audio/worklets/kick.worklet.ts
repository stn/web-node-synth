import { KickCore } from '../dsp/KickCore';

class KickWorkletProcessor extends AudioWorkletProcessor {
  private readonly core: KickCore;
  private framesSincePost = 0;

  static get parameterDescriptors(): AudioParamDescriptor[] {
    return [
      { name: 'pitch', defaultValue: 52, minValue: 32, maxValue: 110, automationRate: 'k-rate' },
      { name: 'decay', defaultValue: 0.38, minValue: 0.08, maxValue: 1.2, automationRate: 'k-rate' },
      { name: 'punch', defaultValue: 0.72, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'drive', defaultValue: 0.35, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this.core = new KickCore(sampleRate);
    this.port.onmessage = (event: MessageEvent) => {
      if (event.data?.type === 'trigger') {
        this.core.trigger();
      }
    };
  }

  process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>,
  ): boolean {
    const out = outputs[0]?.[0];
    if (!out) return true;

    const trigIn = inputs[0]?.[0];
    const pitchCv = inputs[1]?.[0];
    const pitch = parameters.pitch[0];
    const decay = parameters.decay[0];
    const punch = parameters.punch[0];
    const drive = parameters.drive[0];

    for (let i = 0; i < out.length; i++) {
      const trig = trigIn ? trigIn[i] : 0;
      const cv = pitchCv ? pitchCv[i] : 0;
      out[i] = this.core.processSample(trig, cv, pitch, decay, punch, drive);
    }

    this.framesSincePost += out.length;
    if (this.framesSincePost >= 1536) {
      this.framesSincePost = 0;
      this.port.postMessage({ env: this.core.getEnvelope() });
    }

    return true;
  }
}

registerProcessor('xr-kick-processor', KickWorkletProcessor);
