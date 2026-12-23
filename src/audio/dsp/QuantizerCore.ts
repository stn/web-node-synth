export interface QuantizerSampleOutput {
  cv: number;
  trig: number;
}

/** Musical scales defined as semitone intervals within an octave */
export const QUANTIZER_SCALES: readonly number[][] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], // 0: Chromatic
  [0, 2, 4, 5, 7, 9, 11],                 // 1: Major
  [0, 2, 3, 5, 7, 8, 10],                 // 2: Natural Minor
  [0, 2, 4, 7, 9],                        // 3: Major Pentatonic
  [0, 3, 5, 7, 10],                       // 4: Minor Pentatonic
  [0, 2, 3, 5, 7, 9, 10],                 // 5: Dorian
];

/**
 * Musical pitch quantizer core.
 * Snaps continuous 1V/Oct CV to the nearest note in the chosen scale + root + octave,
 * and emits a 5ms trigger pulse whenever the quantized note changes.
 */
export class QuantizerCore {
  private readonly trigSamples: number;
  private lastQuantizedSemitone: number | null = null;
  private trigRemaining = 0;

  constructor(sampleRate: number) {
    this.trigSamples = Math.max(1, Math.round(Math.max(1000, sampleRate) * 0.005));
  }

  public reset(): void {
    this.lastQuantizedSemitone = null;
    this.trigRemaining = 0;
  }

  public quantizeSemitone(inputCv: number, scaleIndex: number, root: number, octave: number): number {
    const clampedScaleIdx = Math.min(
      QUANTIZER_SCALES.length - 1,
      Math.max(0, Math.round(scaleIndex)),
    );
    const scale = QUANTIZER_SCALES[clampedScaleIdx];
    const rootSemi = ((Math.round(root) % 12) + 12) % 12;

    // Input CV in semitones relative to root
    const rawSemi = inputCv * 12 - rootSemi;
    const baseOct = Math.floor(rawSemi / 12);
    const inOctave = rawSemi - baseOct * 12;

    let bestDist = Infinity;
    let bestNote = scale[0];
    let bestOctOffset = 0;

    // Check scale degrees in current octave + bottom degree of next octave
    for (const deg of scale) {
      const dist = Math.abs(inOctave - deg);
      if (dist < bestDist) {
        bestDist = dist;
        bestNote = deg;
        bestOctOffset = 0;
      }
    }
    const wrapNextDist = Math.abs(inOctave - (scale[0] + 12));
    if (wrapNextDist < bestDist) {
      bestNote = scale[0];
      bestOctOffset = 1;
    }

    return (baseOct + bestOctOffset + Math.round(octave)) * 12 + bestNote + rootSemi;
  }

  public processSample(
    inputCv: number,
    scaleIndex: number,
    root: number,
    octave: number,
  ): QuantizerSampleOutput {
    const quantizedSemi = this.quantizeSemitone(inputCv, scaleIndex, root, octave);

    if (this.lastQuantizedSemitone !== null && quantizedSemi !== this.lastQuantizedSemitone) {
      this.trigRemaining = this.trigSamples;
    }
    this.lastQuantizedSemitone = quantizedSemi;

    let trig = 0;
    if (this.trigRemaining > 0) {
      trig = 1;
      this.trigRemaining--;
    }

    return {
      cv: quantizedSemi / 12,
      trig,
    };
  }
}
