import {
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from '@xyflow/react';
import { create } from 'zustand';
import { audioEngine } from '../audio/AudioEngine';
import { validateConnection } from '../audio/graphValidation';
import {
  buildPatchFilename,
  parseAndValidatePatchJson,
  serializePatchToJson,
} from '../audio/patchSerialization';
import type {
  ModuleType,
  PatchEdgeData,
  PatchModuleData,
  PortType,
  SerializedEdge,
  SerializedNode,
} from '../audio/types';
import { STARTER_PATCHES } from '../presets/starterPatches';
import { getDefaultParams, MODULE_REGISTRY } from '../registry/moduleRegistry';

export type SynthNode = Node<PatchModuleData>;
export type SynthEdge = Edge<PatchEdgeData>;

interface HistorySnapshot {
  nodes: SynthNode[];
  edges: SynthEdge[];
  patchName: string;
}

const AUTOSAVE_STORAGE_KEY = 'web-node-synth:autosave:v1';
const LEGACY_AUTOSAVE_STORAGE_KEY = 'xr-data:autosave:v1';

function serializeNodes(nodes: SynthNode[]): SerializedNode[] {
  return nodes.map((n) => ({
    id: n.id,
    type: n.data.moduleType,
    position: { x: n.position.x, y: n.position.y },
    params: { ...n.data.params },
    ...(n.data.title !== undefined ? { title: n.data.title } : {}),
    ...(n.data.text !== undefined ? { text: n.data.text } : {}),
  }));
}

function serializeEdges(edges: SynthEdge[]): SerializedEdge[] {
  return edges
    .filter((e) => Boolean(e.sourceHandle && e.targetHandle))
    .map((e) => ({
      id: e.id,
      source: e.source,
      sourceHandle: e.sourceHandle!,
      target: e.target,
      targetHandle: e.targetHandle!,
    }));
}

function hydrateSerializedPatch(
  rawNodes: SerializedNode[],
  rawEdges: SerializedEdge[],
): { nodes: SynthNode[]; edges: SynthEdge[] } {
  const nodes: SynthNode[] = rawNodes.map((n) => ({
    id: n.id,
    type: 'modular',
    position: { ...n.position },
    data: {
      moduleType: n.type,
      params: { ...getDefaultParams(n.type), ...n.params },
      ...(n.title !== undefined ? { title: n.title } : {}),
      ...(n.text !== undefined ? { text: n.text } : {}),
    },
  }));

  const nodeTypeMap = new Map<string, ModuleType>();
  for (const n of rawNodes) {
    nodeTypeMap.set(n.id, n.type);
  }

  const edges: SynthEdge[] = rawEdges.map((e) => {
    const srcType = nodeTypeMap.get(e.source);
    const srcPort = srcType
      ? MODULE_REGISTRY[srcType].outputs.find((p) => p.id === e.sourceHandle)
      : undefined;
    const signalType: PortType = srcPort?.type ?? 'audio';
    return {
      id: e.id,
      source: e.source,
      sourceHandle: e.sourceHandle,
      target: e.target,
      targetHandle: e.targetHandle,
      type: 'patchCable',
      data: { signalType },
    };
  });

  return { nodes, edges };
}

function cloneSnapshot(nodes: SynthNode[], edges: SynthEdge[], patchName: string): HistorySnapshot {
  return {
    patchName,
    nodes: nodes.map((n) => ({
      ...n,
      position: { ...n.position },
      data: { ...n.data, params: { ...n.data.params } },
    })),
    edges: edges.map((e) => ({
      ...e,
      data: e.data ? { ...e.data } : { signalType: 'audio' },
    })),
  };
}

function loadInitialState(): {
  nodes: SynthNode[];
  edges: SynthEdge[];
  activePresetId: string;
  patchName: string;
  masterVolume: number;
} {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    try {
      const saved =
        window.localStorage.getItem(AUTOSAVE_STORAGE_KEY) ??
        window.localStorage.getItem(LEGACY_AUTOSAVE_STORAGE_KEY);
      if (saved) {
        const parsed = parseAndValidatePatchJson(saved, 'Saved Patch');
        if (parsed.ok && parsed.patch.nodes.length > 0) {
          const hydrated = hydrateSerializedPatch(parsed.patch.nodes, parsed.patch.edges);
          const matchingPreset = STARTER_PATCHES.find((p) => p.name === parsed.patch.name);
          return {
            nodes: hydrated.nodes,
            edges: hydrated.edges,
            activePresetId: matchingPreset ? matchingPreset.id : '',
            patchName: parsed.patch.name,
            masterVolume: parsed.patch.masterVolume ?? 0.85,
          };
        }
      }
    } catch {
      // Fall back cleanly to default starter patch
    }
  }

  const defaultPatch = STARTER_PATCHES[0];
  const hydrated = hydrateSerializedPatch(defaultPatch.nodes, defaultPatch.edges);
  return {
    nodes: hydrated.nodes,
    edges: hydrated.edges,
    activePresetId: defaultPatch.id,
    patchName: defaultPatch.name,
    masterVolume: 0.85,
  };
}

