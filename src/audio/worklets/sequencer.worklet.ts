import { SequencerCore } from '../dsp/SequencerCore';

class SequencerWorkletProcessor extends AudioWorkletProcessor {
  private readonly core: SequencerCore;
  private lastPostedStep = -1;

  constructor() {
    super();
    this.core = new SequencerCore(sampleRate);
    this.port.onmessage = (event: MessageEvent) => {
      const msg = event.data;
      if (!msg || typeof msg.type !== 'string') return;
      switch (msg.type) {
        case 'setSteps':
          this.core.setStepCount(msg.count);
          break;
        case 'setStepPitch':
          this.core.setStepPitch(msg.index, msg.value);
          break;
        case 'setStepGate':
          this.core.setStepGate(msg.index, Boolean(msg.enabled));
          break;
        case 'step':
          this.core.manualStep();
          break;
        case 'reset':
          this.core.reset();
          break;
      }
    };
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const pitchOut = outputs[0]?.[0];
    const gateOut = outputs[1]?.[0];
    const len = pitchOut?.length ?? gateOut?.length ?? 128;

    const clockIn = inputs[0]?.[0];
    const resetIn = inputs[1]?.[0];

    for (let i = 0; i < len; i++) {
      const clk = clockIn ? clockIn[i] : 0;
      const rst = resetIn ? resetIn[i] : 0;
      const sample = this.core.processSample(clk, rst);
      if (pitchOut) pitchOut[i] = sample.pitchCv;
      if (gateOut) gateOut[i] = sample.gate;
    }

    const curStep = this.core.getStepIndex();
    if (curStep !== this.lastPostedStep) {
      this.lastPostedStep = curStep;
      this.port.postMessage({ stepIndex: curStep });
    }

    return true;
  }
}

registerProcessor('xr-sequencer-processor', SequencerWorkletProcessor);
