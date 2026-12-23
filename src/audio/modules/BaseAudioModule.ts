import type { AudioPortSource, AudioPortTarget, ModuleType } from '../types';

export const PARAM_SMOOTH_TC = 0.015;

export abstract class BaseAudioModule {
  public readonly id: string;
  public readonly type: ModuleType;
  protected readonly ctx: AudioContext;
  protected readonly inputs = new Map<string, AudioPortTarget>();
  protected readonly outputs = new Map<string, AudioPortSource>();
  protected readonly params: Record<string, number> = {};

  constructor(ctx: AudioContext, id: string, type: ModuleType) {
    this.ctx = ctx;
    this.id = id;
    this.type = type;
  }

  public getInput(portId: string): AudioPortTarget | undefined {
    return this.inputs.get(portId);
  }

  public getOutput(portId: string): AudioPortSource | undefined {
    return this.outputs.get(portId);
  }

  public abstract setParam(name: string, value: number): void;

  public applyInitialParams(initialParams: Record<string, number>): void {
    for (const [key, val] of Object.entries(initialParams)) {
      this.setParam(key, val);
    }
  }

  /** Optional hook when an input port connection count changes (e.g. stereo normalling) */
  public onInputConnectionCountChange(_portId: string, _count: number): void {
    // Override where needed
  }

  /** Optional real-time activity level [0..1] for LED indicators */
  public getActivityLevel(): number {
    return 0;
  }

  public abstract dispose(): void;

  protected smoothParam(param: AudioParam, value: number, tc: number = PARAM_SMOOTH_TC): void {
    const now = this.ctx.currentTime;
    param.setTargetAtTime(value, now, tc);
  }
}
