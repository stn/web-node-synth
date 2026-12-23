import { useReactFlow } from '@xyflow/react';
import {
  Maximize2,
  Power,
  Redo2,
  RotateCcw,
  Sparkles,
  Undo2,
  Volume2,
} from 'lucide-react';
import React from 'react';
import { audioEngine } from '../../audio/AudioEngine';
import { STARTER_PATCHES } from '../../presets/starterPatches';
import { usePatchStore } from '../../store/usePatchStore';
import { StereoMeter } from '../controls/LedIndicator';

export const TopBar: React.FC = () => {
  const { fitView } = useReactFlow();

  const audioRunning = usePatchStore((s) => s.audioRunning);
  const toggleAudio = usePatchStore((s) => s.toggleAudio);
  const activePresetId = usePatchStore((s) => s.activePresetId);
  const loadPreset = usePatchStore((s) => s.loadPreset);
  const clearPatch = usePatchStore((s) => s.clearPatch);
  const masterVolume = usePatchStore((s) => s.masterVolume);
  const setMasterVolume = usePatchStore((s) => s.setMasterVolume);
  const pastLen = usePatchStore((s) => s.past.length);
  const futureLen = usePatchStore((s) => s.future.length);
  const undo = usePatchStore((s) => s.undo);
  const redo = usePatchStore((s) => s.redo);

  const handlePresetChange = (presetId: string) => {
    loadPreset(presetId);
    window.setTimeout(() => {
      void fitView({ padding: 0.14, duration: 350 });
    }, 30);
  };

  return (
    <header className="z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-800/90 bg-[#11151e] px-4 shadow-md">
      {/* Brand + Audio Power */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/40 bg-gradient-to-br from-amber-500/20 to-pink-500/20 shadow-inner">
            <span className="font-mono-tech text-xs font-bold tracking-tighter text-amber-400">
              XR
            </span>
          </div>
          <div className="flex flex-col leading-tight">
            <span className="font-mono-tech text-sm font-bold tracking-widest text-slate-100">
              XR-DATA
            </span>
            <span className="text-[10px] font-medium tracking-wider text-slate-400 uppercase">
              Modular Node Synth
            </span>
          </div>
        </div>

        <div className="h-6 w-px bg-slate-800" />

        {/* Audio Engine Power Toggle */}
        <button
          type="button"
          onClick={() => void toggleAudio()}
          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-bold tracking-wider transition-all ${
            audioRunning
              ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.28)]'
              : 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
          }`}
        >
          <Power className={`h-3.5 w-3.5 ${audioRunning ? 'text-emerald-400' : 'text-amber-400'}`} />
          <span>{audioRunning ? 'AUDIO ON' : 'AUDIO POWER'}</span>
          {audioRunning && (
            <span className="font-mono-tech rounded bg-emerald-950/80 px-1.5 py-0.5 text-[9.5px] text-emerald-300">
              {Math.round(audioEngine.getSampleRate() / 1000)}kHz
            </span>
          )}
        </button>
      </div>

      {/* Starter Patch Selector */}
      <div className="flex items-center gap-2">
        <Sparkles className="h-3.5 w-3.5 text-amber-400" />
        <label htmlFor="preset-select" className="text-[11px] font-semibold text-slate-400">
          PRESET
        </label>
        <select
          id="preset-select"
          value={activePresetId}
          onChange={(e) => handlePresetChange(e.target.value)}
          className="cursor-pointer rounded-md border border-slate-700/90 bg-[#181e2a] px-2.5 py-1.5 text-xs font-medium text-slate-100 outline-none transition hover:border-slate-500 focus:border-amber-500"
        >
          {activePresetId === '' && <option value="">Custom Patch</option>}
          {STARTER_PATCHES.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Right Controls: Master Volume + Meter + History + View */}
      <div className="flex items-center gap-3">
        {/* Global Master Volume + Compact Stereo Meter */}
        <div className="hidden items-center gap-2.5 rounded-lg border border-slate-800 bg-[#0d1017] px-2.5 py-1.5 lg:flex">
          <Volume2 className="h-3.5 w-3.5 text-slate-400" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={masterVolume}
            onChange={(e) => setMasterVolume(parseFloat(e.target.value))}
            aria-label="Master Volume"
            className="h-1 w-20 cursor-pointer accent-emerald-400"
          />
          <div className="w-24">
            <StereoMeter compact />
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={undo}
            disabled={pastLen === 0}
            title="元に戻す (Ctrl+Z)"
            className="cursor-pointer rounded-md border border-slate-800 bg-[#171c27] p-1.5 text-slate-300 transition hover:border-slate-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={futureLen === 0}
            title="やり直す (Ctrl+Shift+Z)"
            className="cursor-pointer rounded-md border border-slate-800 bg-[#171c27] p-1.5 text-slate-300 transition hover:border-slate-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void fitView({ padding: 0.14, duration: 300 })}
            title="全体を表示"
            className="cursor-pointer rounded-md border border-slate-800 bg-[#171c27] p-1.5 text-slate-300 transition hover:border-slate-600 hover:text-white"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={clearPatch}
            title="パッチをクリア"
            className="flex cursor-pointer items-center gap-1 rounded-md border border-slate-800 bg-[#171c27] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>
    </header>
  );
};
