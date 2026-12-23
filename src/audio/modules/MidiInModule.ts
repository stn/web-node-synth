import { clamp, midiToCv } from '../math';
import type { MidiDeviceSummary, MidiRuntimeStatus } from '../types';
import { BaseAudioModule } from './BaseAudioModule';

/**
 * Web MIDI API Input module.
 * Converts incoming MIDI Note On/Off messages into 1V/Oct Pitch CV, Gate, and Velocity CV
 * with last-note-priority monosynth handling.
 */
export class MidiInModule extends BaseAudioModule {
  private readonly pitchSource: ConstantSourceNode;
  private readonly gateSource: ConstantSourceNode;
  private readonly velocitySource: ConstantSourceNode;

  private midiAccess: MIDIAccess | null = null;
  private selectedInputId = 'all';
  private channelFilter = 0; // 0 = ALL, 1..16
  private glide = 0.005;
  private heldNotes: number[] = [];
  private lastNote: number | null = null;
  private lastVelocity = 0;
  private error: string | null = null;

  constructor(ctx: AudioContext, id: string, initialParams: Record<string, number>) {
    super(ctx, id, 'midiIn');

    this.pitchSource = ctx.createConstantSource();
    this.pitchSource.offset.value = 0;
    this.gateSource = ctx.createConstantSource();
    this.gateSource.offset.value = 0;
    this.velocitySource = ctx.createConstantSource();
    this.velocitySource.offset.value = 0;

    this.outputs.set('pitch', { node: this.pitchSource });
    this.outputs.set('gate', { node: this.gateSource });
    this.outputs.set('velocity', { node: this.velocitySource });

    this.applyInitialParams(initialParams);
    this.pitchSource.start();
    this.gateSource.start();
    this.velocitySource.start();
  }

  public setParam(name: string, value: number): void {
    this.params[name] = value;

    switch (name) {
      case 'channel':
        this.channelFilter = clamp(Math.round(value), 0, 16);
        break;
      case 'glide':
        this.glide = clamp(value, 0, 0.25);
        break;
    }
  }

  public async connectMidi(): Promise<MidiRuntimeStatus> {
    if (typeof navigator === 'undefined' || typeof navigator.requestMIDIAccess !== 'function') {
      this.error = 'このブラウザは Web MIDI API に非対応です';
      return this.getStatus();
    }

    try {
      this.error = null;
      this.midiAccess = await navigator.requestMIDIAccess({ sysex: false });
      this.midiAccess.onstatechange = () => {
        this.bindInputs();
      };
      this.bindInputs();
    } catch (err) {
      this.error = err instanceof Error ? err.message : 'MIDI デバイスへのアクセスが拒否されました';
    }

    return this.getStatus();
  }

  public selectInput(inputId: string): MidiRuntimeStatus {
    this.selectedInputId = inputId;
    this.bindInputs();
    return this.getStatus();
  }

  private bindInputs(): void {
    if (!this.midiAccess) return;
    for (const input of this.midiAccess.inputs.values()) {
      const shouldListen = this.selectedInputId === 'all' || input.id === this.selectedInputId;
      input.onmidimessage = shouldListen ? this.handleMidiMessage : null;
    }
  }

  private readonly handleMidiMessage = (event: MIDIMessageEvent): void => {
    const data = event.data;
    if (!data || data.length < 2) return;

    const status = data[0];
    const command = status & 0xf0;
    const channel = (status & 0x0f) + 1;

    if (this.channelFilter > 0 && channel !== this.channelFilter) {
      return;
    }

    const note = data[1];
    const velocity = data.length > 2 ? data[2] : 0;

    if (command === 0x90 && velocity > 0) {
      // Note On
      this.heldNotes = this.heldNotes.filter((n) => n !== note);
      this.heldNotes.push(note);
      this.applyNoteOn(note, velocity / 127);
    } else if (command === 0x80 || (command === 0x90 && velocity === 0)) {
      // Note Off
      this.heldNotes = this.heldNotes.filter((n) => n !== note);
      if (this.heldNotes.length > 0) {
        const fallback = this.heldNotes[this.heldNotes.length - 1];
        this.applyNoteGlide(fallback);
      } else {
        this.gateSource.offset.setValueAtTime(0, this.ctx.currentTime);
      }
    }
  };

  private applyNoteOn(midiNote: number, velocityNorm: number): void {
    const now = this.ctx.currentTime;
    const cv = midiToCv(midiNote);
    const tc = Math.max(0.002, this.glide * 0.28);

    this.pitchSource.offset.cancelScheduledValues(now);
    this.pitchSource.offset.setTargetAtTime(cv, now, tc);
    this.velocitySource.offset.setTargetAtTime(clamp(velocityNorm, 0, 1), now, 0.004);

    if (this.heldNotes.length > 1) {
      // Retrigger edge on legato press
      this.gateSource.offset.setValueAtTime(0, now);
      this.gateSource.offset.setValueAtTime(1, now + 0.003);
    } else {
      this.gateSource.offset.setValueAtTime(1, now);
    }

    this.lastNote = midiNote;
    this.lastVelocity = velocityNorm;
  }

  private applyNoteGlide(midiNote: number): void {
    const now = this.ctx.currentTime;
    const cv = midiToCv(midiNote);
    const tc = Math.max(0.002, this.glide * 0.28);
    this.pitchSource.offset.cancelScheduledValues(now);
    this.pitchSource.offset.setTargetAtTime(cv, now, tc);
    this.lastNote = midiNote;
  }

  public getStatus(): MidiRuntimeStatus {
    const supported =
      typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
    const inputs: MidiDeviceSummary[] = [];
    if (this.midiAccess) {
      for (const inp of this.midiAccess.inputs.values()) {
        inputs.push({ id: inp.id, name: inp.name ?? inp.id });
      }
    }

    return {
      supported,
      connected: this.midiAccess !== null,
      error: this.error,
      inputs,
      selectedInputId: this.selectedInputId,
      lastNote: this.lastNote,
      lastVelocity: this.lastVelocity,
    };
  }

  public override getActivityLevel(): number {
    return this.heldNotes.length > 0 ? Math.max(0.35, this.lastVelocity) : 0;
  }

  public dispose(): void {
    if (this.midiAccess) {
      this.midiAccess.onstatechange = null;
      for (const input of this.midiAccess.inputs.values()) {
        input.onmidimessage = null;
      }
      this.midiAccess = null;
    }
    try {
      this.pitchSource.stop();
      this.gateSource.stop();
      this.velocitySource.stop();
    } catch {
      // Ignore
    }
    this.pitchSource.disconnect();
    this.gateSource.disconnect();
    this.velocitySource.disconnect();
  }
}
