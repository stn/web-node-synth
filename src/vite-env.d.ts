/// <reference types="vite/client" />

declare module '*?worker&url' {
  const url: string;
  export default url;
}

declare global {
  interface AudioWorkletProcessor {
    readonly port: MessagePort;
    process(
      inputs: Float32Array[][],
      outputs: Float32Array[][],
      parameters: Record<string, Float32Array>,
    ): boolean;
  }

  var AudioWorkletProcessor: {
    prototype: AudioWorkletProcessor;
    new (options?: AudioWorkletNodeOptions): AudioWorkletProcessor;
  };

  interface AudioParamDescriptor {
    name: string;
    defaultValue?: number;
    minValue?: number;
    maxValue?: number;
    automationRate?: 'a-rate' | 'k-rate';
  }

  function registerProcessor(
    name: string,
    processorCtor: {
      new (options?: AudioWorkletNodeOptions): AudioWorkletProcessor;
      parameterDescriptors?: AudioParamDescriptor[];
    },
  ): void;

  const sampleRate: number;
  const currentFrame: number;
  const currentTime: number;
}

export {};
