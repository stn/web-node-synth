import type { NodeProps } from '@xyflow/react';
import { Drum, X, Zap } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { audioEngine } from '../../audio/AudioEngine';
import { semitoneToNoteName } from '../../audio/math';
import type { PatchModuleData } from '../../audio/types';
import { CATEGORY_META, MODULE_REGISTRY } from '../../registry/moduleRegistry';
import { usePatchStore } from '../../store/usePatchStore';
import { JackHandle } from '../controls/JackHandle';
import { ActivityLed, StereoMeter } from '../controls/LedIndicator';
import { MidiPanel } from '../controls/MidiPanel';
import { MiniKeyboard } from '../controls/MiniKeyboard';
import { NoteCard } from '../controls/NoteCard';
import { RotaryKnob } from '../controls/RotaryKnob';
import { ScopeDisplay } from '../controls/ScopeDisplay';
import { SequencerPanel } from '../controls/SequencerPanel';
import { SpectrumDisplay } from '../controls/SpectrumDisplay';
import { ToggleSwitch } from '../controls/ToggleSwitch';

const QuantizerNoteDisplay: React.FC<{ moduleId: string }> = ({ moduleId }) => {
  const audioRunning = usePatchStore((s) => s.audioRunning);
  const [semi, setSemi] = useState<number | null>(null);

  useEffect(() => {
    if (!audioRunning) {
      setSemi(null);
      return;
    }
    let rafId = 0;
    const tick = () => {
      setSemi(audioEngine.getQuantizerSemitone(moduleId));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [audioRunning, moduleId]);

  return (
    <div className="flex items-center justify-between rounded bg-[#090c12] px-2.5 py-1 ring-1 ring-slate-800">
      <span className="text-[9px] font-semibold tracking-wider text-slate-400">QUANTIZED</span>
      <span className="font-mono-tech text-[11px] font-bold text-cyan-400">
        {semi !== null ? semitoneToNoteName(semi) : '---'}
      </span>
    </div>
  );
};

export const ModuleNode: React.FC<NodeProps> = React.memo(({ id, data, selected }) => {
  const moduleData = data as PatchModuleData;
  const def = MODULE_REGISTRY[moduleData.moduleType];
  const cat = CATEGORY_META[def.category];

  const edges = usePatchStore((s) => s.edges);
  const setModuleParam = usePatchStore((s) => s.setModuleParam);
  const setModuleNote = usePatchStore((s) => s.setModuleNote);
  const removeModule = usePatchStore((s) => s.removeModule);
  const activeMidi = usePatchStore((s) => s.activeNotes[id] ?? null);
  const noteOn = usePatchStore((s) => s.noteOn);
  const noteOff = usePatchStore((s) => s.noteOff);
  const triggerClock = usePatchStore((s) => s.triggerClock);
  const triggerDrum = usePatchStore((s) => s.triggerDrum);
  const setAdsrManualGate = usePatchStore((s) => s.setAdsrManualGate);

  const connectedPorts = useMemo(() => {
    const set = new Set<string>();
    for (const e of edges) {
      if (e.source === id && e.sourceHandle) set.add(`out:${e.sourceHandle}`);
      if (e.target === id && e.targetHandle) set.add(`in:${e.targetHandle}`);
    }
    return set;
  }, [edges, id]);

  const selectParams = def.params.filter((p) => p.control === 'select' || p.control === 'toggle');
  const knobParams = def.params.filter((p) => p.control === 'knob');

  const showActivityLed =
    def.type === 'clock' ||
    def.type === 'adsr' ||
    def.type === 'lfo' ||
    def.type === 'keyboard' ||
    def.type === 'kick' ||
    def.type === 'perc' ||
    def.type === 'sampleHold' ||
    def.type === 'sequencer' ||
    def.type === 'midiIn';

  const knobGridCols =
    knobParams.length >= 4
      ? 'grid-cols-2'
      : knobParams.length === 3
        ? 'grid-cols-3'
        : knobParams.length === 2
          ? 'grid-cols-2'
          : 'grid-cols-1';

  if (def.type === 'note') {
    return (
      <NoteCard
        id={id}
        selected={Boolean(selected)}
        title={moduleData.title ?? 'Patch Note'}
        text={moduleData.text ?? ''}
        colorIndex={moduleData.params.color ?? 1}
        sizeIndex={moduleData.params.size ?? 1}
        onTitleChange={(title) => setModuleNote(id, { title })}
        onTextChange={(text) => setModuleNote(id, { text })}
        onColorChange={(c) => setModuleParam(id, 'color', c)}
        onSizeChange={(s) => setModuleParam(id, 'size', s)}
        onRemove={() => removeModule(id)}
      />
    );
  }

  return (
    <div
      className="xr-module-shell relative flex flex-col overflow-hidden rounded-[10px] border border-[#2a3242] transition-shadow"
      style={{ width: def.width }}
    >
      {/* Top category accent bar */}
      <div className="h-[3px] w-full" style={{ backgroundColor: cat.borderTop }} />

      {/* Header bar with screws, module nameplate, activity LED, and delete action */}
      <div className="flex items-center justify-between border-b border-slate-800/90 bg-[#1a202c]/90 px-2.5 py-1.5">
        <div className="flex items-center gap-2">
          <span className="xr-screw" />
          <div className="flex items-center gap-1.5">
            <span className="font-mono-tech text-[11px] font-bold tracking-widest text-slate-100 uppercase">
              {def.shortName}
            </span>
            {showActivityLed && <ActivityLed moduleId={id} color={cat.accent} />}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className="rounded px-1.5 py-0.5 text-[8px] font-semibold tracking-wider uppercase"
            style={{ backgroundColor: cat.badgeBg, color: cat.accent }}
          >
            {cat.label.split(' ')[0]}
          </span>
          <div className="flex h-4 w-4 items-center justify-center">
            {selected ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeModule(id);
                }}
                title="モジュールを削除"
                className="nodrag nopan flex h-4 w-4 cursor-pointer items-center justify-center rounded text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-400"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <span className="xr-screw" />
            )}
          </div>
        </div>
      </div>

      {/* Main controls body */}
      <div className="flex flex-col gap-3 px-3 py-3">
        {/* Live monitor screens at top of monitor modules */}
        {def.type === 'scope' && (
          <ScopeDisplay
            moduleId={id}
            timebase={moduleData.params.timebase ?? 2}
            gain={moduleData.params.gain ?? 1.2}
            freeze={(moduleData.params.freeze ?? 0) >= 0.5}
          />
        )}

        {def.type === 'spectrum' && (
          <SpectrumDisplay
            moduleId={id}
            peakHold={(moduleData.params.peakHold ?? 1) >= 0.5}
          />
        )}

        {/* Select / Toggle controls */}
        {selectParams.length > 0 && (
          <div className="flex flex-col gap-2">
            {selectParams.map((param) => (
              <ToggleSwitch
                key={param.id}
                param={param}
                value={moduleData.params[param.id] ?? param.defaultValue}
                accentColor={cat.accent}
                onChange={(v) => setModuleParam(id, param.id, v)}
              />
            ))}
          </div>
        )}

        {/* Rotary Knobs */}
        {knobParams.length > 0 && (
          <div className={`grid ${knobGridCols} place-items-center gap-x-2 gap-y-2.5`}>
            {knobParams.map((param) => (
              <RotaryKnob
                key={param.id}
                param={param}
                value={moduleData.params[param.id] ?? param.defaultValue}
                accentColor={cat.accent}
                size={knobParams.length >= 5 ? 40 : 46}
                onChange={(v) => setModuleParam(id, param.id, v)}
              />
            ))}
          </div>
        )}

        {/* Specialized interactive panels */}
        {def.type === 'keyboard' && (
          <MiniKeyboard
            octave={moduleData.params.octave ?? 0}
            activeMidi={activeMidi}
            onNoteOn={(midi) => noteOn(id, midi)}
            onNoteOff={(midi) => noteOff(id, midi)}
          />
        )}

        {def.type === 'sequencer' && (
          <SequencerPanel
            moduleId={id}
            params={moduleData.params}
            onParamChange={(name, v) => setModuleParam(id, name, v)}
          />
        )}

        {def.type === 'quantizer' && <QuantizerNoteDisplay moduleId={id} />}

        {def.type === 'midiIn' && <MidiPanel moduleId={id} />}

        {def.type === 'clock' && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              triggerClock(id);
            }}
            className="nodrag nopan font-mono-tech flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-pink-500/40 bg-pink-500/15 py-1.5 text-[10px] font-bold tracking-wider text-pink-300 transition hover:bg-pink-500/25 active:scale-[0.98]"
          >
            <Zap className="h-3 w-3" />
            MANUAL TRIG
          </button>
        )}

        {(def.type === 'kick' || def.type === 'perc') && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              triggerDrum(id);
            }}
            className="nodrag nopan font-mono-tech flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-amber-500/45 bg-amber-500/15 py-1.5 text-[10px] font-bold tracking-wider text-amber-300 transition hover:bg-amber-500/25 active:scale-[0.98] active:bg-amber-400 active:text-slate-950"
          >
            <Drum className="h-3.5 w-3.5" />
            HIT PAD
          </button>
        )}

        {def.type === 'adsr' && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              setAdsrManualGate(id, true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setAdsrManualGate(id, false);
            }}
            onPointerLeave={() => setAdsrManualGate(id, false)}
            className="nodrag nopan font-mono-tech flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/15 py-1.5 text-[10px] font-bold tracking-wider text-cyan-300 transition hover:bg-cyan-500/25 active:bg-cyan-400 active:text-slate-950"
          >
            HOLD TEST GATE
          </button>
        )}

        {def.type === 'audioOut' && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[8.5px] font-semibold tracking-wider text-slate-400 uppercase">
              <span>OUTPUT LEVEL</span>
              <span className="font-mono-tech text-emerald-400">LIMITER ON</span>
            </div>
            <StereoMeter moduleId={id} />
          </div>
        )}
      </div>

      {/* Recessed Patch Bay */}
      {(def.inputs.length > 0 || def.outputs.length > 0) && (
        <div className="flex items-start justify-between gap-2 border-t border-slate-800/90 bg-[#0d1017] px-2.5 py-2.5">
          <div className="flex flex-col gap-2">
            {def.inputs.map((port) => (
              <JackHandle
                key={port.id}
                port={port}
                connected={connectedPorts.has(`in:${port.id}`)}
              />
            ))}
          </div>

          <div className="flex flex-col items-end gap-2">
            {def.outputs.map((port) => (
              <JackHandle
                key={port.id}
                port={port}
                connected={connectedPorts.has(`out:${port.id}`)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Bottom corner screws */}
      <div className="flex items-center justify-between bg-[#0b0e14] px-2.5 py-1">
        <span className="xr-screw" />
        <span className="font-mono-tech text-[8px] tracking-widest text-slate-600 uppercase">
          {id}
        </span>
        <span className="xr-screw" />
      </div>
    </div>
  );
});

ModuleNode.displayName = 'ModuleNode';