let toastTimer: number | null = null;
let autosaveTimer: number | null = null;

function scheduleAutosave(nodes: SynthNode[], edges: SynthEdge[], patchName: string, masterVolume: number): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  if (autosaveTimer !== null) {
    window.clearTimeout(autosaveTimer);
  }
  autosaveTimer = window.setTimeout(() => {
    try {
      const json = serializePatchToJson(serializeNodes(nodes), serializeEdges(edges), {
        name: patchName,
        masterVolume,
      });
      window.localStorage.setItem(AUTOSAVE_STORAGE_KEY, json);
    } catch {
      // Ignore storage quota errors
    }
    autosaveTimer = null;
  }, 350);
}

interface PatchState {
  nodes: SynthNode[];
  edges: SynthEdge[];
  activePresetId: string;
  patchName: string;
  audioRunning: boolean;
  audioError: string | null;
  masterVolume: number;
  toastMessage: string | null;
  pcKeyboardEnabled: boolean;
  activeNotes: Record<string, number | null>;
  past: HistorySnapshot[];
  future: HistorySnapshot[];

  toggleAudio: () => Promise<void>;
  ensureAudioRunning: () => Promise<void>;
  setMasterVolume: (value: number) => void;
  setPatchName: (name: string) => void;
  setPcKeyboardEnabled: (enabled: boolean) => void;
  showToast: (message: string) => void;

  onNodesChange: (changes: NodeChange<SynthNode>[]) => void;
  onEdgesChange: (changes: EdgeChange<SynthEdge>[]) => void;
  onConnect: (connection: Connection) => void;

  addModule: (type: ModuleType, position?: { x: number; y: number }) => string;
  removeModule: (id: string) => void;
  removeEdge: (id: string) => void;
  setModuleParam: (moduleId: string, paramName: string, value: number) => void;
  setModuleNote: (moduleId: string, fields: { title?: string; text?: string }) => void;

  exportPatchJson: () => { filename: string; json: string };
  downloadPatchJson: () => void;
  importPatchJson: (rawText: string, fallbackName?: string) => { ok: boolean; error?: string };

  loadPreset: (presetId: string) => void;
  clearPatch: () => void;
  undo: () => void;
  redo: () => void;

  noteOn: (moduleId: string, baseMidiNote: number) => void;
  noteOff: (moduleId: string, baseMidiNote?: number) => void;
  triggerClock: (moduleId: string) => void;
  triggerDrum: (moduleId: string) => void;
  stepSequencer: (moduleId: string) => void;
  resetSequencer: (moduleId: string) => void;
  randomizeSequencer: (moduleId: string) => void;
  setAdsrManualGate: (moduleId: string, active: boolean) => void;
}

const initialState = loadInitialState();

