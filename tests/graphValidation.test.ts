import { describe, expect, it } from 'vitest';
import { validateConnection, type GraphEdgeRef, type GraphNodeRef } from '../src/audio/graphValidation';

describe('graphValidation', () => {
  const nodes: GraphNodeRef[] = [
    { id: 'vco-1', moduleType: 'vco' },
    { id: 'vcf-1', moduleType: 'vcf' },
    { id: 'vca-1', moduleType: 'vca' },
    { id: 'mix-1', moduleType: 'mixer' },
    { id: 'dly-1', moduleType: 'delay' },
    { id: 'out-1', moduleType: 'audioOut' },
  ];

  it('accepts valid output-to-input connections and returns source signalType', () => {
    const res = validateConnection(
      { source: 'vco-1', sourceHandle: 'out', target: 'vcf-1', targetHandle: 'in' },
      nodes,
      [],
    );
    expect(res.valid).toBe(true);
    expect(res.signalType).toBe('audio');
  });

  it('rejects self-connections and reversed/invalid port directions', () => {
    const selfRes = validateConnection(
      { source: 'vcf-1', sourceHandle: 'out', target: 'vcf-1', targetHandle: 'in' },
      nodes,
      [],
    );
    expect(selfRes.valid).toBe(false);

    const badSource = validateConnection(
      { source: 'vcf-1', sourceHandle: 'in', target: 'vca-1', targetHandle: 'in' },
      nodes,
      [],
    );
    expect(badSource.valid).toBe(false);

    const badTarget = validateConnection(
      { source: 'vco-1', sourceHandle: 'out', target: 'vcf-1', targetHandle: 'out' },
      nodes,
      [],
    );
    expect(badTarget.valid).toBe(false);
  });

  it('rejects duplicate edges', () => {
    const edges: GraphEdgeRef[] = [
      { source: 'vco-1', sourceHandle: 'out', target: 'vcf-1', targetHandle: 'in' },
    ];
    const dup = validateConnection(
      { source: 'vco-1', sourceHandle: 'out', target: 'vcf-1', targetHandle: 'in' },
      nodes,
      edges,
    );
    expect(dup.valid).toBe(false);
  });

  it('blocks zero-delay feedback cycles of native nodes', () => {
    const edges: GraphEdgeRef[] = [
      { source: 'mix-1', sourceHandle: 'out', target: 'vcf-1', targetHandle: 'in' },
      { source: 'vcf-1', sourceHandle: 'out', target: 'vca-1', targetHandle: 'in' },
    ];
    // Closing vca-1 -> mix-1 creates a zero-delay loop
    const loop = validateConnection(
      { source: 'vca-1', sourceHandle: 'out', target: 'mix-1', targetHandle: 'in1' },
      nodes,
      edges,
    );
    expect(loop.valid).toBe(false);
  });

  it('allows feedback cycles that pass through Delay', () => {
    const edges: GraphEdgeRef[] = [
      { source: 'mix-1', sourceHandle: 'out', target: 'dly-1', targetHandle: 'in' },
      { source: 'dly-1', sourceHandle: 'out', target: 'vcf-1', targetHandle: 'in' },
    ];
    const safeLoop = validateConnection(
      { source: 'vcf-1', sourceHandle: 'out', target: 'mix-1', targetHandle: 'in2' },
      nodes,
      edges,
    );
    expect(safeLoop.valid).toBe(true);
  });
});
