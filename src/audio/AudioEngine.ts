import adsrWorkletUrl from './worklets/adsr.worklet.ts?worker&url';
import bitcrusherWorkletUrl from './worklets/bitcrusher.worklet.ts?worker&url';
import clockWorkletUrl from './worklets/clock.worklet.ts?worker&url';
import freeverbWorkletUrl from './worklets/freeverb.worklet.ts?worker&url';
import kickWorkletUrl from './worklets/kick.worklet.ts?worker&url';
import noiseWorkletUrl from './worklets/noise.worklet.ts?worker&url';
import percWorkletUrl from './worklets/perc.worklet.ts?worker&url';
import quantizerWorkletUrl from './worklets/quantizer.worklet.ts?worker&url';
import sampleHoldWorkletUrl from './worklets/sampleHold.worklet.ts?worker&url';
import sequencerWorkletUrl from './worklets/sequencer.worklet.ts?worker&url';
import wavefolderWorkletUrl from './worklets/wavefolder.worklet.ts?worker&url';

import { AdsrModule } from './modules/AdsrModule';
import { AttenuverterModule } from './modules/AttenuverterModule';
import { AudioOutModule } from './modules/AudioOutModule';
import type { BaseAudioModule } from './modules/BaseAudioModule';
import { BitcrusherModule } from './modules/BitcrusherModule';
import { ChorusModule } from './modules/ChorusModule';
import { ClockModule } from './modules/ClockModule';
import { DelayModule } from './modules/DelayModule';
import { KeyboardModule } from './modules/KeyboardModule';
import { KickModule } from './modules/KickModule';
import { LfoModule } from './modules/LfoModule';
import { MidiInModule } from './modules/MidiInModule';
import { MixerModule } from './modules/MixerModule';
import { NoiseModule } from './modules/NoiseModule';
import { PercModule } from './modules/PercModule';
import { QuantizerModule } from './modules/QuantizerModule';
import { ReverbModule } from './modules/ReverbModule';
import { RingModModule } from './modules/RingModModule';
import { SampleHoldModule } from './modules/SampleHoldModule';
import { ScopeModule } from './modules/ScopeModule';
import { SequencerModule } from './modules/SequencerModule';
import { SpectrumModule } from './modules/SpectrumModule';
import { VcaModule } from './modules/VcaModule';
import { VcfModule } from './modules/VcfModule';
import { VcoModule } from './modules/VcoModule';
import { WavefolderModule } from './modules/WavefolderModule';
import type {
  MeterReading,
  MidiRuntimeStatus,
  ModuleType,
  SerializedEdge,
  SerializedNode,
} from './types';

interface CableEntry {
  edge: SerializedEdge;
  bridge: GainNode;
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private workletsLoaded = false;
  private startingPromise: Promise<void> | null = null;
  private readonly modules = new Map<string, BaseAudioModule>();
  private readonly cables = new Map<string, CableEntry>();
  private globalMasterVolume = 0.85;

