import { Handle, Position } from '@xyflow/react';
import React from 'react';
import type { PortDefinition, PortType } from '../../audio/types';

export const SIGNAL_COLORS: Record<PortType, { ring: string; glow: string; badge: string }> = {
  audio: {
    ring: '#f59e0b',
    glow: 'rgba(245, 158, 11, 0.5)',
    badge: 'text-amber-400',
  },
  cv: {
    ring: '#06b6d4',
    glow: 'rgba(6, 182, 212, 0.5)',
    badge: 'text-cyan-400',
  },
  gate: {
    ring: '#ec4899',
    glow: 'rgba(236, 72, 153, 0.5)',
    badge: 'text-pink-400',
  },
};

interface JackHandleProps {
  port: PortDefinition;
  connected: boolean;
}

export const JackHandle: React.FC<JackHandleProps> = ({ port, connected }) => {
  const isInput = port.direction === 'in';
  const colors = SIGNAL_COLORS[port.type];

  const socket = (
    <div
      className="relative flex h-6 w-6 items-center justify-center rounded-full transition-transform hover:scale-110"
      title={`${port.label} (${port.type.toUpperCase()} ${isInput ? 'IN' : 'OUT'})${
        port.description ? ` — ${port.description}` : ''
      }`}
    >
      {/* Metallic 3.5mm hex/ring bezel */}
      <div
        className="flex h-[20px] w-[20px] items-center justify-center rounded-full border-[1.8px] bg-[#1b2230] shadow-inner"
        style={{
          borderColor: colors.ring,
          boxShadow: connected
            ? `0 0 8px ${colors.glow}, inset 0 1px 2px rgba(0,0,0,0.9)`
            : 'inset 0 1px 2px rgba(0,0,0,0.9)',
        }}
      >
        {/* Recessed jack hole */}
        <div className="flex h-[10px] w-[10px] items-center justify-center rounded-full bg-[#07090d] ring-1 ring-slate-600/60">
          {connected && (
            <div
              className="h-[5px] w-[5px] rounded-full"
              style={{ backgroundColor: colors.ring }}
            />
          )}
        </div>
      </div>

      {/* Centered 4px Handle for exact plug center alignment, with 26px hit area via ::after */}
      <Handle
        type={isInput ? 'target' : 'source'}
        position={isInput ? Position.Left : Position.Right}
        id={port.id}
        className="xr-jack-handle"
      />
    </div>
  );

  return (
    <div
      className={`flex items-center gap-1.5 ${
        isInput ? 'justify-start' : 'justify-end'
      }`}
    >
      {isInput ? (
        <>
          {socket}
          <div className="flex flex-col leading-none">
            <span className="font-mono-tech text-[9.5px] font-semibold tracking-wide text-slate-200">
              {port.label}
            </span>
            <span className={`text-[7.5px] font-semibold uppercase tracking-widest ${colors.badge}`}>
              {port.type}
            </span>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-col items-end leading-none">
            <span className="font-mono-tech text-[9.5px] font-semibold tracking-wide text-slate-200">
              {port.label}
            </span>
            <span className={`text-[7.5px] font-semibold uppercase tracking-widest ${colors.badge}`}>
              {port.type}
            </span>
          </div>
          {socket}
        </>
      )}
    </div>
  );
};
