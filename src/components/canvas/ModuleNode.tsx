import type { NodeProps } from '@xyflow/react';
import { Trash2, Zap } from 'lucide-react';
import React, { useMemo } from 'react';
import type { PatchModuleData } from '../../audio/types';
import { CATEGORY_META, MODULE_REGISTRY } from '../../registry/moduleRegistry';
import { usePatchStore } from '../../store/usePatchStore';
import { JackHandle } from '../controls/JackHandle';
import { ActivityLed, StereoMeter } from '../controls/LedIndicator';
import { MiniKeyboard } from '../controls/MiniKeyboard';
import { RotaryKnob } from '../controls/RotaryKnob';
import { ToggleSwitch } from '../controls/ToggleSwitch';

export const ModuleNode: React.FC<NodeProps> = React.memo(({ id, data }) => {
  const moduleData = data as PatchModuleData;
  const def = MODULE_REGISTRY[moduleData.moduleType];
  const cat = CATEGORY_META[def.category];

  const edges = usePatchStore((s) => s.edges);
  const setModuleParam = usePatchStore((s) => s.setModuleParam);
  const removeModule = usePatchStore((s) => s.removeModule);
  const activeMidi = usePatchStore((s) => s.activeNotes[id] ?? null);
  const noteOn = usePatchStore((s) => s.noteOn);
  const noteOff = usePatchStore((s) => s.noteOff);
  const triggerClock = usePatchStore((s) => s.triggerClock);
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
    def.type === 'clock' || def.type === 'adsr' || def.type === 'lfo' || def.type === 'keyboard';

  const knobGridCols =
    knobParams.length >= 4
      ? 'grid-cols-2'
      : knobParams.length === 3
        ? 'grid-cols-3'
        : knobParams.length === 2
          ? 'grid-cols-2'
          : 'grid-cols-1';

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
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              removeModule(id);
            }}
            title="モジュールを削除"
            className="nodrag nopan cursor-pointer rounded p-0.5 text-slate-500 transition hover:bg-rose-500/20 hover:text-rose-400"
          >
            <Trash2 className="h-3 w-3" />
          </button>
          <span className="xr-screw" />
        </div>
      </div>

      {/* Main controls body */}
      <div className="flex flex-col gap-3 px-3 py-3">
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

        {/* Specialized interactive controls per module type */}
        {def.type === 'keyboard' && (
          <MiniKeyboard
            octave={moduleData.params.octave ?? 0}
            activeMidi={activeMidi}
            onNoteOn={(midi) => noteOn(id, midi)}
            onNoteOff={(midi) => noteOff(id, midi)}
          />
        )}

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

      {/* Recessed Patch Bay (Inputs on left, Outputs on right) */}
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
