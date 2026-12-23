export type PortType = 'audio' | 'cv' | 'gate';

export type PortDirection = 'in' | 'out';

export type ModuleCategory = 'source' | 'control' | 'shaper' | 'fx' | 'monitor' | 'output';

export type ModuleType =
  | 'vco'
  | 'noise'
  | 'lfo'
  | 'kick'
  | 'perc'
  | 'keyboard'
  | 'clock'
  | 'sequencer'
  | 'quantizer'
  | 'sampleHold'
  | 'midiIn'
  | 'adsr'
  | 'vcf'
  | 'vca'
  | 'attenuverter'
  | 'ringMod'
  | 'mixer'
  | 'wavefolder'
  | 'bitcrusher'
  | 'chorus'
  | 'delay'
  | 'reverb'
  | 'scope'
  | 'spectrum'
  | 'note'
  | 'audioOut';

export interface PortDefinition {
  id: string;
  label: string;
  type: PortType;
  direction: PortDirection;
  description?: string;
}

export type ParamControlType = 'knob' | 'select' | 'toggle' | 'button' | 'hidden';

export type ParamCurve = 'linear' | 'log' | 'exp';

export interface ParamOption {
  value: number;
  label: string;
}

export interface ParamDefinition {
  id: string;
  label: string;
  control: ParamControlType;
  min: number;
  max: number;
  defaultValue: number;
  step?: number;
  curve?: ParamCurve;
  unit?: string;
  options?: ParamOption[];
  bipolar?: boolean;
}

export interface ModuleDefinition {
  type: ModuleType;
  name: string;
  shortName: string;
  category: ModuleCategory;
  description: string;
  width: number;
  inputs: PortDefinition[];
  outputs: PortDefinition[];
  params: ParamDefinition[];
  /** True if the module contains internal sample-block/delay buffering that breaks zero-delay feedback loops */
  breaksZeroDelayLoop?: boolean;
}

export interface PatchModuleData {
  moduleType: ModuleType;
  params: Record<string, number>;
  label?: string;
  title?: string;
  text?: string;
  [key: string]: unknown;
}

export interface PatchEdgeData {
  signalType: PortType;
  [key: string]: unknown;
}

export interface AudioPortTarget {
  node: AudioNode;
  inputIndex?: number;
}

export interface AudioPortSource {
  node: AudioNode;
  outputIndex?: number;
}

export interface MeterReading {
  left: number;
  right: number;
  clip: boolean;
}

export interface MidiDeviceSummary {
  id: string;
  name: string;
}

export interface MidiRuntimeStatus {
  supported: boolean;
  connected: boolean;
  error: string | null;
  inputs: MidiDeviceSummary[];
  selectedInputId: string;
  lastNote: number | null;
  lastVelocity: number;
}

export interface SerializedNode {
  id: string;
  type: ModuleType;
  position: { x: number; y: number };
  params: Record<string, number>;
  title?: string;
  text?: string;
}

export interface SerializedEdge {
  id: string;
  source: string;
  sourceHandle: string;
  target: string;
  targetHandle: string;
}

export interface StarterPatch {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  nodes: SerializedNode[];
  edges: SerializedEdge[];
}
