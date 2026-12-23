import { describe, expect, it } from 'vitest';
import {
  PATCH_APP_ID,
  PATCH_SCHEMA_VERSION,
  buildPatchFilename,
  parseAndValidatePatchJson,
  serializePatchToJson,
} from '../src/audio/patchSerialization';
import { STARTER_PATCHES } from '../src/presets/starterPatches';

describe('patchSerialization', () => {
  it('round-trips starter patches cleanly through JSON export and import', () => {
    const sample = STARTER_PATCHES[1]; // Acid 8-Step Seq & Drums
    const json = serializePatchToJson(sample.nodes, sample.edges, {
      name: sample.name,
      masterVolume: 0.72,
    });

    const parsed = parseAndValidatePatchJson(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.warnings).toEqual([]);
    expect(parsed.patch.app).toBe(PATCH_APP_ID);
    expect(parsed.patch.version).toBe(PATCH_SCHEMA_VERSION);
    expect(parsed.patch.name).toBe(sample.name);
    expect(parsed.patch.masterVolume).toBeCloseTo(0.72, 3);
    expect(parsed.patch.nodes.length).toBe(sample.nodes.length);
    expect(parsed.patch.edges.length).toBe(sample.edges.length);
  });

  it('rejects malformed JSON, wrong app identifier, and unsupported future versions', () => {
    expect(parseAndValidatePatchJson('{ invalid json').ok).toBe(false);
    expect(parseAndValidatePatchJson('[]').ok).toBe(false);
    expect(
      parseAndValidatePatchJson(JSON.stringify({ app: 'other-synth', version: 1, nodes: [], edges: [] }))
        .ok,
    ).toBe(false);
    expect(
      parseAndValidatePatchJson(
        JSON.stringify({ app: 'web-node-synth', version: 99, nodes: [], edges: [] }),
      ).ok,
    ).toBe(false);
  });

  it('maintains backward compatibility with legacy xr-data patch files', () => {
    const legacy = JSON.stringify({
      app: 'xr-data',
      version: 1,
      name: 'Legacy Patch',
      nodes: [
        { id: 'out-1', type: 'audioOut', position: { x: 100, y: 100 }, params: { volume: 0.7 } },
      ],
      edges: [],
    });
    const res = parseAndValidatePatchJson(legacy);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.patch.app).toBe(PATCH_APP_ID);
    expect(res.patch.name).toBe('Legacy Patch');
  });

  it('clamps out-of-range parameter values and skips invalid cables safely', () => {
    const malicious = JSON.stringify({
      app: 'web-node-synth',
      version: 1,
      name: 'Extreme Patch',
      masterVolume: 5.0,
      nodes: [
        {
          id: 'dly-1',
          type: 'delay',
          position: { x: 100, y: 100 },
          params: { feedback: 999, time: -50, tone: 999999 },
        },
        {
          id: 'out-1',
          type: 'audioOut',
          position: { x: 400, y: 100 },
          params: { volume: 10 },
        },
        {
          id: 'bad-1',
          type: 'nonexistentModule',
          position: { x: 0, y: 0 },
          params: {},
        },
      ],
      edges: [
        { id: 'e1', source: 'dly-1', sourceHandle: 'out', target: 'out-1', targetHandle: 'inL' },
        { id: 'e-bad', source: 'bad-1', sourceHandle: 'out', target: 'out-1', targetHandle: 'inR' },
      ],
    });

    const res = parseAndValidatePatchJson(malicious);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.patch.masterVolume).toBe(1);
    expect(res.patch.nodes).toHaveLength(2);
    expect(res.patch.edges).toHaveLength(1);
    expect(res.warnings.length).toBe(2);

    const delayNode = res.patch.nodes.find((n) => n.id === 'dly-1')!;
    // Safety clamps from MODULE_REGISTRY
    expect(delayNode.params.feedback).toBe(0.92);
    expect(delayNode.params.time).toBe(0.02);
    expect(delayNode.params.tone).toBe(12000);
  });

  it('preserves Note module title and multi-line text across JSON round-trip', () => {
    const json = serializePatchToJson(
      [
        {
          id: 'note-1',
          type: 'note',
          position: { x: 80, y: 120 },
          params: { color: 2, size: 2 },
          title: 'ベースラインメモ',
          text: '1行目: VCF Cutoff を上げる\n2行目: Delay Feedback を 60% にする',
        },
      ],
      [],
      { name: 'Note Test Patch' },
    );

    const parsed = parseAndValidatePatchJson(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.patch.nodes).toHaveLength(1);
    expect(parsed.patch.nodes[0].title).toBe('ベースラインメモ');
    expect(parsed.patch.nodes[0].text).toBe(
      '1行目: VCF Cutoff を上げる\n2行目: Delay Feedback を 60% にする',
    );
    expect(parsed.patch.nodes[0].params.color).toBe(2);
    expect(parsed.patch.nodes[0].params.size).toBe(2);
  });

  it('generates clean filenames including Japanese names', () => {
    expect(buildPatchFilename('Acid 8-Step Seq & Drums')).toBe('acid-8-step-seq-drums.wns.json');
    expect(buildPatchFilename('マイパッチ 01')).toBe('マイパッチ-01.wns.json');
    expect(buildPatchFilename('   ')).toBe('web-node-synth-patch.wns.json');
  });
});
