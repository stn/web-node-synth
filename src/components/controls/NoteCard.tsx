import { StickyNote, X } from 'lucide-react';
import React from 'react';
import { clamp } from '../../audio/math';

export const NOTE_THEMES = [
  {
    id: 0,
    label: 'Slate',
    accent: '#94a3b8',
    bg: 'linear-gradient(180deg, #1b212d 0%, #141923 100%)',
    border: '#334155',
    titleText: '#e2e8f0',
  },
  {
    id: 1,
    label: 'Amber',
    accent: '#f59e0b',
    bg: 'linear-gradient(180deg, #251f15 0%, #181512 100%)',
    border: 'rgba(245, 158, 11, 0.42)',
    titleText: '#fde68a',
  },
  {
    id: 2,
    label: 'Cyan',
    accent: '#06b6d4',
    bg: 'linear-gradient(180deg, #12222c 0%, #101820 100%)',
    border: 'rgba(6, 182, 212, 0.42)',
    titleText: '#a5f3fc',
  },
  {
    id: 3,
    label: 'Pink',
    accent: '#ec4899',
    bg: 'linear-gradient(180deg, #271524 0%, #18111b 100%)',
    border: 'rgba(236, 72, 153, 0.42)',
    titleText: '#fbcfe8',
  },
  {
    id: 4,
    label: 'Emerald',
    accent: '#10b981',
    bg: 'linear-gradient(180deg, #11241f 0%, #0f1918 100%)',
    border: 'rgba(16, 185, 129, 0.42)',
    titleText: '#a7f3d0',
  },
] as const;

const NOTE_SIZES = [
  { id: 0, label: 'S', width: 244, rows: 3 },
  { id: 1, label: 'M', width: 308, rows: 5 },
  { id: 2, label: 'L', width: 396, rows: 8 },
] as const;

interface NoteCardProps {
  id: string;
  selected: boolean;
  title: string;
  text: string;
  colorIndex: number;
  sizeIndex: number;
  onTitleChange: (title: string) => void;
  onTextChange: (text: string) => void;
  onColorChange: (colorIndex: number) => void;
  onSizeChange: (sizeIndex: number) => void;
  onRemove: () => void;
}

export const NoteCard: React.FC<NoteCardProps> = ({
  id,
  selected,
  title,
  text,
  colorIndex,
  sizeIndex,
  onTitleChange,
  onTextChange,
  onColorChange,
  onSizeChange,
  onRemove,
}) => {
  const theme = NOTE_THEMES[clamp(Math.round(colorIndex), 0, NOTE_THEMES.length - 1)];
  const size = NOTE_SIZES[clamp(Math.round(sizeIndex), 0, NOTE_SIZES.length - 1)];

  return (
    <div
      className="xr-module-shell relative flex flex-col overflow-hidden rounded-[10px] border transition-shadow"
      style={{
        width: size.width,
        background: theme.bg,
        borderColor: theme.border,
      }}
    >
      {/* Top color bar */}
      <div className="h-[3px] w-full" style={{ backgroundColor: theme.accent }} />

      {/* Drag handle header + editable title */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-black/20 px-2.5 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <StickyNote className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accent }} />
          <input
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="ノートタイトル..."
            maxLength={80}
            className="nodrag nopan font-mono-tech min-w-0 flex-1 bg-transparent text-xs font-bold tracking-wide outline-none placeholder:text-slate-500"
            style={{ color: theme.titleText }}
          />
        </div>

        <div className="flex h-4 w-4 shrink-0 items-center justify-center">
          {selected && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemove();
              }}
              title="ノートを削除"
              className="nodrag nopan flex h-4 w-4 cursor-pointer items-center justify-center rounded text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-400"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Freeform editable note body */}
      <div className="p-2.5">
        <textarea
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          rows={size.rows}
          placeholder="パッチの説明、演奏方法、ツマミ調整のメモなどを自由に記入できます..."
          className="nodrag nopan nowheel w-full resize-none rounded-md border border-white/5 bg-black/25 px-2.5 py-2 text-xs leading-relaxed text-slate-200 placeholder-slate-500 outline-none transition focus:border-white/20"
        />
      </div>

      {/* Compact color swatches & S/M/L size switcher (shown only when selected) */}
      {selected && (
        <div className="flex items-center justify-between border-t border-white/5 bg-black/25 px-2.5 py-1.5">
          <div className="nodrag nopan flex items-center gap-1.5">
            {NOTE_THEMES.map((t) => {
              const active = t.id === theme.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  onClick={(e) => {
                    e.stopPropagation();
                    onColorChange(t.id);
                  }}
                  className={`h-3 w-3 cursor-pointer rounded-full transition-transform ${
                    active ? 'scale-125 ring-2 ring-white/80' : 'opacity-65 hover:scale-110 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: t.accent }}
                />
              );
            })}
          </div>

          <div className="nodrag nopan flex items-center gap-1">
            {NOTE_SIZES.map((s) => {
              const active = s.id === size.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSizeChange(s.id);
                  }}
                  className={`font-mono-tech cursor-pointer rounded px-1.5 py-0.5 text-[9px] font-bold transition ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'text-slate-400 hover:bg-white/10 hover:text-slate-200'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
            <span className="font-mono-tech ml-1 text-[8px] tracking-widest text-slate-500 uppercase">
              {id}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
