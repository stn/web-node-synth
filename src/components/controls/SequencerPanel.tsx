import { Dices, Play, RotateCcw } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { audioEngine } from '../../audio/AudioEngine';
import { clamp, semitoneToNoteName } from '../../audio/math';
import { usePatchStore } from '../../store/usePatchStore';

interface SequencerPanelProps {
  moduleId: string;
  params: Record<string, number>;
  onParamChange: (paramName: string, value: number) => void;
}

const MIN_SEMI = -12;
const MAX_SEMI = 24;

export const SequencerPanel: React.FC<SequencerPanelProps> = ({
  moduleId,
  params,
  onParamChange,
}) => {
  const audioRunning = usePatchStore((s) => s.audioRunning);
  const stepSequencer = usePatchStore((s) => s.stepSequencer);
  const resetSequencer = usePatchStore((s) => s.resetSequencer);
  const randomizeSequencer = usePatchStore((s) => s.randomizeSequencer);

  const [activeStep, setActiveStep] = useState(0);
  const dragRef = useRef<{ index: number; startY: number; startSemi: number } | null>(null);

  const stepCount = clamp(Math.round(params.steps ?? 8), 2, 8);

  useEffect(() => {
    if (!audioRunning) {
      setActiveStep(0);
      return;
    }

    let rafId = 0;
    const tick = () => {
      setActiveStep(audioEngine.getSequencerStep(moduleId));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [audioRunning, moduleId]);

  const handleBarPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    index: number,
    currentSemi: number,
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { index, startY: e.clientY, startSemi: currentSemi };
  };

  const handleBarPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    e.stopPropagation();
    const dy = drag.startY - e.clientY;
    const deltaSemi = Math.round(dy / 5);
    const next = clamp(drag.startSemi + deltaSemi, MIN_SEMI, MAX_SEMI);
    onParamChange(`s${drag.index}`, next);
  };

  const handleBarPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      e.stopPropagation();
      dragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  return (
    <div className="nodrag nopan flex flex-col gap-2">
      {/* 8-step vertical pitch sliders + gate toggles */}
      <div className="grid grid-cols-8 gap-1 rounded-md border border-slate-800 bg-[#0b0e15] p-1.5">
        {Array.from({ length: 8 }).map((_, i) => {
          const enabled = i < stepCount;
          const isCurrent = audioRunning && enabled && activeStep === i;
          const semi = Math.round(params[`s${i}`] ?? 0);
          const gateOn = (params[`g${i}`] ?? 1) >= 0.5;
          const fillPct = ((semi - MIN_SEMI) / (MAX_SEMI - MIN_SEMI)) * 100;

          return (
            <div
              key={i}
              className={`flex flex-col items-center gap-1 transition-opacity ${
                enabled ? 'opacity-100' : 'opacity-30'
              }`}
            >
              {/* Active step LED */}
              <div
                className="h-1.5 w-3 rounded-full transition-all"
                style={{
                  backgroundColor: isCurrent ? '#ec4899' : '#1f2634',
                  boxShadow: isCurrent ? '0 0 8px #ec4899' : undefined,
                }}
              />

              {/* Draggable pitch column */}
              <div
                onPointerDown={(e) => handleBarPointerDown(e, i, semi)}
                onPointerMove={handleBarPointerMove}
                onPointerUp={handleBarPointerUp}
                onPointerCancel={handleBarPointerUp}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onParamChange(`s${i}`, 0);
                }}
                title={`Step ${i + 1}: ${semitoneToNoteName(semi)} (上下ドラッグで音程変更 / ダブルクリックで C4)`}
                className={`relative h-16 w-full cursor-ns-resize overflow-hidden rounded border ${
                  isCurrent ? 'border-pink-400/80' : 'border-slate-700/80'
                } bg-[#131823]`}
              >
                <div
                  className="absolute right-0 bottom-0 left-0 transition-colors"
                  style={{
                    height: `${clamp(fillPct, 4, 100)}%`,
                    background: gateOn
                      ? isCurrent
                        ? 'linear-gradient(180deg, #f472b6 0%, #db2777 100%)'
                        : 'linear-gradient(180deg, #22d3ee 0%, #0891b2 100%)'
                      : '#263042',
                  }}
                />
              </div>

              {/* Note readout */}
              <span className="font-mono-tech text-[8.5px] font-semibold text-slate-300">
                {semitoneToNoteName(semi)}
              </span>

              {/* Gate ON/OFF pad */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onParamChange(`g${i}`, gateOn ? 0 : 1);
                }}
                className={`font-mono-tech h-5 w-full cursor-pointer rounded text-[8.5px] font-bold transition ${
                  gateOn
                    ? 'bg-pink-500/80 text-slate-950 shadow-[0_0_6px_rgba(236,72,153,0.45)]'
                    : 'bg-slate-800/90 text-slate-500 hover:text-slate-300'
                }`}
              >
                {i + 1}
              </button>
            </div>
          );
        })}
      </div>

      {/* Transport & Randomize actions */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            stepSequencer(moduleId);
          }}
          className="font-mono-tech flex cursor-pointer items-center justify-center gap-1 rounded border border-pink-500/40 bg-pink-500/15 py-1 text-[9.5px] font-bold text-pink-300 transition hover:bg-pink-500/25"
        >
          <Play className="h-3 w-3" />
          STEP
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            resetSequencer(moduleId);
          }}
          className="font-mono-tech flex cursor-pointer items-center justify-center gap-1 rounded border border-slate-700 bg-slate-800/70 py-1 text-[9.5px] font-bold text-slate-300 transition hover:border-slate-500 hover:text-white"
        >
          <RotateCcw className="h-3 w-3" />
          RST
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            randomizeSequencer(moduleId);
          }}
          className="font-mono-tech flex cursor-pointer items-center justify-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/15 py-1 text-[9.5px] font-bold text-cyan-300 transition hover:bg-cyan-500/25"
        >
          <Dices className="h-3 w-3" />
          RND
        </button>
      </div>
    </div>
  );
};
