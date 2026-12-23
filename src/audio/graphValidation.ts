import { MODULE_REGISTRY } from '../registry/moduleRegistry';
import type { ModuleType, PortType } from './types';

export interface GraphNodeRef {
  id: string;
  moduleType: ModuleType;
}

export interface GraphEdgeRef {
  source: string;
  sourceHandle: string;
  target: string;
  targetHandle: string;
}

export interface ValidationResult {
  valid: boolean;
  reason?: string;
  signalType?: PortType;
}

/**
 * Validate a candidate patch cable connection:
 * - Disallows self-loops on the same node
 * - Ensures sourceHandle is an output port and targetHandle is an input port
 * - Disallows duplicate cables between identical ports
 * - Blocks zero-delay feedback cycles made solely of native (non-buffered) Web Audio nodes
 *   while allowing feedback cycles that pass through Delay, Reverb, or AudioWorklet modules.
 */
export function validateConnection(
  candidate: GraphEdgeRef,
  nodes: GraphNodeRef[],
  existingEdges: GraphEdgeRef[],
): ValidationResult {
  if (candidate.source === candidate.target) {
    return { valid: false, reason: '同一モジュールへの直接ループは接続できません。' };
  }

  const nodeMap = new Map<string, GraphNodeRef>();
  for (const n of nodes) {
    nodeMap.set(n.id, n);
  }

  const sourceNode = nodeMap.get(candidate.source);
  const targetNode = nodeMap.get(candidate.target);
  if (!sourceNode || !targetNode) {
    return { valid: false, reason: '接続先のモジュールが見つかりません。' };
  }

  const sourceDef = MODULE_REGISTRY[sourceNode.moduleType];
  const targetDef = MODULE_REGISTRY[targetNode.moduleType];

  const sourcePort = sourceDef.outputs.find((p) => p.id === candidate.sourceHandle);
  const targetPort = targetDef.inputs.find((p) => p.id === candidate.targetHandle);

  if (!sourcePort) {
    return { valid: false, reason: '出力端子から接続を開始してください。' };
  }
  if (!targetPort) {
    return { valid: false, reason: '入力端子に接続してください。' };
  }

  const duplicate = existingEdges.some(
    (e) =>
      e.source === candidate.source &&
      e.sourceHandle === candidate.sourceHandle &&
      e.target === candidate.target &&
      e.targetHandle === candidate.targetHandle,
  );
  if (duplicate) {
    return { valid: false, reason: '同じ端子同士は既に接続されています。' };
  }

  // Check for zero-delay cycle:
  // If either endpoint breaks zero-delay cycles (Delay / Worklet), the loop is safe!
  if (!sourceDef.breaksZeroDelayLoop && !targetDef.breaksZeroDelayLoop) {
    const adjacency = new Map<string, string[]>();
    for (const e of existingEdges) {
      const list = adjacency.get(e.source) ?? [];
      list.push(e.target);
      adjacency.set(e.source, list);
    }

    const visited = new Set<string>();
    const stack: string[] = [candidate.target];

    while (stack.length > 0) {
      const current = stack.pop()!;
      if (current === candidate.source) {
        return {
          valid: false,
          reason:
            'ゼロ遅延フィードバックループを検知しました。ループ内に Delay または Reverb を挟んでください。',
        };
      }
      if (visited.has(current)) continue;
      visited.add(current);

      const curNode = nodeMap.get(current);
      if (!curNode) continue;
      if (MODULE_REGISTRY[curNode.moduleType].breaksZeroDelayLoop) {
        // Any path continuing past a delay/worklet module is safely buffered
        continue;
      }

      const neighbors = adjacency.get(current);
      if (neighbors) {
        for (const next of neighbors) {
          if (!visited.has(next)) {
            stack.push(next);
          }
        }
      }
    }
  }

  return {
    valid: true,
    signalType: sourcePort.type,
  };
}
