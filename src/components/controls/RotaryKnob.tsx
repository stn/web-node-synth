import React, { useRef, useState } from 'react';
import {
  clamp,
  formatParamValue,
  normalizedToParam,
  paramToNormalized,
} from '../../audio/math';
import type { ParamDefinition } from '../../audio/types';

interface RotaryKnobProps {
  param: ParamDefinition;
  value: number;
  accentColor?: string;
  size?: number;
  onChange: (nextValue: number) => void;
}

const START_ANGLE = -135;
const END_ANGLE = 135;
const SWEEP = END_ANGLE - START_ANGLE;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  if (Math.abs(endAngle - startAngle) < 0.5) return '';
  const from = Math.min(startAngle, endAngle);
  const to = Math.max(startAngle, endAngle);
  const start = polarToCartesian(cx, cy, r, to);
  const end = polarToCartesian(cx, cy, r, from);
  const largeArc = to - from <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  param,
  value,
  accentColor = '#f59e0b',
  size = 46,
  onChange,
}) => {
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ y: number; startNorm: number } | null>(null);

  const norm = paramToNormalized(value, param.min, param.max, param.curve);
  const currentAngle = START_ANGLE + norm * SWEEP;
  const cx = size / 2;
  const cy = size / 2;
  const trackR = size * 0.42;
  const bodyR = size * 0.31;

  const trackPath = describeArc(cx, cy, trackR, START_ANGLE, END_ANGLE);
  const activePath = param.bipolar
    ? describeArc(cx, cy, trackR, 0, currentAngle)
    : describeArc(cx, cy, trackR, START_ANGLE, currentAngle);

  const pointerInner = polarToCartesian(cx, cy, bodyR * 0.25, currentAngle);
  const pointerOuter = polarToCartesian(cx, cy, bodyR * 0.88, currentAngle);

  const commitNorm = (nextNorm: number) => {
    let mapped = normalizedToParam(clamp(nextNorm, 0, 1), param.min, param.max, param.curve);
    if (param.step) {
      mapped = Math.round(mapped / param.step) * param.step;
      mapped = clamp(mapped, param.min, param.max);
    }
    onChange(mapped);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = { y: e.clientY, startNorm: norm };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    e.stopPropagation();
    const dy = dragStartRef.current.y - e.clientY;
    const sensitivity = e.shiftKey ? 520 : 155;
    const nextNorm = clamp(dragStartRef.current.startNorm + dy / sensitivity, 0, 1);
    commitNorm(nextNorm);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current) {
      e.stopPropagation();
      dragStartRef.current = null;
      setDragging(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    onChange(param.defaultValue);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const step = e.shiftKey ? 0.008 : 0.03;
    const delta = e.deltaY < 0 ? step : -step;
    commitNorm(norm + delta);
  };

  return (
    <div
      className="nodrag nopan flex flex-col items-center gap-0.5 select-none"
      title={`${param.label}: 上下ドラッグで調整 (Shift: 微調整 / ダブルクリック: リセット)`}
    >
      <span className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
        {param.label}
      </span>

      <div
        role="slider"
        aria-label={param.label}
        aria-valuemin={param.min}
        aria-valuemax={param.max}
        aria-valuenow={Number(value.toFixed(3))}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        className={`relative cursor-ns-resize rounded-full transition-transform ${
          dragging ? 'scale-105' : 'hover:scale-[1.03]'
        }`}
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
          {/* Background track arc */}
          <path
            d={trackPath}
            fill="none"
            stroke="#273042"
            strokeWidth={3.2}
            strokeLinecap="round"
          />

          {/* Active illuminated arc */}
          {activePath && (
            <path
              d={activePath}
              fill="none"
              stroke={accentColor}
              strokeWidth={3.2}
              strokeLinecap="round"
              style={{
                filter: dragging ? `drop-shadow(0 0 4px ${accentColor})` : undefined,
              }}
            />
          )}

          {/* Knurled aluminum rotary cap */}
          <circle
            cx={cx}
            cy={cy}
            r={bodyR}
            fill="#1e2432"
            stroke={dragging ? accentColor : '#3b465e'}
            strokeWidth={1.3}
          />
          <circle
            cx={cx}
            cy={cy}
            r={bodyR * 0.78}
            fill="#141923"
          />

          {/* Indicator notch */}
          <line
            x1={pointerInner.x}
            y1={pointerInner.y}
            x2={pointerOuter.x}
            y2={pointerOuter.y}
            stroke={dragging ? '#ffffff' : accentColor}
            strokeWidth={2.1}
            strokeLinecap="round"
          />
        </svg>
      </div>

      <span className="font-mono-tech text-[9.5px] leading-tight text-slate-300">
        {formatParamValue(value, param.unit, param.options)}
      </span>
    </div>
  );
};
