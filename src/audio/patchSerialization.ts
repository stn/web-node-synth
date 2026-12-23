import { MODULE_REGISTRY, getDefaultParams } from '../registry/moduleRegistry';
import { validateConnection, type GraphEdgeRef, type GraphNodeRef } from './graphValidation';
import { clamp } from './math';
import type { ModuleType, SerializedEdge, SerializedNode } from './types';

export const PATCH_APP_ID = 'web-node-synth';
export const LEGACY_PATCH_APP_IDS = new Set(['xr-data']);
export const PATCH_SCHEMA_VERSION = 1;

export interface PatchFileV1 {
  app: typeof PATCH_APP_ID;
  version: typeof PATCH_SCHEMA_VERSION;
  name: string;
  exportedAt: string;
  masterVolume?: number;
  nodes: SerializedNode[];
  edges: SerializedEdge[];
}

export type ParsePatchResult =
  | {
      ok: true;
      patch: PatchFileV1;
      warnings: string[];
    }
  | {
      ok: false;
      error: string;
    };

export function buildPatchFilename(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

  return `${slug || 'web-node-synth-patch'}.wns.json`;
}

export function serializePatchToJson(
  nodes: SerializedNode[],
  edges: SerializedEdge[],
  options: { name: string; masterVolume?: number },
): string {
  const payload: PatchFileV1 = {
    app: PATCH_APP_ID,
    version: PATCH_SCHEMA_VERSION,
    name: options.name.trim() || 'Untitled Patch',
    exportedAt: new Date().toISOString(),
    masterVolume:
      typeof options.masterVolume === 'number'
        ? Number(clamp(options.masterVolume, 0, 1).toFixed(3))
        : undefined,
    nodes: nodes.map((n) => ({
      id: n.id,
      type: n.type,
      position: {
        x: Math.round(n.position.x),
        y: Math.round(n.position.y),
      },
      params: { ...n.params },
      ...(n.title !== undefined ? { title: n.title } : {}),
      ...(n.text !== undefined ? { text: n.text } : {}),
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      sourceHandle: e.sourceHandle,
      target: e.target,
      targetHandle: e.targetHandle,
    })),
  };

  return JSON.stringify(payload, null, 2);
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidModuleType(type: unknown): type is ModuleType {
  return typeof type === 'string' && Object.prototype.hasOwnProperty.call(MODULE_REGISTRY, type);
}

/**
 * Parse, validate, and sanitize a WebNodeSynth patch JSON string.
 * Clamps out-of-range parameter values and filters invalid/zero-delay-loop cables cleanly.
 */
export function parseAndValidatePatchJson(
  rawText: string,
  fallbackName = 'Imported Patch',
): ParsePatchResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: 'JSON の構文が正しくありません。有効なパッチファイルを選択してください。',
    };
  }

  if (!isObjectRecord(parsed)) {
    return {
      ok: false,
      error: 'パッチデータの形式が不正です（JSON オブジェクトである必要があります）。',
    };
  }

  if (
    parsed.app !== undefined &&
    parsed.app !== PATCH_APP_ID &&
    !(typeof parsed.app === 'string' && LEGACY_PATCH_APP_IDS.has(parsed.app))
  ) {
    return {
      ok: false,
      error: `未対応のアプリ形式です（app: "${String(parsed.app)}"）。WebNodeSynth のパッチ JSON を指定してください。`,
    };
  }

  const version = parsed.version ?? PATCH_SCHEMA_VERSION;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return {
      ok: false,
      error: 'パッチのバージョン情報が不正です。',
    };
  }
  if (version > PATCH_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `このアプリより新しい形式（v${version}）のパッチは読み込めません。`,
    };
  }

  if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
    return {
      ok: false,
      error: 'パッチファイルに nodes / edges 配列が含まれていません。',
    };
  }

  const warnings: string[] = [];
  const validNodes: SerializedNode[] = [];
  const seenNodeIds = new Set<string>();

  for (let i = 0; i < parsed.nodes.length; i++) {
    const rawNode = parsed.nodes[i];
    if (!isObjectRecord(rawNode)) {
      warnings.push(`ノード #${i + 1} の形式が不正なためスキップしました。`);
      continue;
    }

    const id = typeof rawNode.id === 'string' ? rawNode.id.trim() : '';
    if (!id) {
      warnings.push(`ID が空のノード #${i + 1} をスキップしました。`);
      continue;
    }
    if (seenNodeIds.has(id)) {
      warnings.push(`重複ノード ID "${id}" をスキップしました。`);
      continue;
    }

    if (!isValidModuleType(rawNode.type)) {
      warnings.push(`未知のモジュール種別 "${String(rawNode.type)}" (${id}) をスキップしました。`);
      continue;
    }

    const def = MODULE_REGISTRY[rawNode.type];
    const defaults = getDefaultParams(rawNode.type);
    const rawPos = isObjectRecord(rawNode.position) ? rawNode.position : {};
    const posX = typeof rawPos.x === 'number' && Number.isFinite(rawPos.x) ? rawPos.x : 120 + i * 40;
    const posY = typeof rawPos.y === 'number' && Number.isFinite(rawPos.y) ? rawPos.y : 120 + i * 30;

    const sanitizedParams: Record<string, number> = { ...defaults };
    if (isObjectRecord(rawNode.params)) {
      for (const paramDef of def.params) {
        const rawVal = rawNode.params[paramDef.id];
        if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
          sanitizedParams[paramDef.id] = clamp(rawVal, paramDef.min, paramDef.max);
        }
      }
    }

    const title =
      typeof rawNode.title === 'string' ? rawNode.title.slice(0, 120) : undefined;
    const text =
      typeof rawNode.text === 'string' ? rawNode.text.slice(0, 4000) : undefined;

    seenNodeIds.add(id);
    validNodes.push({
      id,
      type: rawNode.type,
      position: { x: posX, y: posY },
      params: sanitizedParams,
      ...(title !== undefined ? { title } : {}),
      ...(text !== undefined ? { text } : {}),
    });
  }

  if (parsed.nodes.length > 0 && validNodes.length === 0) {
    return {
      ok: false,
      error: '有効なモジュールが 1 つも見つかりませんでした。',
    };
  }

  const nodeRefs: GraphNodeRef[] = validNodes.map((n) => ({ id: n.id, moduleType: n.type }));
  const appliedEdgeRefs: GraphEdgeRef[] = [];
  const validEdges: SerializedEdge[] = [];
  const seenEdgeIds = new Set<string>();

  for (let i = 0; i < parsed.edges.length; i++) {
    const rawEdge = parsed.edges[i];
    if (!isObjectRecord(rawEdge)) {
      warnings.push(`ケーブル #${i + 1} の形式が不正なためスキップしました。`);
      continue;
    }

    const source = typeof rawEdge.source === 'string' ? rawEdge.source : '';
    const sourceHandle = typeof rawEdge.sourceHandle === 'string' ? rawEdge.sourceHandle : '';
    const target = typeof rawEdge.target === 'string' ? rawEdge.target : '';
    const targetHandle = typeof rawEdge.targetHandle === 'string' ? rawEdge.targetHandle : '';

    const check = validateConnection(
      { source, sourceHandle, target, targetHandle },
      nodeRefs,
      appliedEdgeRefs,
    );

    if (!check.valid) {
      warnings.push(`無効なケーブル (${source}.${sourceHandle} → ${target}.${targetHandle}) をスキップしました。`);
      continue;
    }

    let id = typeof rawEdge.id === 'string' && rawEdge.id.trim() ? rawEdge.id.trim() : `cable-imp-${i}`;
    while (seenEdgeIds.has(id)) {
      id = `${id}-${i}`;
    }
    seenEdgeIds.add(id);

    appliedEdgeRefs.push({ source, sourceHandle, target, targetHandle });
    validEdges.push({
      id,
      source,
      sourceHandle,
      target,
      targetHandle,
    });
  }

  const name =
    typeof parsed.name === 'string' && parsed.name.trim()
      ? parsed.name.trim().slice(0, 64)
      : fallbackName;

  const masterVolume =
    typeof parsed.masterVolume === 'number' && Number.isFinite(parsed.masterVolume)
      ? clamp(parsed.masterVolume, 0, 1)
      : undefined;

  return {
    ok: true,
    patch: {
      app: PATCH_APP_ID,
      version: PATCH_SCHEMA_VERSION,
      name,
      exportedAt:
        typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      masterVolume,
      nodes: validNodes,
      edges: validEdges,
    },
    warnings,
  };
}
