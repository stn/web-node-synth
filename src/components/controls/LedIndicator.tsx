import React, { useEffect, useState } from 'react';
import { audioEngine } from '../../audio/AudioEngine';
import type { MeterReading } from '../../audio/types';
import { usePatchStore } from '../../store/usePatchStore';

interface ActivityLedProps {
  moduleId: string;
  color?: string;
}

export const ActivityLed: React.FC<ActivityLedProps> = ({ moduleId, color = '#ec4899' }) => {
  const audioRunning = usePatchStore((s) => s.audioRunning);
  const [level, setLevel] = useState(0);

  useEffect(() => {
    if (!audioRunning) {
      setLevel(0);
      return;
    }

    let rafId = 0;
    const tick = () => {
      setLevel(audioEngine.getModuleActivity(moduleId));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(rafId);
  }, [audioRunning, moduleId]);

  const brightness = Math.min(1, Math.max(0, level));

  return (
    <div
      className="h-2.5 w-2.5 rounded-full border border-black/70 transition-opacity duration-75"
      style={{
        backgroundColor: brightness > 0.04 ? color : '#1f2634',
        opacity: brightness > 0.04 ? 0.35 + brightness * 0.65 : 0.8,
        boxShadow:
          brightness > 0.08 ? `0 0 ${4 + brightness * 8}px ${color}` : 'inset 0 1px 2px rgba(0,0,0,0.9)',
      }}
      title="Signal Activity LED"
    />
  );
};

interface StereoMeterProps {
  moduleId?: string;
  compact?: boolean;
}

const SEGMENTS = 12;

export const StereoMeter: React.FC<StereoMeterProps> = ({ moduleId, compact = false }) => {
  const audioRunning = usePatchStore((s) => s.audioRunning);
  const [meter, setMeter] = useState<MeterReading>({ left: 0, right: 0, clip: false });

  useEffect(() => {
    if (!audioRunning) {
      setMeter({ left: 0, right: 0, clip: false });
      return;
    }

    let rafId = 0;
    const tick = () => {
      const next = moduleId
        ? audioEngine.getAudioOutMeter(moduleId)
        : audioEngine.getMasterMeter();
      setMeter(next);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [audioRunning, moduleId]);

  const renderChannel = (label: string, val: number) => {
    // Perceived meter curve (sqrt boosts quiet signals smoothly for legible metering)
    const litCount = Math.round(Math.min(1, Math.pow(val, 0.65)) * SEGMENTS);

    return (
      <div className="flex items-center gap-1.5">
        {!compact && (
          <span className="font-mono-tech w-2.5 text-[9px] font-semibold text-slate-400">
            {label}
          </span>
        )}
        <div className="flex flex-1 items-center gap-[2px] rounded bg-[#090c11] p-1 ring-1 ring-slate-800">
          {Array.from({ length: SEGMENTS }).map((_, idx) => {
            const lit = idx < litCount;
            const segColor =
              idx >= SEGMENTS - 2
                ? '#f43f5e'
                : idx >= SEGMENTS - 4
                  ? '#f59e0b'
                  : '#10b981';
            return (
              <div
                key={idx}
                className={`${compact ? 'h-2.5 w-1.5' : 'h-2.5 flex-1'} rounded-[1.5px] transition-colors duration-75`}
                style={{
                  backgroundColor: lit ? segColor : '#1a202c',
                  boxShadow: lit ? `0 0 5px ${segColor}99` : undefined,
                }}
              />
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className={`flex flex-col ${compact ? 'gap-0.5' : 'gap-1.5'}`}>
      {renderChannel('L', meter.left)}
      {renderChannel('R', meter.right)}
    </div>
  );
};
