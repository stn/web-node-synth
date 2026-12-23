import { clamp } from '../math';
import type { MeterReading } from '../types';
import { BaseAudioModule } from './BaseAudioModule';

function createSoftClipCurve(samples = 1024): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    // Gentle analog tanh soft-clipping headroom curve
    curve[i] = Math.tanh(x * 1.2) / Math.tanh(1.2);
  }
  return curve;
}

export class AudioOutModule extends BaseAudioModule {
  private readonly inL: GainNode;
  private readonly inR: GainNode;
  private readonly stereoPassGain: GainNode;
  private readonly dualMonoGain: GainNode;
  private readonly leftMonoTap: GainNode;
  private readonly rightMonoTap: GainNode;
  private readonly merger: ChannelMergerNode;
  private readonly volumeGain: GainNode;
  private readonly globalTrimGain: GainNode;
  private readonly softClipper: WaveShaperNode;
  private readonly limiter: DynamicsCompressorNode;
  private readonly splitter: ChannelSplitterNode;
  private readonly analyserL: AnalyserNode;
  private readonly analyserR: AnalyserNode;
  private readonly bufL: Float32Array<ArrayBuffer>;
  private readonly bufR: Float32Array<ArrayBuffer>;
  private volume = 0.75;
  private muted = false;

  constructor(
    ctx: AudioContext,
    id: string,
    initialParams: Record<string, number>,
    globalMasterVolume = 0.85,
  ) {
    super(ctx, id, 'audioOut');

    this.inL = ctx.createGain();
    this.inR = ctx.createGain();

    // Mode 1 (R unconnected): pass inL straight through preserving stereo width (or auto-centering mono)
    this.stereoPassGain = ctx.createGain();
    this.stereoPassGain.gain.value = 1;
    this.inL.connect(this.stereoPassGain);

    // Mode 2 (R connected): discrete dual-mono L -> ch0, R -> ch1
    this.leftMonoTap = ctx.createGain();
    this.leftMonoTap.channelCount = 1;
    this.leftMonoTap.channelCountMode = 'explicit';
    this.rightMonoTap = ctx.createGain();
    this.rightMonoTap.channelCount = 1;
    this.rightMonoTap.channelCountMode = 'explicit';
    this.merger = ctx.createChannelMerger(2);
    this.dualMonoGain = ctx.createGain();
    this.dualMonoGain.gain.value = 0;

    this.inL.connect(this.leftMonoTap);
    this.inR.connect(this.rightMonoTap);
    this.leftMonoTap.connect(this.merger, 0, 0);
    this.rightMonoTap.connect(this.merger, 0, 1);
    this.merger.connect(this.dualMonoGain);

    // Master bus + safety protection
    this.volumeGain = ctx.createGain();
    this.volumeGain.gain.value = this.volume;

    this.globalTrimGain = ctx.createGain();
    this.globalTrimGain.gain.value = clamp(globalMasterVolume, 0, 1);

    this.softClipper = ctx.createWaveShaper();
    this.softClipper.curve = createSoftClipCurve();
    this.softClipper.oversample = '2x';

    // Brickwall safety limiter to protect speakers & ears
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -1.5;
    this.limiter.knee.value = 3;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.002;
    this.limiter.release.value = 0.08;

    this.stereoPassGain.connect(this.volumeGain);
    this.dualMonoGain.connect(this.volumeGain);
    this.volumeGain.connect(this.globalTrimGain);
    this.globalTrimGain.connect(this.softClipper);
    this.softClipper.connect(this.limiter);
    this.limiter.connect(ctx.destination);

    // Stereo peak meter analysers
    this.splitter = ctx.createChannelSplitter(2);
    this.analyserL = ctx.createAnalyser();
    this.analyserR = ctx.createAnalyser();
    this.analyserL.fftSize = 256;
    this.analyserR.fftSize = 256;
    this.bufL = new Float32Array(new ArrayBuffer(this.analyserL.fftSize * 4));
    this.bufR = new Float32Array(new ArrayBuffer(this.analyserR.fftSize * 4));

    this.limiter.connect(this.splitter);
    this.splitter.connect(this.analyserL, 0);
    this.splitter.connect(this.analyserR, 1);

    this.inputs.set('inL', { node: this.inL });
    this.inputs.set('inR', { node: this.inR });

    this.applyInitialParams(initialParams);
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;

    switch (name) {
      case 'volume':
        this.volume = clamp(value, 0, 1);
        this.updateGain();
        break;
      case 'mute':
        this.muted = value >= 0.5;
        this.updateGain();
        break;
    }
  }

  public setGlobalMasterVolume(value: number): void {
    this.smoothParam(this.globalTrimGain.gain, clamp(value, 0, 1));
  }

  private updateGain(): void {
    // Musical tapered volume curve
    const target = this.muted ? 0 : this.volume * this.volume;
    this.smoothParam(this.volumeGain.gain, target);
  }

  public override onInputConnectionCountChange(portId: string, count: number): void {
    if (portId !== 'inR') return;
    const hasRight = count > 0;
    this.smoothParam(this.stereoPassGain.gain, hasRight ? 0 : 1, 0.008);
    this.smoothParam(this.dualMonoGain.gain, hasRight ? 1 : 0, 0.008);
  }

  public getMeterReading(): MeterReading {
    this.analyserL.getFloatTimeDomainData(this.bufL);
    this.analyserR.getFloatTimeDomainData(this.bufR);

    let peakL = 0;
    let peakR = 0;
    for (let i = 0; i < this.bufL.length; i++) {
      const aL = Math.abs(this.bufL[i]);
      const aR = Math.abs(this.bufR[i]);
      if (aL > peakL) peakL = aL;
      if (aR > peakR) peakR = aR;
    }

    return {
      left: clamp(peakL, 0, 1.2),
      right: clamp(peakR, 0, 1.2),
      clip: peakL >= 0.96 || peakR >= 0.96,
    };
  }

  public override getActivityLevel(): number {
    const reading = this.getMeterReading();
    return clamp(Math.max(reading.left, reading.right), 0, 1);
  }

  public dispose(): void {
    this.inL.disconnect();
    this.inR.disconnect();
    this.stereoPassGain.disconnect();
    this.dualMonoGain.disconnect();
    this.leftMonoTap.disconnect();
    this.rightMonoTap.disconnect();
    this.merger.disconnect();
    this.volumeGain.disconnect();
    this.globalTrimGain.disconnect();
    this.softClipper.disconnect();
    this.limiter.disconnect();
    this.splitter.disconnect();
    this.analyserL.disconnect();
    this.analyserR.disconnect();
  }
}
