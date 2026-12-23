import React, { useRef } from 'react';
import { semitoneToNoteName } from '../../audio/math';

interface KeySpec {
  midi: number;
  label: string;
  pcKey: string;
  isBlack: boolean;
  /** Position index among white keys (for black key offset) */
  whiteIndex: number;
}

export const MINI_KEYS: KeySpec[] = [
  { midi: 60, label: 'C', pcKey: 'A', isBlack: false, whiteIndex: 0 },
  { midi: 61, label: 'C#', pcKey: 'W', isBlack: true, whiteIndex: 0 },
  { midi: 62, label: 'D', pcKey: 'S', isBlack: false, whiteIndex: 1 },
  { midi: 63, label: 'D#', pcKey: 'E', isBlack: true, whiteIndex: 1 },
  { midi: 64, label: 'E', pcKey: 'D', isBlack: false, whiteIndex: 2 },
  { midi: 65, label: 'F', pcKey: 'F', isBlack: false, whiteIndex: 3 },
  { midi: 66, label: 'F#', pcKey: 'T', isBlack: true, whiteIndex: 3 },
  { midi: 67, label: 'G', pcKey: 'G', isBlack: false, whiteIndex: 4 },
  { midi: 68, label: 'G#', pcKey: 'Y', isBlack: true, whiteIndex: 4 },
  { midi: 69, label: 'A', pcKey: 'H', isBlack: false, whiteIndex: 5 },
  { midi: 70, label: 'A#', pcKey: 'U', isBlack: true, whiteIndex: 5 },
  { midi: 71, label: 'B', pcKey: 'J', isBlack: false, whiteIndex: 6 },
  { midi: 72, label: 'C', pcKey: 'K', isBlack: false, whiteIndex: 7 },
];

export const PC_KEY_TO_MIDI: Record<string, number> = Object.fromEntries(
  MINI_KEYS.map((k) => [k.pcKey.toLowerCase(), k.midi]),
);

interface MiniKeyboardProps {
  octave: number;
  activeMidi: number | null;
  onNoteOn: (midi: number) => void;
  onNoteOff: (midi: number) => void;
}

export const MiniKeyboard: React.FC<MiniKeyboardProps> = ({
  octave,
  activeMidi,
  onNoteOn,
  onNoteOff,
}) => {
  const pressedRef = useRef<number | null>(null);
  const whiteKeys = MINI_KEYS.filter((k) => !k.isBlack);
  const blackKeys = MINI_KEYS.filter((k) => k.isBlack);

  const activeName =
    activeMidi !== null ? semitoneToNoteName(activeMidi - 60 + Math.round(octave) * 12) : '---';

  return (
    <div className="nodrag nopan flex flex-col gap-1.5">
      <div className="flex items-center justify-between rounded bg-[#090c12] px-2 py-1 ring-1 ring-slate-800">
        <span className="text-[9px] font-semibold tracking-wider text-slate-400">
          PLAY (KEYS A–K)
        </span>
        <span className="font-mono-tech text-[11px] font-bold text-pink-400">{activeName}</span>
      </div>

      <div
        className="relative h-[78px] w-full select-none overflow-hidden rounded-md border border-slate-700/80 bg-[#0b0e14]"
        onPointerLeave={() => {
          if (pressedRef.current !== null) {
            onNoteOff(pressedRef.current);
            pressedRef.current = null;
          }
        }}
      >
        {/* White keys */}
        <div className="flex h-full w-full">
          {whiteKeys.map((k) => {
            const isActive = activeMidi === k.midi;
            return (
              <button
                key={k.midi}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  pressedRef.current = k.midi;
                  onNoteOn(k.midi);
                }}
                onPointerEnter={(e) => {
                  if (e.buttons === 1 && pressedRef.current !== k.midi) {
                    pressedRef.current = k.midi;
                    onNoteOn(k.midi);
                  }
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  pressedRef.current = null;
                  onNoteOff(k.midi);
                }}
                className={`relative flex flex-1 cursor-pointer flex-col items-center justify-end border-r border-slate-700/70 pb-1.5 transition-colors last:border-r-0 ${
                  isActive
                    ? 'bg-pink-500 text-slate-950 shadow-inner'
                    : 'bg-slate-200 text-slate-600 hover:bg-white'
                }`}
              >
                <span className="font-mono-tech text-[8.5px] font-bold leading-none">
                  {k.pcKey}
                </span>
              </button>
            );
          })}
        </div>

        {/* Black keys overlaid cleanly */}
        {blackKeys.map((k) => {
          const isActive = activeMidi === k.midi;
          const leftPercent = ((k.whiteIndex + 0.68) / whiteKeys.length) * 100;
          const widthPercent = (0.64 / whiteKeys.length) * 100;

          return (
            <button
              key={k.midi}
              type="button"
              style={{
                left: `${leftPercent}%`,
                width: `${widthPercent}%`,
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                pressedRef.current = k.midi;
                onNoteOn(k.midi);
              }}
              onPointerEnter={(e) => {
                if (e.buttons === 1 && pressedRef.current !== k.midi) {
                  pressedRef.current = k.midi;
                  onNoteOn(k.midi);
                }
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                pressedRef.current = null;
                onNoteOff(k.midi);
              }}
              className={`absolute top-0 z-10 flex h-[56%] cursor-pointer flex-col items-center justify-end rounded-b border border-slate-900 pb-1 shadow-md transition-colors ${
                isActive
                  ? 'bg-pink-400 text-slate-950'
                  : 'bg-[#171b24] text-slate-400 hover:bg-[#232938]'
              }`}
            >
              <span className="font-mono-tech text-[7.5px] font-bold leading-none">
                {k.pcKey}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
