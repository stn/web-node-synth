import { BaseEdge, EdgeLabelRenderer, type EdgeProps } from '@xyflow/react';
import { X } from 'lucide-react';
import React, { useState } from 'react';
import type { PatchEdgeData, PortType } from '../../audio/types';
import { usePatchStore } from '../../store/usePatchStore';
import { SIGNAL_COLORS } from '../controls/JackHandle';

/**
 * Compute a realistic gravity-draped modular synth patch cable path between two jacks.
 */
function buildCatenaryCablePath(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
): { path: string; labelX: number; labelY: number } {
  const dx = tx - sx;
  const dy = ty - sy;
  const dist = Math.hypot(dx, dy);

  // Cable sags realistically under gravity proportional to span
  const sag = Math.min(135, 32 + dist * 0.22);
  const c1x = sx + Math.max(40, Math.abs(dx) * 0.25);
  const c1y = sy + sag;
  const c2x = tx - Math.max(40, Math.abs(dx) * 0.25);
  const c2y = ty + sag;

  const path = `M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${tx} ${ty}`;

  // Cubic Bezier midpoint at t = 0.5
  const labelX = 0.125 * sx + 0.375 * c1x + 0.375 * c2x + 0.125 * tx;
  const labelY = 0.125 * sy + 0.375 * c1y + 0.375 * c2y + 0.125 * ty;

  return { path, labelX, labelY };
}

export const PatchCableEdge: React.FC<EdgeProps> = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  selected,
  data,
}) => {
  const [hovered, setHovered] = useState(false);
  const audioRunning = usePatchStore((s) => s.audioRunning);
  const removeEdge = usePatchStore((s) => s.removeEdge);

  const edgeData = data as PatchEdgeData | undefined;
  const signalType: PortType = edgeData?.signalType ?? 'audio';
  const color = SIGNAL_COLORS[signalType].ring;

  const { path, labelX, labelY } = buildCatenaryCablePath(sourceX, sourceY, targetX, targetY);
  const active = hovered || Boolean(selected);

  return (
    <g
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="cursor-pointer"
    >
      {/* Soft drop shadow onto module faceplates underneath */}
      <path
        d={path}
        fill="none"
        stroke="rgba(0, 0, 0, 0.58)"
        strokeWidth={active ? 8 : 6.2}
        strokeLinecap="round"
        transform="translate(0, 5)"
        style={{ pointerEvents: 'none' }}
      />

      {/* Outer dark cable jacket */}
      <path
        d={path}
        fill="none"
        stroke="#0a0d13"
        strokeWidth={active ? 6.6 : 5.4}
        strokeLinecap="round"
        style={{ opacity: active ? 0.98 : 0.84, pointerEvents: 'none' }}
      />

      {/* Core signal-colored patch cable (compact 12px hit width so nearby knobs/jacks stay accessible) */}
      <BaseEdge
        id={id}
        path={path}
        interactionWidth={12}
        style={{
          stroke: color,
          strokeWidth: active ? 4 : 3.1,
          strokeLinecap: 'round',
          opacity: active ? 1 : 0.82,
          filter: active ? `drop-shadow(0 0 6px ${color})` : undefined,
        }}
      />

      {/* Subtle animated signal pulse overlay when audio engine is running */}
      {audioRunning && (
        <path
          d={path}
          fill="none"
          stroke="#ffffff"
          strokeWidth={1.5}
          strokeLinecap="round"
          className="xr-cable-flow"
          style={{ opacity: active ? 0.85 : 0.4, pointerEvents: 'none' }}
        />
      )}

      {/* Plug collar dots at both ends (non-blocking so stacked cables can still grab the jack) */}
      <circle
        cx={sourceX}
        cy={sourceY}
        r={3.8}
        fill={color}
        stroke="#0b0d11"
        strokeWidth={1.3}
        style={{ pointerEvents: 'none' }}
      />
      <circle
        cx={targetX}
        cy={targetY}
        r={3.8}
        fill={color}
        stroke="#0b0d11"
        strokeWidth={1.3}
        style={{ pointerEvents: 'none' }}
      />

      {/* One-click unplug pill when hovered or selected */}
      {active && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: 'all',
            }}
            className="nodrag nopan"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeEdge(id);
              }}
              title="ケーブルを抜く"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-slate-600 bg-[#141822]/95 text-slate-200 shadow-lg transition hover:scale-110 hover:border-rose-500 hover:bg-rose-500 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
};
