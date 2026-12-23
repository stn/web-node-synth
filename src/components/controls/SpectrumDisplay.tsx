import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../../audio/AudioEngine';
import { usePatchStore } from '../../store/usePatchStore';

interface SpectrumDisplayProps {
  moduleId: string;
  peakHold: boolean;
}

const WIDTH = 240;
const HEIGHT = 104;
const BARS = 32;

export const SpectrumDisplay: React.FC<SpectrumDisplayProps> = ({ moduleId, peakHold }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const peaksRef = useRef<Float32Array>(new Float32Array(BARS));
  const audioRunning = usePatchStore((s) => s.audioRunning);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const render = () => {
      ctx.fillStyle = '#070b11';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Subtle dB horizontal lines
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
      ctx.lineWidth = 1;
      for (let y = 22; y < HEIGHT - 12; y += 22) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(WIDTH, y + 0.5);
        ctx.stroke();
      }

      const data = audioRunning ? audioEngine.getSpectrumData(moduleId) : null;
      const barAreaH = HEIGHT - 14;
      const stepW = WIDTH / BARS;

      const grad = ctx.createLinearGradient(0, barAreaH, 0, 4);
      grad.addColorStop(0, '#0284c7');
      grad.addColorStop(0.55, '#38bdf8');
      grad.addColorStop(0.85, '#f59e0b');
      grad.addColorStop(1, '#f43f5e');

      for (let b = 0; b < BARS; b++) {
        let mag = 0;
        if (data && data.length > 0) {
          // Logarithmic frequency bin mapping (~40Hz .. 16kHz)
          const minBin = 1;
          const maxBin = Math.floor(data.length * 0.72);
          const start = Math.floor(minBin * Math.pow(maxBin / minBin, b / BARS));
          const end = Math.max(
            start + 1,
            Math.floor(minBin * Math.pow(maxBin / minBin, (b + 1) / BARS)),
          );
          let maxVal = 0;
          for (let k = start; k < end && k < data.length; k++) {
            if (data[k] > maxVal) maxVal = data[k];
          }
          mag = maxVal / 255;
        }

        if (mag > peaksRef.current[b]) {
          peaksRef.current[b] = mag;
        } else {
          peaksRef.current[b] = Math.max(0, peaksRef.current[b] - 0.012);
        }

        const x = b * stepW + 1;
        const barW = Math.max(2, stepW - 2);
        const h = mag * (barAreaH - 4);
        if (h > 0.5) {
          ctx.fillStyle = grad;
          ctx.fillRect(x, barAreaH - h, barW, h);
        }

        if (peakHold && peaksRef.current[b] > 0.02) {
          const py = barAreaH - peaksRef.current[b] * (barAreaH - 4);
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(x, py - 1.5, barW, 1.5);
        }
      }

      // Frequency scale labels
      ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
      ctx.font = '8px "JetBrains Mono", monospace';
      ctx.fillText('60Hz', 4, HEIGHT - 3);
      ctx.fillText('500', 84, HEIGHT - 3);
      ctx.fillText('2k', 148, HEIGHT - 3);
      ctx.fillText('12k', 214, HEIGHT - 3);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [audioRunning, moduleId, peakHold]);

  return (
    <div className="nodrag nopan relative overflow-hidden rounded-md border border-sky-500/30 bg-[#070b11] shadow-inner">
      <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} className="block h-[104px] w-full" />
    </div>
  );
};
