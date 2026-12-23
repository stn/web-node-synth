import React from 'react';
import type { ParamDefinition } from '../../audio/types';

interface ToggleSwitchProps {
  param: ParamDefinition;
  value: number;
  accentColor?: string;
  onChange: (nextValue: number) => void;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  param,
  value,
  accentColor = '#f59e0b',
  onChange,
}) => {
  const options = param.options ?? [
    { value: 0, label: 'OFF' },
    { value: 1, label: 'ON' },
  ];

  return (
    <div className="nodrag nopan flex flex-col gap-1">
      <span className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
        {param.label}
      </span>
      <div className="flex overflow-hidden rounded-md border border-slate-700/80 bg-[#0d1118] p-0.5">
        {options.map((opt) => {
          const active = Math.round(value) === Math.round(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange(opt.value);
              }}
              className={`font-mono-tech flex-1 cursor-pointer rounded px-1.5 py-1 text-[9.5px] font-semibold transition-all ${
                active ? 'text-slate-950 shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
              style={
                active
                  ? {
                      backgroundColor: accentColor,
                      boxShadow: `0 0 10px ${accentColor}55`,
                    }
                  : undefined
              }
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
