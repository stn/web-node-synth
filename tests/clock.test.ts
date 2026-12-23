import { describe, expect, it } from 'vitest';
import { ClockCore } from '../src/audio/dsp/ClockCore';

describe('ClockCore', () => {
  const SR = 48000;

  it('emits beat gates at exact sample intervals for 120 BPM', () => {
    const clock = new ClockCore(SR);
    // 120 BPM = 2 beats/sec = 24000 samples/beat
    const risingEdges: number[] = [];
    let prevGate = 0;

    for (let i = 0; i < SR * 2; i++) {
      const { gate } = clock.processSample(120, 0.5, true);
      if (gate > 0.5 && prevGate <= 0.5) {
        risingEdges.push(i);
      }
      prevGate = gate;
    }

    expect(risingEdges).toEqual([0, 24000, 48000, 72000]);
  });

  it('respects gateLength duty cycle and manual triggers when stopped', () => {
    const clock = new ClockCore(SR);
    let highCount = 0;
    // 1 beat at 120 BPM with 25% gate length = 6000 samples high
    for (let i = 0; i < 24000; i++) {
      const { gate } = clock.processSample(120, 0.25, true);
      if (gate > 0.5) highCount++;
    }
    expect(highCount).toBe(6000);

    // Stopped clock emits silence until manual trigger
    expect(clock.processSample(120, 0.5, false)).toEqual({ gate: 0, trig: 0 });
    clock.triggerManual();
    expect(clock.processSample(120, 0.5, false)).toEqual({ gate: 1, trig: 1 });
  });
});
