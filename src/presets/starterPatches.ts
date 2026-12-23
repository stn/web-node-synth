import type { StarterPatch } from '../audio/types';

export const STARTER_PATCHES: StarterPatch[] = [
  {
    id: 'classic-mono',
    name: 'Classic Mono Synth',
    subtitle: 'Keyboard + VCO → VCF → VCA → Delay → Reverb',
    description:
      'ミニ鍵盤または PC キーボード (A-K) で演奏できる王道モノシンセ。ADSR が音量とフィルターを同時に動かします。',
    nodes: [
      {
        id: 'key-1',
        type: 'keyboard',
        position: { x: 40, y: 60 },
        params: { octave: 0, glide: 0.012, hold: 0 },
      },
      {
        id: 'vco-1',
        type: 'vco',
        position: { x: 380, y: 36 },
        params: { waveform: 2, coarse: 0, fine: 0, fmDepth: 0.05 },
      },
      {
        id: 'vcf-1',
        type: 'vcf',
        position: { x: 650, y: 36 },
        params: { mode: 0, cutoff: 780, resonance: 3.4, cvDepth: 0.68 },
      },
      {
        id: 'vca-1',
        type: 'vca',
        position: { x: 930, y: 36 },
        params: { bias: 0, cvDepth: 1 },
      },
      {
        id: 'dly-1',
        type: 'delay',
        position: { x: 1170, y: 36 },
        params: { time: 0.34, feedback: 0.38, tone: 3400, mix: 0.28 },
      },
      {
        id: 'adsr-1',
        type: 'adsr',
        position: { x: 380, y: 360 },
        params: { attack: 0.012, decay: 0.32, sustain: 0.48, release: 0.42 },
      },
      {
        id: 'lfo-1',
        type: 'lfo',
        position: { x: 660, y: 360 },
        params: { waveform: 0, rate: 5.2, depth: 0.22, bipolar: 1 },
      },
      {
        id: 'rev-1',
        type: 'reverb',
        position: { x: 930, y: 360 },
        params: { roomSize: 0.68, damping: 0.38, mix: 0.32 },
      },
      {
        id: 'out-1',
        type: 'audioOut',
        position: { x: 1190, y: 360 },
        params: { volume: 0.78, mute: 0 },
      },
    ],
    edges: [
      { id: 'e-key-vco', source: 'key-1', sourceHandle: 'pitch', target: 'vco-1', targetHandle: 'pitch' },
      { id: 'e-key-adsr', source: 'key-1', sourceHandle: 'gate', target: 'adsr-1', targetHandle: 'gate' },
      { id: 'e-lfo-vco', source: 'lfo-1', sourceHandle: 'out', target: 'vco-1', targetHandle: 'fm' },
      { id: 'e-vco-vcf', source: 'vco-1', sourceHandle: 'out', target: 'vcf-1', targetHandle: 'in' },
      { id: 'e-adsr-vcf', source: 'adsr-1', sourceHandle: 'env', target: 'vcf-1', targetHandle: 'cutoffCv' },
      { id: 'e-vcf-vca', source: 'vcf-1', sourceHandle: 'out', target: 'vca-1', targetHandle: 'in' },
      { id: 'e-adsr-vca', source: 'adsr-1', sourceHandle: 'env', target: 'vca-1', targetHandle: 'cv' },
      { id: 'e-vca-dly', source: 'vca-1', sourceHandle: 'out', target: 'dly-1', targetHandle: 'in' },
      { id: 'e-dly-rev', source: 'dly-1', sourceHandle: 'out', target: 'rev-1', targetHandle: 'in' },
      { id: 'e-rev-out', source: 'rev-1', sourceHandle: 'out', target: 'out-1', targetHandle: 'inL' },
    ],
  },

  {
    id: 'ambient-drone',
    name: 'Ambient Space Drone',
    subtitle: 'Auto-Playing Dual VCO + Pink Noise + LFO Sweep',
    description:
      'Audio Power を ON にするだけで壮大なアンビエントドローンが自動生成されます。5度重ねた 2 基の VCO とノイズを LFO がゆっくり揺らします。',
    nodes: [
      {
        id: 'vco-1',
        type: 'vco',
        position: { x: 40, y: 40 },
        params: { waveform: 2, coarse: -12, fine: -7, fmDepth: 0.04 },
      },
      {
        id: 'vco-2',
        type: 'vco',
        position: { x: 40, y: 340 },
        params: { waveform: 1, coarse: -5, fine: 8, fmDepth: 0.06 },
      },
      {
        id: 'noise-1',
        type: 'noise',
        position: { x: 310, y: 380 },
        params: { noiseType: 1, level: 0.16 },
      },
      {
        id: 'mix-1',
        type: 'mixer',
        position: { x: 310, y: 40 },
        params: { ch1: 0.65, ch2: 0.6, ch3: 0.35, ch4: 0, master: 0.78 },
      },
      {
        id: 'lfo-1',
        type: 'lfo',
        position: { x: 560, y: 360 },
        params: { waveform: 0, rate: 0.16, depth: 0.68, bipolar: 1 },
      },
      {
        id: 'vcf-1',
        type: 'vcf',
        position: { x: 610, y: 40 },
        params: { mode: 0, cutoff: 640, resonance: 3.8, cvDepth: 0.56 },
      },
      {
        id: 'dly-1',
        type: 'delay',
        position: { x: 900, y: 40 },
        params: { time: 0.48, feedback: 0.56, tone: 2600, mix: 0.38 },
      },
      {
        id: 'rev-1',
        type: 'reverb',
        position: { x: 900, y: 360 },
        params: { roomSize: 0.88, damping: 0.34, mix: 0.58 },
      },
      {
        id: 'out-1',
        type: 'audioOut',
        position: { x: 1180, y: 200 },
        params: { volume: 0.74, mute: 0 },
      },
    ],
    edges: [
      { id: 'e-vco1-mix', source: 'vco-1', sourceHandle: 'out', target: 'mix-1', targetHandle: 'in1' },
      { id: 'e-vco2-mix', source: 'vco-2', sourceHandle: 'out', target: 'mix-1', targetHandle: 'in2' },
      { id: 'e-noi-mix', source: 'noise-1', sourceHandle: 'out', target: 'mix-1', targetHandle: 'in3' },
      { id: 'e-mix-vcf', source: 'mix-1', sourceHandle: 'out', target: 'vcf-1', targetHandle: 'in' },
      { id: 'e-lfo-vcf', source: 'lfo-1', sourceHandle: 'out', target: 'vcf-1', targetHandle: 'cutoffCv' },
      { id: 'e-vcf-dly', source: 'vcf-1', sourceHandle: 'out', target: 'dly-1', targetHandle: 'in' },
      { id: 'e-dly-rev', source: 'dly-1', sourceHandle: 'out', target: 'rev-1', targetHandle: 'in' },
      { id: 'e-rev-out', source: 'rev-1', sourceHandle: 'out', target: 'out-1', targetHandle: 'inL' },
    ],
  },

  {
    id: 'pulsing-pluck',
    name: 'Pulsing Techno Pluck',
    subtitle: 'Clock-Driven Rhythmic Pluck + Dotted Delay',
    description:
      'Clock が ADSR を 124 BPM で刻み続けるリズミカルなパッチ。フィルターの Cutoff や Delay Time を回して音色変化を楽しめます。',
    nodes: [
      {
        id: 'clk-1',
        type: 'clock',
        position: { x: 40, y: 60 },
        params: { bpm: 124, gateLength: 0.32, running: 1 },
      },
      {
        id: 'lfo-1',
        type: 'lfo',
        position: { x: 40, y: 340 },
        params: { waveform: 1, rate: 0.32, depth: 0.55, bipolar: 1 },
      },
      {
        id: 'adsr-1',
        type: 'adsr',
        position: { x: 310, y: 340 },
        params: { attack: 0.004, decay: 0.19, sustain: 0.06, release: 0.24 },
      },
      {
        id: 'vco-1',
        type: 'vco',
        position: { x: 310, y: 40 },
        params: { waveform: 2, coarse: -12, fine: 0, fmDepth: 0.09 },
      },
      {
        id: 'vcf-1',
        type: 'vcf',
        position: { x: 600, y: 40 },
        params: { mode: 0, cutoff: 340, resonance: 5.5, cvDepth: 0.85 },
      },
      {
        id: 'vca-1',
        type: 'vca',
        position: { x: 880, y: 40 },
        params: { bias: 0, cvDepth: 1 },
      },
      {
        id: 'dly-1',
        type: 'delay',
        position: { x: 880, y: 340 },
        params: { time: 0.363, feedback: 0.48, tone: 2900, mix: 0.35 },
      },
      {
        id: 'rev-1',
        type: 'reverb',
        position: { x: 1160, y: 340 },
        params: { roomSize: 0.55, damping: 0.42, mix: 0.24 },
      },
      {
        id: 'out-1',
        type: 'audioOut',
        position: { x: 1160, y: 40 },
        params: { volume: 0.78, mute: 0 },
      },
    ],
    edges: [
      { id: 'e-clk-adsr', source: 'clk-1', sourceHandle: 'gate', target: 'adsr-1', targetHandle: 'gate' },
      { id: 'e-lfo-vco', source: 'lfo-1', sourceHandle: 'out', target: 'vco-1', targetHandle: 'fm' },
      { id: 'e-vco-vcf', source: 'vco-1', sourceHandle: 'out', target: 'vcf-1', targetHandle: 'in' },
      { id: 'e-adsr-vcf', source: 'adsr-1', sourceHandle: 'env', target: 'vcf-1', targetHandle: 'cutoffCv' },
      { id: 'e-vcf-vca', source: 'vcf-1', sourceHandle: 'out', target: 'vca-1', targetHandle: 'in' },
      { id: 'e-adsr-vca', source: 'adsr-1', sourceHandle: 'env', target: 'vca-1', targetHandle: 'cv' },
      { id: 'e-vca-dly', source: 'vca-1', sourceHandle: 'out', target: 'dly-1', targetHandle: 'in' },
      { id: 'e-dly-rev', source: 'dly-1', sourceHandle: 'out', target: 'rev-1', targetHandle: 'in' },
      { id: 'e-rev-out', source: 'rev-1', sourceHandle: 'out', target: 'out-1', targetHandle: 'inL' },
    ],
  },
];
