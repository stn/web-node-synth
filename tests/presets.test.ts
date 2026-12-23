import { describe, expect, it } from 'vitest';
import { validateConnection, type GraphEdgeRef } from '../src/audio/graphValidation';
import { STARTER_PATCHES } from '../src/presets/starterPatches';
import { MODULE_REGISTRY } from '../src/registry/moduleRegistry';

describe('STARTER_PATCHES integrity', () => {
  it('contains valid module definitions, parameter keys, and non-looping patch cables', () => {
    expect(STARTER_PATCHES.length).toBeGreaterThanOrEqual(3);

    for (const patch of STARTER_PATCHES) {
      const nodeRefs = patch.nodes.map((n) => {
        const def = MODULE_REGISTRY[n.type];
        expect(def, `Unknown module type ${n.type} in ${patch.id}`).toBeDefined();

        const validParamIds = new Set(def.params.map((p) => p.id));
        for (const paramKey of Object.keys(n.params)) {
          expect(
            validParamIds.has(paramKey),
            `Unknown param "${paramKey}" on ${n.type} in ${patch.id}`,
          ).toBe(true);
        }

        return { id: n.id, moduleType: n.type };
      });

      const appliedEdges: GraphEdgeRef[] = [];
      for (const edge of patch.edges) {
        const result = validateConnection(
          {
            source: edge.source,
            sourceHandle: edge.sourceHandle,
            target: edge.target,
            targetHandle: edge.targetHandle,
          },
          nodeRefs,
          appliedEdges,
        );
        expect(result.valid, `Invalid edge ${edge.id} in ${patch.id}: ${result.reason}`).toBe(true);
        appliedEdges.push({
          source: edge.source,
          sourceHandle: edge.sourceHandle,
          target: edge.target,
          targetHandle: edge.targetHandle,
        });
      }
    }
  });
});
