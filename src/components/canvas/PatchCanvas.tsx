import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MiniMap,
  ReactFlow,
  useReactFlow,
} from '@xyflow/react';
import { AlertCircle, FileJson } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import type { ModuleType, PatchModuleData } from '../../audio/types';
import { STARTER_PATCHES } from '../../presets/starterPatches';
import { CATEGORY_META, MODULE_REGISTRY } from '../../registry/moduleRegistry';
import { usePatchStore } from '../../store/usePatchStore';
import { PC_KEY_TO_MIDI } from '../controls/MiniKeyboard';
import { ModuleNode } from './ModuleNode';
import { PatchCableEdge } from './PatchCableEdge';

const NODE_TYPES = {
  modular: ModuleNode,
};

const EDGE_TYPES = {
  patchCable: PatchCableEdge,
};

export const PatchCanvas: React.FC = () => {
  const { screenToFlowPosition, fitView } = useReactFlow();
  const [draggingJsonFile, setDraggingJsonFile] = useState(false);

  const nodes = usePatchStore((s) => s.nodes);
  const edges = usePatchStore((s) => s.edges);
  const onNodesChange = usePatchStore((s) => s.onNodesChange);
  const onEdgesChange = usePatchStore((s) => s.onEdgesChange);
  const onConnect = usePatchStore((s) => s.onConnect);
  const addModule = usePatchStore((s) => s.addModule);
  const importPatchJson = usePatchStore((s) => s.importPatchJson);
  const showToast = usePatchStore((s) => s.showToast);
  const activePresetId = usePatchStore((s) => s.activePresetId);
  const audioRunning = usePatchStore((s) => s.audioRunning);
  const toastMessage = usePatchStore((s) => s.toastMessage);
  const activePreset = STARTER_PATCHES.find((p) => p.id === activePresetId);
  const pcKeyboardEnabled = usePatchStore((s) => s.pcKeyboardEnabled);
  const noteOn = usePatchStore((s) => s.noteOn);
  const noteOff = usePatchStore((s) => s.noteOff);
  const undo = usePatchStore((s) => s.undo);
  const redo = usePatchStore((s) => s.redo);

  // Global keyboard shortcuts: Undo/Redo & PC musical keyboard playing (A W S E D F T G Y H U J K)
  useEffect(() => {
    const downKeys = new Set<string>();

    const isEditableTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;

      // Undo / Redo
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if (!pcKeyboardEnabled || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      const midi = PC_KEY_TO_MIDI[key];
      if (midi === undefined || downKeys.has(key)) return;

      const keyboardNodes = usePatchStore
        .getState()
        .nodes.filter((n) => n.data.moduleType === 'keyboard');
      if (keyboardNodes.length === 0) return;

      downKeys.add(key);
      for (const kn of keyboardNodes) {
        noteOn(kn.id, midi);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (!downKeys.has(key)) return;
      downKeys.delete(key);

      const midi = PC_KEY_TO_MIDI[key];
      if (midi === undefined) return;

      const keyboardNodes = usePatchStore
        .getState()
        .nodes.filter((n) => n.data.moduleType === 'keyboard');
      for (const kn of keyboardNodes) {
        noteOff(kn.id, midi);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [pcKeyboardEnabled, noteOn, noteOff, undo, redo]);

  const handleDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const hasFiles = Array.from(event.dataTransfer.types).includes('Files');
    event.dataTransfer.dropEffect = hasFiles ? 'copy' : 'move';
    if (hasFiles) {
      setDraggingJsonFile(true);
    }
  }, []);

  const handleDragLeave = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as globalThis.Node | null)) {
      setDraggingJsonFile(false);
    }
  }, []);

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDraggingJsonFile(false);

      // 1. Dropped JSON patch file from OS explorer
      const file = event.dataTransfer.files?.[0];
      if (file) {
        if (!file.name.toLowerCase().endsWith('.json') && file.type !== 'application/json') {
          showToast('JSON パッチファイル (.json) をドロップしてください。');
          return;
        }
        void file
          .text()
          .then((text) => {
            const baseName = file.name.replace(/(\.(wns|xrdata))?\.json$/i, '') || 'Imported Patch';
            const res = importPatchJson(text, baseName);
            if (res.ok) {
              window.setTimeout(() => {
                void fitView({ padding: 0.14, duration: 350 });
              }, 30);
            }
          })
          .catch(() => {
            showToast('ファイルの読み込みに失敗しました。');
          });
        return;
      }

      // 2. Dropped module card from ModulePalette
      const moduleType = event.dataTransfer.getData('application/web-node-synth-module') as ModuleType;
      if (!moduleType || !MODULE_REGISTRY[moduleType]) return;

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      addModule(moduleType, {
        x: Math.round(position.x - MODULE_REGISTRY[moduleType].width / 2),
        y: Math.round(position.y - 30),
      });
    },
    [screenToFlowPosition, addModule, importPatchJson, showToast, fitView],
  );

  return (
    <div
      className="relative h-full w-full flex-1 overflow-hidden"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        connectionMode={ConnectionMode.Strict}
        fitView
        fitViewOptions={{ padding: 0.14 }}
        minZoom={0.3}
        maxZoom={1.8}
        snapToGrid
        snapGrid={[12, 12]}
        deleteKeyCode={['Backspace', 'Delete']}
        connectionLineStyle={{
          stroke: '#f59e0b',
          strokeWidth: 3,
          strokeDasharray: '6 4',
        }}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1.2}
          color="#232a38"
        />
        <Controls showInteractive={false} />
        <MiniMap
          pannable
          zoomable
          nodeColor={(node) => {
            const d = node.data as PatchModuleData | undefined;
            if (!d) return '#475569';
            const def = MODULE_REGISTRY[d.moduleType];
            return CATEGORY_META[def.category].accent;
          }}
          maskColor="rgba(11, 13, 17, 0.72)"
        />
      </ReactFlow>

      {/* Drag-and-drop JSON file overlay */}
      {draggingJsonFile && (
        <div className="pointer-events-none absolute inset-3 z-30 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-cyan-400/80 bg-[#0b0e16]/85 backdrop-blur-sm">
          <FileJson className="h-10 w-10 text-cyan-400" />
          <p className="font-mono-tech text-sm font-bold text-cyan-200">
            JSON パッチファイルをドロップして読み込み
          </p>
        </div>
      )}

      {/* Active preset guide HUD */}
      {activePreset && (
        <div className="pointer-events-none absolute top-3 left-3 z-10 max-w-md rounded-lg border border-slate-800/90 bg-[#121620]/90 px-3 py-2 shadow-lg backdrop-blur">
          <div className="flex items-center gap-2">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                audioRunning ? 'bg-emerald-400 shadow-[0_0_6px_#10b981]' : 'bg-amber-400'
              }`}
            />
            <span className="font-mono-tech text-[11px] font-bold text-slate-100">
              {activePreset.name}
            </span>
            {!audioRunning && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-300">
                上の AUDIO POWER で発音
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[10.5px] leading-snug text-slate-400">
            {activePreset.description}
          </p>
        </div>
      )}

      {/* Bottom hint strip */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full border border-slate-800/90 bg-[#121620]/90 px-3.5 py-1 text-[11px] text-slate-400 shadow-lg backdrop-blur">
        <span className="text-slate-200">端子ドラッグ</span>で接続 ・{' '}
        <span className="text-slate-200">ツマミ上下ドラッグ</span>（Shift: 微調整 / ダブルクリック: 初期化）・{' '}
        <span className="text-slate-200">Ctrl+S / O</span>でJSON保存・読込
      </div>

      {/* Transient toast notifications */}
      {toastMessage && (
        <div className="pointer-events-none absolute top-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-500/40 bg-[#171c27]/95 px-4 py-2 text-xs font-medium text-amber-200 shadow-2xl backdrop-blur">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