  public isRunning(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  public getState(): AudioContextState | 'uninitialized' {
    return this.ctx ? this.ctx.state : 'uninitialized';
  }

  public getSampleRate(): number {
    return this.ctx?.sampleRate ?? 48000;
  }

  /**
   * Initialize AudioContext (must be invoked from a user gesture), load all 11 AudioWorklets,
   * and hydrate the full live audio graph from current UI state.
   */
  public async start(nodes: SerializedNode[], edges: SerializedEdge[]): Promise<void> {
    if (this.startingPromise) {
      await this.startingPromise;
      return;
    }

    this.startingPromise = (async () => {
      if (!this.ctx) {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
      }

      if (!this.workletsLoaded) {
        await Promise.all([
          this.ctx.audioWorklet.addModule(adsrWorkletUrl),
          this.ctx.audioWorklet.addModule(clockWorkletUrl),
          this.ctx.audioWorklet.addModule(noiseWorkletUrl),
          this.ctx.audioWorklet.addModule(freeverbWorkletUrl),
          this.ctx.audioWorklet.addModule(sequencerWorkletUrl),
          this.ctx.audioWorklet.addModule(quantizerWorkletUrl),
          this.ctx.audioWorklet.addModule(sampleHoldWorkletUrl),
          this.ctx.audioWorklet.addModule(wavefolderWorkletUrl),
          this.ctx.audioWorklet.addModule(bitcrusherWorkletUrl),
          this.ctx.audioWorklet.addModule(kickWorkletUrl),
          this.ctx.audioWorklet.addModule(percWorkletUrl),
        ]);
        this.workletsLoaded = true;
      }

      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      this.syncGraph(nodes, edges);
    })();

    try {
      await this.startingPromise;
    } finally {
      this.startingPromise = null;
    }
  }

  public async stop(): Promise<void> {
    if (this.ctx && this.ctx.state === 'running') {
      await this.ctx.suspend();
    }
  }

  public syncGraph(nodes: SerializedNode[], edges: SerializedEdge[]): void {
    if (!this.ctx || !this.workletsLoaded) return;

    const desiredNodeIds = new Set(nodes.map((n) => n.id));
    const desiredEdgeIds = new Set(edges.map((e) => e.id));

    for (const edgeId of Array.from(this.cables.keys())) {
      if (!desiredEdgeIds.has(edgeId)) {
        this.disconnectEdge(edgeId);
      }
    }

    for (const moduleId of Array.from(this.modules.keys())) {
      if (!desiredNodeIds.has(moduleId)) {
        this.removeModule(moduleId);
      }
    }

    for (const node of nodes) {
      const existing = this.modules.get(node.id);
      if (!existing) {
        this.addModule(node.id, node.type, node.params);
      } else {
        for (const [k, v] of Object.entries(node.params)) {
          existing.setParam(k, v);
        }
      }
    }

    for (const edge of edges) {
      if (!this.cables.has(edge.id)) {
        this.connectEdge(edge);
      }
    }
  }

  public addModule(id: string, type: ModuleType, initialParams: Record<string, number>): void {
    if (!this.ctx || !this.workletsLoaded) return;
    if (this.modules.has(id)) return;
    if (type === 'note') return; // Pure UI annotation module (no Web Audio node needed)

    const instance = this.instantiateModule(this.ctx, id, type, initialParams);
    if (instance) {
      this.modules.set(id, instance);
    }
  }

  public removeModule(id: string): void {
    for (const [edgeId, entry] of Array.from(this.cables.entries())) {
      if (entry.edge.source === id || entry.edge.target === id) {
        this.disconnectEdge(edgeId);
      }
    }

    const mod = this.modules.get(id);
    if (mod) {
      mod.dispose();
      this.modules.delete(id);
    }
  }

  public connectEdge(edge: SerializedEdge): void {
    if (!this.ctx || !this.workletsLoaded) return;
    if (this.cables.has(edge.id)) return;

    const srcMod = this.modules.get(edge.source);
    const dstMod = this.modules.get(edge.target);
    if (!srcMod || !dstMod) return;

    const srcPort = srcMod.getOutput(edge.sourceHandle);
    const dstPort = dstMod.getInput(edge.targetHandle);
    if (!srcPort || !dstPort) return;

    const bridge = this.ctx.createGain();
    const now = this.ctx.currentTime;
    bridge.gain.setValueAtTime(0, now);
    bridge.gain.setTargetAtTime(1, now, 0.002);

    srcPort.node.connect(bridge, srcPort.outputIndex ?? 0, 0);
    bridge.connect(dstPort.node, 0, dstPort.inputIndex ?? 0);

    this.cables.set(edge.id, { edge, bridge });
    this.notifyTargetConnectionCount(edge.target, edge.targetHandle);
  }

  public disconnectEdge(edgeId: string): void {
    const entry = this.cables.get(edgeId);
    if (!entry || !this.ctx) return;

    this.cables.delete(edgeId);
    const { edge, bridge } = entry;
    const now = this.ctx.currentTime;
    bridge.gain.cancelScheduledValues(now);
    bridge.gain.setTargetAtTime(0, now, 0.003);

    const srcMod = this.modules.get(edge.source);
    const srcPort = srcMod?.getOutput(edge.sourceHandle);

    window.setTimeout(() => {
      try {
        srcPort?.node.disconnect(bridge);
      } catch {
        // Ignore if already disposed
      }
      try {
        bridge.disconnect();
      } catch {
        // Ignore
      }
    }, 24);

    this.notifyTargetConnectionCount(edge.target, edge.targetHandle);
  }

  public setParam(moduleId: string, paramName: string, value: number): void {
    const mod = this.modules.get(moduleId);
    if (mod) {
      mod.setParam(paramName, value);
    }
  }

  public setGlobalMasterVolume(value: number): void {
    this.globalMasterVolume = value;
    for (const mod of this.modules.values()) {
      if (mod instanceof AudioOutModule) {
        mod.setGlobalMasterVolume(value);
      }
    }
  }

  public keyboardNoteOn(moduleId: string, baseMidiNote: number): void {
    const mod = this.modules.get(moduleId);
    if (mod instanceof KeyboardModule) {
      mod.noteOn(baseMidiNote);
    }
  }

  public keyboardNoteOff(moduleId: string, baseMidiNote?: number): void {
    const mod = this.modules.get(moduleId);
    if (mod instanceof KeyboardModule) {
      mod.noteOff(baseMidiNote);
    }
  }

  public clockTrigger(moduleId: string): void {
    const mod = this.modules.get(moduleId);
    if (mod instanceof ClockModule) {
      mod.triggerManual();
    }
  }

  public drumTrigger(moduleId: string): void {
    const mod = this.modules.get(moduleId);
    if (mod instanceof KickModule || mod instanceof PercModule) {
      mod.triggerManual();
    }
  }

  public sequencerStep(moduleId: string): void {
    const mod = this.modules.get(moduleId);
    if (mod instanceof SequencerModule) {
      mod.manualStep();
    }
  }

  public sequencerReset(moduleId: string): void {
    const mod = this.modules.get(moduleId);
    if (mod instanceof SequencerModule) {
      mod.resetSequence();
    }
  }

  public getSequencerStep(moduleId: string): number {
    const mod = this.modules.get(moduleId);
    return mod instanceof SequencerModule ? mod.getCurrentStep() : 0;
  }

  public getQuantizerSemitone(moduleId: string): number | null {
    const mod = this.modules.get(moduleId);
    return mod instanceof QuantizerModule ? mod.getLastSemitone() : null;
  }

  public getScopeWaveform(moduleId: string): Float32Array | null {
    if (!this.isRunning()) return null;
    const mod = this.modules.get(moduleId);
    return mod instanceof ScopeModule ? mod.getWaveformData() : null;
  }

  public getSpectrumData(moduleId: string): Uint8Array | null {
    if (!this.isRunning()) return null;
    const mod = this.modules.get(moduleId);
    return mod instanceof SpectrumModule ? mod.getFrequencyData() : null;
  }

  public async connectMidiModule(moduleId: string): Promise<MidiRuntimeStatus | null> {
    const mod = this.modules.get(moduleId);
    if (mod instanceof MidiInModule) {
      return await mod.connectMidi();
    }
    return null;
  }

  public selectMidiDevice(moduleId: string, deviceId: string): MidiRuntimeStatus | null {
    const mod = this.modules.get(moduleId);
    if (mod instanceof MidiInModule) {
      return mod.selectInput(deviceId);
    }
    return null;
  }

  public getMidiStatus(moduleId: string): MidiRuntimeStatus | null {
    const mod = this.modules.get(moduleId);
    return mod instanceof MidiInModule ? mod.getStatus() : null;
  }

  public adsrManualGate(moduleId: string, active: boolean): void {
    const mod = this.modules.get(moduleId);
    if (mod instanceof AdsrModule) {
      mod.setManualGate(active);
    }
  }

  public getModuleActivity(moduleId: string): number {
    if (!this.isRunning()) return 0;
    const mod = this.modules.get(moduleId);
    return mod ? mod.getActivityLevel() : 0;
  }

  public getMasterMeter(): MeterReading {
    if (!this.isRunning()) {
      return { left: 0, right: 0, clip: false };
    }
    let left = 0;
    let right = 0;
    let clip = false;
    for (const mod of this.modules.values()) {
      if (mod instanceof AudioOutModule) {
        const r = mod.getMeterReading();
        if (r.left > left) left = r.left;
        if (r.right > right) right = r.right;
        if (r.clip) clip = true;
      }
    }
    return { left, right, clip };
  }

  public getAudioOutMeter(moduleId: string): MeterReading {
    if (!this.isRunning()) {
      return { left: 0, right: 0, clip: false };
    }
    const mod = this.modules.get(moduleId);
    if (mod instanceof AudioOutModule) {
      return mod.getMeterReading();
    }
    return { left: 0, right: 0, clip: false };
  }

  private notifyTargetConnectionCount(targetId: string, targetHandle: string): void {
    const dstMod = this.modules.get(targetId);
    if (!dstMod) return;
    let count = 0;
    for (const entry of this.cables.values()) {
      if (entry.edge.target === targetId && entry.edge.targetHandle === targetHandle) {
        count++;
      }
    }
    dstMod.onInputConnectionCountChange(targetHandle, count);
  }

  private instantiateModule(
    ctx: AudioContext,
    id: string,
    type: ModuleType,
    initialParams: Record<string, number>,
  ): BaseAudioModule | null {
    switch (type) {
      case 'note':
        return null;
      case 'vco':
        return new VcoModule(ctx, id, initialParams);
      case 'noise':
        return new NoiseModule(ctx, id, initialParams);
      case 'lfo':
        return new LfoModule(ctx, id, initialParams);
      case 'kick':
        return new KickModule(ctx, id, initialParams);
      case 'perc':
        return new PercModule(ctx, id, initialParams);
      case 'keyboard':
        return new KeyboardModule(ctx, id, initialParams);
      case 'clock':
        return new ClockModule(ctx, id, initialParams);
      case 'sequencer':
        return new SequencerModule(ctx, id, initialParams);
      case 'quantizer':
        return new QuantizerModule(ctx, id, initialParams);
      case 'sampleHold':
        return new SampleHoldModule(ctx, id, initialParams);
      case 'midiIn':
        return new MidiInModule(ctx, id, initialParams);
      case 'adsr':
        return new AdsrModule(ctx, id, initialParams);
      case 'vcf':
        return new VcfModule(ctx, id, initialParams);
      case 'vca':
        return new VcaModule(ctx, id, initialParams);
      case 'attenuverter':
        return new AttenuverterModule(ctx, id, initialParams);
      case 'ringMod':
        return new RingModModule(ctx, id, initialParams);
      case 'mixer':
        return new MixerModule(ctx, id, initialParams);
      case 'wavefolder':
        return new WavefolderModule(ctx, id, initialParams);
      case 'bitcrusher':
        return new BitcrusherModule(ctx, id, initialParams);
      case 'chorus':
        return new ChorusModule(ctx, id, initialParams);
      case 'delay':
        return new DelayModule(ctx, id, initialParams);
      case 'reverb':
        return new ReverbModule(ctx, id, initialParams);
      case 'scope':
        return new ScopeModule(ctx, id, initialParams);
      case 'spectrum':
        return new SpectrumModule(ctx, id, initialParams);
      case 'audioOut':
        return new AudioOutModule(ctx, id, initialParams, this.globalMasterVolume);
    }
  }
}

export const audioEngine = new AudioEngine();
