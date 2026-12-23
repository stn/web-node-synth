import { Cable, Usb } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { audioEngine } from '../../audio/AudioEngine';
import { semitoneToNoteName } from '../../audio/math';
import type { MidiRuntimeStatus } from '../../audio/types';
import { usePatchStore } from '../../store/usePatchStore';

interface MidiPanelProps {
  moduleId: string;
}

const DEFAULT_STATUS: MidiRuntimeStatus = {
  supported: typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function',
  connected: false,
  error: null,
  inputs: [],
  selectedInputId: 'all',
  lastNote: null,
  lastVelocity: 0,
};

export const MidiPanel: React.FC<MidiPanelProps> = ({ moduleId }) => {
  const audioRunning = usePatchStore((s) => s.audioRunning);
  const ensureAudioRunning = usePatchStore((s) => s.ensureAudioRunning);
  const [status, setStatus] = useState<MidiRuntimeStatus>(DEFAULT_STATUS);

  useEffect(() => {
    if (!audioRunning) return;
    const timer = window.setInterval(() => {
      const next = audioEngine.getMidiStatus(moduleId);
      if (next) setStatus(next);
    }, 120);
    return () => window.clearInterval(timer);
  }, [audioRunning, moduleId]);

  const handleConnect = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await ensureAudioRunning();
    const res = await audioEngine.connectMidiModule(moduleId);
    if (res) setStatus(res);
  };

  const handleSelectDevice = (e: React.ChangeEvent<HTMLSelectElement>) => {
    e.stopPropagation();
    const res = audioEngine.selectMidiDevice(moduleId, e.target.value);
    if (res) setStatus(res);
  };

  const noteLabel =
    status.lastNote !== null ? semitoneToNoteName(status.lastNote - 60) : '---';

  return (
    <div className="nodrag nopan flex flex-col gap-2">
      {!status.connected ? (
        <button
          type="button"
          onClick={(e) => void handleConnect(e)}
          disabled={!status.supported}
          className="font-mono-tech flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-pink-500/45 bg-pink-500/15 py-1.5 text-[10px] font-bold tracking-wider text-pink-300 transition hover:bg-pink-500/25 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Usb className="h-3.5 w-3.5" />
          {status.supported ? 'CONNECT WEB MIDI' : 'WEB MIDI 非対応'}
        </button>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5">
            <Cable className="h-3 w-3 shrink-0 text-emerald-400" />
            <select
              value={status.selectedInputId}
              onChange={handleSelectDevice}
              className="w-full cursor-pointer rounded border border-slate-700 bg-[#0d1118] px-1.5 py-1 text-[10px] text-slate-200 outline-none focus:border-pink-400"
            >
              <option value="all">
                All Inputs ({status.inputs.length})
              </option>
              {status.inputs.map((dev) => (
                <option key={dev.id} value={dev.id}>
                  {dev.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between rounded bg-[#090c12] px-2 py-1 ring-1 ring-slate-800">
            <span className="text-[9px] font-semibold text-slate-400">NOTE / VEL</span>
            <span className="font-mono-tech text-[10.5px] font-bold text-pink-400">
              {noteLabel} · {Math.round(status.lastVelocity * 100)}%
            </span>
          </div>
        </div>
      )}

      {status.error && (
        <p className="rounded bg-rose-500/15 px-2 py-1 text-[9.5px] text-rose-300">
          {status.error}
        </p>
      )}
    </div>
  );
};
