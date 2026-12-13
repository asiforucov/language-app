export const HQ_MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
export const HQ_MODEL_BYTES = 92_365_000;
export const HQ_SIZE_BYTES = 100 * 1024 * 1024;
export const HQ_MODEL_CACHE = 'transformers-cache';
export const HQ_VOICE_CACHE = 'kokoro-voices';

export type HqBody =
  | { type: 'load'; voices: string[] }
  | { type: 'speak'; text: string; voice: string; speed: number };

export type HqRequest = HqBody & { id: number };

export type HqResponse =
  | { type: 'progress'; id: number; loaded: number; total: number }
  | { type: 'ready'; id: number }
  | { type: 'audio'; id: number; samples: Float32Array; sampleRate: number }
  | { type: 'error'; id: number; message: string };
