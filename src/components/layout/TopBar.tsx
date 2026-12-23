import { useReactFlow } from '@xyflow/react';
import {
  Download,
  Maximize2,
  Power,
  Redo2,
  RotateCcw,
  Sparkles,
  Undo2,
  Upload,
  Volume2,
} from 'lucide-react';
import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../../audio/AudioEngine';
import { STARTER_PATCHES } from '../../presets/starterPatches';
import { usePatchStore } from '../../store/usePatchStore';
import { StereoMeter } from '../controls/LedIndicator';

export const TopBar: React.FC = () => {
  const { fitView } = useReactFlow();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const audioRunning = usePatchStore((s) => s.audioRunning);
  const toggleAudio = usePatchStore((s) => s.toggleAudio);
  const activePresetId = usePatchStore((s) => s.activePresetId);
  const patchName = usePatchStore((s) => s.patchName);
  const setPatchName = usePatchStore((s) => s.setPatchName);
  const loadPreset = usePatchStore((s) => s.loadPreset);
  const clearPatch = usePatchStore((s) => s.clearPatch);
  const downloadPatchJson = usePatchStore((s) => s.downloadPatchJson);
  const importPatchJson = usePatchStore((s) => s.importPatchJson);
  const showToast = usePatchStore((s) => s.showToast);
  const masterVolume = usePatchStore((s) => s.masterVolume);
  const setMasterVolume = usePatchStore((s) => s.setMasterVolume);
  const pastLen = usePatchStore((s) => s.past.length);
  const futureLen = usePatchStore((s) => s.future.length);
  const undo = usePatchStore((s) => s.undo);
  const redo = usePatchStore((s) => s.redo);

  // Ctrl+S (Export JSON) & Ctrl+O (Import JSON) global shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        downloadPatchJson();
      } else if (key === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [downloadPatchJson]);

  const handlePresetChange = (presetId: string) => {
    if (!presetId) return;
    loadPreset(presetId);
    window.setTimeout(() => {
      void fitView({ padding: 0.14, duration: 350 });
    }, 30);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const baseName = file.name.replace(/(\.(wns|xrdata))?\.json$/i, '') || 'Imported Patch';
      const res = importPatchJson(text, baseName);
      if (res.ok) {
        window.setTimeout(() => {
          void fitView({ padding: 0.14, duration: 350 });
        }, 30);
      }
    } catch {
      showToast('パッチファイルの読み込みに失敗しました。');
    }
  };

  return (
    <header className="z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-800/90 bg-[#11151e] px-3.5 shadow-md">
      {/* Brand + Audio Power */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/40 bg-gradient-to-br from-amber-500/20 to-pink-500/20 shadow-inner">
            <span className="font-mono-tech text-[11px] font-bold tracking-tighter text-amber-400">
              WNS
            </span>
          </div>
          <div className="hidden flex-col leading-tight sm:flex">
            <span className="font-mono-tech text-sm font-bold tracking-wide text-slate-100">
              WebNodeSynth
            </span>
            <span className="text-[9.5px] font-medium tracking-wider text-slate-400 uppercase">
              Modular Node Synth
            </span>
          </div>
        </div>

        <div className="h-6 w-px bg-slate-800" />

        {/* Audio Engine Power Toggle */}
        <button
          type="button"
          onClick={() => void toggleAudio()}
          className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold tracking-wider transition-all ${
            audioRunning
              ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.28)]'
              : 'border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
          }`}
        >
          <Power className={`h-3.5 w-3.5 ${audioRunning ? 'text-emerald-400' : 'text-amber-400'}`} />
          <span>{audioRunning ? 'AUDIO ON' : 'AUDIO POWER'}</span>
          {audioRunning && (
            <span className="font-mono-tech hidden rounded bg-emerald-950/80 px-1.5 py-0.5 text-[9.5px] text-emerald-300 md:inline">
              {Math.round(audioEngine.getSampleRate() / 1000)}kHz
            </span>
          )}
        </button>
      </div>

      {/* Center: Patch Name + JSON Save/Load + Starter Presets */}
      <div className="flex items-center gap-2">
        {/* Editable Patch Name */}
        <input
          type="text"
          value={patchName}
          onChange={(e) => setPatchName(e.target.value)}
          aria-label="Patch Name"
          placeholder="Patch Name"
          maxLength={48}
          className="hidden w-36 rounded-md border border-slate-700/80 bg-[#0d1118] px-2.5 py-1.5 text-xs font-medium text-slate-100 placeholder-slate-500 outline-none transition focus:border-amber-500/80 xl:block"
        />

        {/* JSON Export / Import */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={downloadPatchJson}
            title="パッチを JSON 保存 (Ctrl+S)"
            className="flex cursor-pointer items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 transition hover:bg-cyan-500/25 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Save</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="JSON パッチを読み込む (Ctrl+O)"
            className="flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-[#181e2a] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Load</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
        </div>

        <div className="h-5 w-px bg-slate-800" />

        {/* Starter Preset Selector */}
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          <select
            id="preset-select"
            aria-label="Starter Presets"
            value={activePresetId}
            onChange={(e) => handlePresetChange(e.target.value)}
            className="max-w-[190px] cursor-pointer rounded-md border border-slate-700/90 bg-[#181e2a] px-2 py-1.5 text-xs font-medium text-slate-100 outline-none transition hover:border-slate-500 focus:border-amber-500"
          >
            {activePresetId === '' && <option value="">Custom Patch</option>}
            {STARTER_PATCHES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Right Controls: Master Volume + Meter + History + View */}
      <div className="flex items-center gap-2.5">
        <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-[#0d1017] px-2.5 py-1.5 xl:flex">
          <Volume2 className="h-3.5 w-3.5 text-slate-400" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={masterVolume}
            onChange={(e) => setMasterVolume(parseFloat(e.target.value))}
            aria-label="Master Volume"
            className="h-1 w-18 cursor-pointer accent-emerald-400"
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
            className="flex cursor-pointer items-center gap-1 rounded-md border border-slate-800 bg-[#171c27] px-2 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Clear</span>
          </button>
        </div>
      </div>
    </header>
  );
};
