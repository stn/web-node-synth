import { Plus, Search } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { ModuleCategory, ModuleType } from '../../audio/types';
import { CATEGORY_META, MODULE_LIST } from '../../registry/moduleRegistry';
import { usePatchStore } from '../../store/usePatchStore';

const CATEGORY_ORDER: ModuleCategory[] = ['source', 'control', 'shaper', 'fx', 'monitor', 'output'];

export const ModulePalette: React.FC = () => {
  const [query, setQuery] = useState('');
  const addModule = usePatchStore((s) => s.addModule);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? MODULE_LIST.filter(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.shortName.toLowerCase().includes(q) ||
            m.description.toLowerCase().includes(q) ||
            m.category.toLowerCase().includes(q),
        )
      : MODULE_LIST;

    return CATEGORY_ORDER.map((cat) => ({
      category: cat,
      meta: CATEGORY_META[cat],
      items: filtered.filter((m) => m.category === cat),
    })).filter((g) => g.items.length > 0);
  }, [query]);

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, type: ModuleType) => {
    e.dataTransfer.setData('application/web-node-synth-module', type);
    e.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside className="z-10 flex h-full w-64 shrink-0 flex-col border-r border-slate-800/90 bg-[#0f131b]">
      {/* Search Box */}
      <div className="border-b border-slate-800/90 p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-mono-tech text-[11px] font-bold tracking-widest text-slate-300 uppercase">
            MODULES
          </h2>
          <span className="text-[10px] text-slate-500">クリック / ドラッグ追加</span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="VCO, VCF, Delay..."
            className="w-full rounded-md border border-slate-700/80 bg-[#161b26] py-1.5 pr-2.5 pl-8 text-xs text-slate-100 placeholder-slate-500 outline-none transition focus:border-amber-500/70"
          />
        </div>
      </div>

      {/* Categorized Module Cards */}
      <div className="flex-1 overflow-y-auto p-3">
        <div className="flex flex-col gap-4">
          {grouped.map((group) => (
            <div key={group.category} className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: group.meta.accent }}
                />
                <span className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                  {group.meta.label}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                {group.items.map((mod) => (
                  <div
                    key={mod.type}
                    draggable
                    onDragStart={(e) => handleDragStart(e, mod.type)}
                    onClick={() => addModule(mod.type)}
                    className="group flex cursor-grab flex-col gap-0.5 rounded-lg border border-slate-800/90 bg-[#151a24] p-2 transition hover:border-slate-600 hover:bg-[#1a202d] active:cursor-grabbing"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-0.5 rounded-full"
                          style={{ backgroundColor: group.meta.accent }}
                        />
                        <span className="font-mono-tech text-xs font-bold text-slate-100">
                          {mod.name}
                        </span>
                      </div>
                      <Plus className="h-3.5 w-3.5 text-slate-500 transition group-hover:text-amber-400" />
                    </div>
                    <p className="line-clamp-2 text-[10.5px] leading-snug text-slate-400">
                      {mod.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {grouped.length === 0 && (
            <p className="py-6 text-center text-xs text-slate-500">
              一致するモジュールがありません
            </p>
          )}
        </div>
      </div>

      {/* Signal Color Legend */}
      <div className="border-t border-slate-800/90 bg-[#0b0e14] p-3">
        <div className="mb-1.5 text-[9.5px] font-bold tracking-widest text-slate-500 uppercase">
          SIGNAL LEGEND
        </div>
        <div className="flex items-center justify-between text-[10.5px]">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500 shadow-[0_0_6px_#f59e0b]" />
            <span className="font-mono-tech text-slate-300">Audio</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-cyan-500 shadow-[0_0_6px_#06b6d4]" />
            <span className="font-mono-tech text-slate-300">CV</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-pink-500 shadow-[0_0_6px_#ec4899]" />
            <span className="font-mono-tech text-slate-300">Gate</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
