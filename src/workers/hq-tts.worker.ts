import { env } from '@huggingface/transformers';
import { KokoroTTS } from 'kokoro-js';
import { HQ_MODEL, type HqRequest, type HqResponse } from '@/audio/hq/protocol';

type Voice = Parameters<KokoroTTS['generate']>[1] extends { voice?: infer V } | undefined
  ? NonNullable<V>
  : never;

interface FileProgress {
  loaded: number;
  total: number;
}

interface WorkerScope {
  postMessage(message: unknown, transfer: Transferable[]): void;
  onmessage: ((event: MessageEvent<HqRequest>) => void) | null;
}

const WARM_UP_TEXT = 'Hello.';

env.allowLocalModels = false;
env.useBrowserCache = true;
const wasm = env.backends.onnx.wasm;
if (wasm) wasm.wasmPaths = `${self.location.origin}${import.meta.env.BASE_URL}ort/`;

const scope = self as unknown as WorkerScope;
const files = new Map<string, FileProgress>();
let model: Promise<KokoroTTS> | null = null;
let newest = 0;

function send(message: HqResponse, transfer: Transferable[] = []): void {
  scope.postMessage(message, transfer);
}

function load(id: number): Promise<KokoroTTS> {
  model ??= KokoroTTS.from_pretrained(HQ_MODEL, {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (info) => {
      if (info.status !== 'progress') return;
      files.set(info.file, { loaded: info.loaded, total: info.total });
      let loaded = 0;
      let total = 0;
      for (const entry of files.values()) {
        loaded += entry.loaded;
        total += entry.total;
      }
      send({ type: 'progress', id, loaded, total });
    },
  }).catch((error: unknown) => {
    model = null;
    files.clear();
    throw error;
  });
  return model;
}

async function run(request: HqRequest): Promise<void> {
  const tts = await load(request.id);
  if (request.type === 'load') {
    for (const voice of request.voices) {
      await tts.generate(WARM_UP_TEXT, { voice: voice as Voice, speed: 1 });
    }
    send({ type: 'ready', id: request.id });
    return;
  }
  if (request.id < newest) throw new Error('Replaced');
  const audio = await tts.generate(request.text, {
    voice: request.voice as Voice,
    speed: request.speed,
  });
  send({ type: 'audio', id: request.id, samples: audio.audio, sampleRate: audio.sampling_rate }, [
    audio.audio.buffer,
  ]);
}

scope.onmessage = (event) => {
  const request = event.data;
  if (request.type === 'speak') newest = request.id;
  run(request).catch((error: unknown) => {
    send({
      type: 'error',
      id: request.id,
      message: error instanceof Error ? error.message : String(error),
    });
  });
};
