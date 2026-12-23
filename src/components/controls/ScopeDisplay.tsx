import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../../audio/AudioEngine';
import { usePatchStore } from '../../store/usePatchStore';

interface ScopeDisplayProps {
  moduleId: string;
  timebase: number;
  gain: number;
  freeze: boolean;
}

const WIDTH = 240;
const HEIGHT = 104;

export const ScopeDisplay: React.FC<ScopeDisplayProps> = ({
  moduleId,
  timebase,
  gain,
  freeze,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frozenBufferRef = useRef<Float32Array | null>(null);
  const audioRunning = usePatchStore((s) => s.audioRunning);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const drawGrid = () => {
      ctx.fillStyle = '#070b11';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Graticule grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 30; x < WIDTH; x += 30) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, HEIGHT);
      }
      for (let y = 26; y < HEIGHT; y += 26) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(WIDTH, y + 0.5);
      }
      ctx.stroke();

      // Center zero line
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.beginPath();
      ctx.moveTo(0, HEIGHT / 2 + 0.5);
      ctx.lineTo(WIDTH, HEIGHT / 2 + 0.5);
      ctx.stroke();
    };

    const render = () => {
      drawGrid();

      let data: Float32Array | null = null;
      if (freeze && frozenBufferRef.current) {
        data = frozenBufferRef.current;
      } else if (audioRunning) {
        const live = audioEngine.getScopeWaveform(moduleId);
        if (live) {
          data = live;
          if (!frozenBufferRef.current || frozenBufferRef.current.length !== live.length) {
            frozenBufferRef.current = new Float32Array(live);
          } else {
            frozenBufferRef.current.set(live);
          }
        }
      }

      if (data && data.length > 64) {
        // Rising-edge zero-crossing trigger for rock-steady oscilloscope lock
        let triggerIdx = 0;
        const searchLimit = Math.floor(data.length / 2);
        for (let i = 1; i < searchLimit; i++) {
          if (data[i - 1] <= 0 && data[i] > 0) {
            triggerIdx = i;
            break;
          }
        }

        const windowSamples = Math.max(
          48,
          Math.floor((data.length - triggerIdx) / Math.max(1, timebase)),
        );

        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 7;
        ctx.beginPath();

        for (let px = 0; px < WIDTH; px++) {
          const sampleIdx = triggerIdx + Math.floor((px / WIDTH) * windowSamples);
          const v = (data[sampleIdx] ?? 0) * gain;
          const y = HEIGHT / 2 - Math.max(-1.05, Math.min(1.05, v)) * (HEIGHT * 0.44);
          if (px === 0) {
            ctx.moveTo(px, y);
          } else {
            ctx.lineTo(px, y);
          }
        }
        ctx.stroke();
        ctx.restore();
      } else {
        // Flat idle trace
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, HEIGHT / 2);
        ctx.lineTo(WIDTH, HEIGHT / 2);
        ctx.stroke();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [audioRunning, moduleId, timebase, gain, freeze]);

  return (
    <div className="nodrag nopan relative overflow-hidden rounded-md border border-sky-500/30 bg-[#070b11] shadow-inner">
      <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} className="block h-[104px] w-full" />
      <div className="pointer-events-none absolute top-1 right-1.5 font-mono-tech text-[8px] font-semibold text-sky-400/75">
        {freeze ? 'HOLD' : audioRunning ? 'TRIG' : 'IDLE'}
      </div>
    </div>
  );
};