export const usePatchStore = create<PatchState>((set, get) => {
  const pushHistory = () => {
    const { nodes, edges, patchName, past } = get();
    const nextPast = [...past.slice(-29), cloneSnapshot(nodes, edges, patchName)];
    set({ past: nextPast, future: [] });
  };

  const persistCurrent = () => {
    const { nodes, edges, patchName, masterVolume } = get();
    scheduleAutosave(nodes, edges, patchName, masterVolume);
  };

  return {
    nodes: initialState.nodes,
    edges: initialState.edges,
    activePresetId: initialState.activePresetId,
    patchName: initialState.patchName,
    audioRunning: false,
    audioError: null,
    masterVolume: initialState.masterVolume,
    toastMessage: null,
    pcKeyboardEnabled: true,
    activeNotes: {},
    past: [],
    future: [],

    showToast: (message: string) => {
      if (toastTimer !== null) {
        window.clearTimeout(toastTimer);
      }
      set({ toastMessage: message });
      toastTimer = window.setTimeout(() => {
        set({ toastMessage: null });
        toastTimer = null;
      }, 3600);
    },

    toggleAudio: async () => {
      const { audioRunning, nodes, edges, masterVolume } = get();
      try {
        if (audioRunning) {
          await audioEngine.stop();
          set({ audioRunning: false, audioError: null });
        } else {
          audioEngine.setGlobalMasterVolume(masterVolume);
          await audioEngine.start(serializeNodes(nodes), serializeEdges(edges));
          set({ audioRunning: true, audioError: null });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'オーディオの初期化に失敗しました。';
        set({ audioRunning: false, audioError: msg });
        get().showToast(msg);
      }
    },

    ensureAudioRunning: async () => {
      if (get().audioRunning) return;
      await get().toggleAudio();
    },

    setMasterVolume: (value: number) => {
      set({ masterVolume: value });
      audioEngine.setGlobalMasterVolume(value);
      persistCurrent();
    },

    setPatchName: (name: string) => {
      set({ patchName: name, activePresetId: '' });
      persistCurrent();
    },

    setPcKeyboardEnabled: (enabled: boolean) => {
      set({ pcKeyboardEnabled: enabled });
    },

    onNodesChange: (changes) => {
      const hasRemoval = changes.some((c) => c.type === 'remove');
      if (hasRemoval) {
        pushHistory();
      }

      const prevNodes = get().nodes;
      const nextNodes = applyNodeChanges(changes, prevNodes);
      const nextIds = new Set(nextNodes.map((n) => n.id));
      const removedNodeIds = prevNodes.filter((n) => !nextIds.has(n.id)).map((n) => n.id);

      let nextEdges = get().edges;
      if (removedNodeIds.length > 0) {
        const removedSet = new Set(removedNodeIds);
        nextEdges = nextEdges.filter((e) => !removedSet.has(e.source) && !removedSet.has(e.target));
        for (const id of removedNodeIds) {
          audioEngine.removeModule(id);
        }
      }

      set({ nodes: nextNodes, edges: nextEdges });
      if (hasRemoval || changes.some((c) => c.type === 'position' && c.dragging === false)) {
        persistCurrent();
      }
    },

    onEdgesChange: (changes) => {
      const removedIds: string[] = [];
      for (const c of changes) {
        if (c.type === 'remove') {
          removedIds.push(c.id);
        }
      }
      if (removedIds.length > 0) {
        pushHistory();
        for (const id of removedIds) {
          audioEngine.disconnectEdge(id);
        }
      }
      set({ edges: applyEdgeChanges(changes, get().edges) });
      if (removedIds.length > 0) {
        persistCurrent();
      }
    },

    onConnect: (connection) => {
      if (!connection.source || !connection.target || !connection.sourceHandle || !connection.targetHandle) {
        return;
      }

      const { nodes, edges } = get();
      const validation = validateConnection(
        {
          source: connection.source,
          sourceHandle: connection.sourceHandle,
          target: connection.target,
          targetHandle: connection.targetHandle,
        },
        nodes.map((n) => ({ id: n.id, moduleType: n.data.moduleType })),
        edges
          .filter((e) => e.sourceHandle && e.targetHandle)
          .map((e) => ({
            source: e.source,
            sourceHandle: e.sourceHandle!,
            target: e.target,
            targetHandle: e.targetHandle!,
          })),
      );

      if (!validation.valid) {
        if (validation.reason) {
          get().showToast(validation.reason);
        }
        return;
      }

      pushHistory();
      const edgeId = `cable-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const newEdge: SynthEdge = {
        id: edgeId,
        source: connection.source,
        sourceHandle: connection.sourceHandle,
        target: connection.target,
        targetHandle: connection.targetHandle,
        type: 'patchCable',
        data: { signalType: validation.signalType ?? 'audio' },
      };

      set({ edges: [...edges, newEdge] });
      audioEngine.connectEdge({
        id: edgeId,
        source: connection.source,
        sourceHandle: connection.sourceHandle,
        target: connection.target,
        targetHandle: connection.targetHandle,
      });
      persistCurrent();
    },

    addModule: (type, position) => {
      pushHistory();
      const existing = get().nodes;
      let counter = 1;
      while (existing.some((n) => n.id === `${type}-${counter}`)) {
        counter++;
      }
      const id = `${type}-${counter}`;
      const params = getDefaultParams(type);

      const pos = position ?? {
        x: 160 + ((existing.length * 44) % 440),
        y: 110 + ((existing.length * 36) % 280),
      };

      const newNode: SynthNode = {
        id,
        type: 'modular',
        position: pos,
        data: {
          moduleType: type,
          params,
          ...(type === 'note' ? { title: 'Patch Note', text: '' } : {}),
        },
      };

      set({ nodes: [...existing, newNode] });
      audioEngine.addModule(id, type, params);
      persistCurrent();
      return id;
    },

    removeModule: (id) => {
      pushHistory();
      audioEngine.removeModule(id);
      set((state) => ({
        nodes: state.nodes.filter((n) => n.id !== id),
        edges: state.edges.filter((e) => e.source !== id && e.target !== id),
      }));
      persistCurrent();
    },

    removeEdge: (id) => {
      pushHistory();
      audioEngine.disconnectEdge(id);
      set((state) => ({
        edges: state.edges.filter((e) => e.id !== id),
      }));
      persistCurrent();
    },

    setModuleParam: (moduleId, paramName, value) => {
      audioEngine.setParam(moduleId, paramName, value);
      set((state) => ({
        nodes: state.nodes.map((n) => {
          if (n.id !== moduleId) return n;
          return {
            ...n,
            data: {
              ...n.data,
              params: {
                ...n.data.params,
                [paramName]: value,
              },
            },
          };
        }),
      }));
      persistCurrent();
    },

    setModuleNote: (moduleId, fields) => {
      set((state) => ({
        nodes: state.nodes.map((n) => {
          if (n.id !== moduleId) return n;
          return {
            ...n,
            data: {
              ...n.data,
              ...(fields.title !== undefined ? { title: fields.title } : {}),
              ...(fields.text !== undefined ? { text: fields.text } : {}),
            },
          };
        }),
      }));
      persistCurrent();
    },

    exportPatchJson: () => {
      const { nodes, edges, patchName, masterVolume } = get();
      const json = serializePatchToJson(serializeNodes(nodes), serializeEdges(edges), {
        name: patchName,
        masterVolume,
      });
      const filename = buildPatchFilename(patchName);
      return { filename, json };
    },

    downloadPatchJson: () => {
      const { filename, json } = get().exportPatchJson();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      get().showToast(`パッチを「${filename}」として保存しました`);
    },

    importPatchJson: (rawText, fallbackName) => {
      const result = parseAndValidatePatchJson(rawText, fallbackName ?? 'Imported Patch');
      if (!result.ok) {
        get().showToast(result.error);
        return { ok: false, error: result.error };
      }

      pushHistory();
      const { patch, warnings } = result;
      const hydrated = hydrateSerializedPatch(patch.nodes, patch.edges);
      const nextMasterVol = patch.masterVolume ?? get().masterVolume;

      set({
        nodes: hydrated.nodes,
        edges: hydrated.edges,
        patchName: patch.name,
        activePresetId: '',
        masterVolume: nextMasterVol,
        activeNotes: {},
      });

      audioEngine.setGlobalMasterVolume(nextMasterVol);
      if (get().audioRunning) {
        audioEngine.syncGraph(serializeNodes(hydrated.nodes), serializeEdges(hydrated.edges));
      }
      persistCurrent();

      const warningNote =
        warnings.length > 0 ? `（無効項目 ${warnings.length} 件を自動スキップ）` : '';
      get().showToast(
        `パッチ「${patch.name}」を読み込みました（${hydrated.nodes.length} モジュール / ${hydrated.edges.length} ケーブル）${warningNote}`,
      );
      return { ok: true };
    },

    loadPreset: (presetId) => {
      const preset = STARTER_PATCHES.find((p) => p.id === presetId);
      if (!preset) return;

      pushHistory();
      const { nodes, edges } = hydrateSerializedPatch(preset.nodes, preset.edges);
      set({ nodes, edges, activePresetId: presetId, patchName: preset.name, activeNotes: {} });

      if (get().audioRunning) {
        audioEngine.syncGraph(serializeNodes(nodes), serializeEdges(edges));
      }
      persistCurrent();
      get().showToast(`プリセット「${preset.name}」を読み込みました`);
    },

    clearPatch: () => {
      pushHistory();
      const outNode: SynthNode = {
        id: 'out-1',
        type: 'modular',
        position: { x: 640, y: 200 },
        data: {
          moduleType: 'audioOut',
          params: getDefaultParams('audioOut'),
        },
      };
      set({
        nodes: [outNode],
        edges: [],
        activePresetId: '',
        patchName: 'Untitled Patch',
        activeNotes: {},
      });
      if (get().audioRunning) {
        audioEngine.syncGraph(serializeNodes([outNode]), []);
      }
      persistCurrent();
      get().showToast('キャンバスをクリアしました（Master Out を残しています）');
    },

    undo: () => {
      const { past, nodes, edges, patchName, future } = get();
      if (past.length === 0) return;

      const prev = past[past.length - 1];
      const nextPast = past.slice(0, -1);
      const nextFuture = [cloneSnapshot(nodes, edges, patchName), ...future.slice(0, 29)];

      set({
        nodes: prev.nodes,
        edges: prev.edges,
        patchName: prev.patchName,
        past: nextPast,
        future: nextFuture,
      });

      if (get().audioRunning) {
        audioEngine.syncGraph(serializeNodes(prev.nodes), serializeEdges(prev.edges));
      }
      persistCurrent();
    },

    redo: () => {
      const { past, nodes, edges, patchName, future } = get();
      if (future.length === 0) return;

      const next = future[0];
      const nextFuture = future.slice(1);
      const nextPast = [...past.slice(-29), cloneSnapshot(nodes, edges, patchName)];

      set({
        nodes: next.nodes,
        edges: next.edges,
        patchName: next.patchName,
        past: nextPast,
        future: nextFuture,
      });

      if (get().audioRunning) {
        audioEngine.syncGraph(serializeNodes(next.nodes), serializeEdges(next.edges));
      }
      persistCurrent();
    },

    noteOn: (moduleId, baseMidiNote) => {
      set((state) => ({
        activeNotes: { ...state.activeNotes, [moduleId]: baseMidiNote },
      }));
      if (!get().audioRunning) {
        void get()
          .ensureAudioRunning()
          .then(() => {
            audioEngine.keyboardNoteOn(moduleId, baseMidiNote);
          });
      } else {
        audioEngine.keyboardNoteOn(moduleId, baseMidiNote);
      }
    },

    noteOff: (moduleId, baseMidiNote) => {
      const node = get().nodes.find((n) => n.id === moduleId);
      const isHeld = (node?.data.params.hold ?? 0) >= 0.5;
      if (!isHeld) {
        set((state) => {
          const cur = state.activeNotes[moduleId];
          if (baseMidiNote !== undefined && cur !== baseMidiNote) return state;
          return { activeNotes: { ...state.activeNotes, [moduleId]: null } };
        });
      }
      audioEngine.keyboardNoteOff(moduleId, baseMidiNote);
    },

    triggerClock: (moduleId) => {
      if (!get().audioRunning) {
        void get()
          .ensureAudioRunning()
          .then(() => {
            audioEngine.clockTrigger(moduleId);
          });
      } else {
        audioEngine.clockTrigger(moduleId);
      }
    },

    triggerDrum: (moduleId) => {
      if (!get().audioRunning) {
        void get()
          .ensureAudioRunning()
          .then(() => {
            audioEngine.drumTrigger(moduleId);
          });
      } else {
        audioEngine.drumTrigger(moduleId);
      }
    },

    stepSequencer: (moduleId) => {
      if (!get().audioRunning) {
        void get()
          .ensureAudioRunning()
          .then(() => {
            audioEngine.sequencerStep(moduleId);
          });
      } else {
        audioEngine.sequencerStep(moduleId);
      }
    },

    resetSequencer: (moduleId) => {
      audioEngine.sequencerReset(moduleId);
    },

    randomizeSequencer: (moduleId) => {
      const pool = [-12, -9, -7, -5, -2, 0, 3, 5, 7, 10, 12];
      for (let i = 0; i < 8; i++) {
        const pitch = pool[Math.floor(Math.random() * pool.length)];
        const gate = i === 0 || Math.random() > 0.25 ? 1 : 0;
        get().setModuleParam(moduleId, `s${i}`, pitch);
        get().setModuleParam(moduleId, `g${i}`, gate);
      }
    },

    setAdsrManualGate: (moduleId, active) => {
      if (active && !get().audioRunning) {
        void get()
          .ensureAudioRunning()
          .then(() => {
            audioEngine.adsrManualGate(moduleId, true);
          });
      } else {
        audioEngine.adsrManualGate(moduleId, active);
      }
    },
  };
});
