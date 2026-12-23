import { PercCore } from '../dsp/PercCore';

class PercWorkletProcessor extends AudioWorkletProcessor {
  private readonly core: PercCore;
  private framesSincePost = 0;

  static get parameterDescriptors(): AudioParamDescriptor[] {
    return [
      { name: 'voice', defaultValue: 0, minValue: 0, maxValue: 3, automationRate: 'k-rate' },
      { name: 'tone', defaultValue: 2400, minValue: 400, maxValue: 9000, automationRate: 'k-rate' },
      { name: 'decay', defaultValue: 0.16, minValue: 0.02, maxValue: 0.75, automationRate: 'k-rate' },
      { name: 'snappy', defaultValue: 0.65, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this.core = new PercCore(sampleRate);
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
    const voice = parameters.voice[0];
    const tone = parameters.tone[0];
    const decay = parameters.decay[0];
    const snappy = parameters.snappy[0];

    for (let i = 0; i < out.length; i++) {
      const trig = trigIn ? trigIn[i] : 0;
      out[i] = this.core.processSample(trig, voice, tone, decay, snappy);
    }

    this.framesSincePost += out.length;
    if (this.framesSincePost >= 1536) {
      this.framesSincePost = 0;
      this.port.postMessage({ env: this.core.getEnvelope() });
    }

    return true;
  }
}

registerProcessor('xr-perc-processor', PercWorkletProcessor);
