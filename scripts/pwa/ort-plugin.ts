import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';

export const ORT_FILES = ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'] as const;

function ortDirectory(): string {
  const require = createRequire(import.meta.url);
  return dirname(require.resolve('onnxruntime-web'));
}

function typeOf(name: string): string {
  return name.endsWith('.wasm') ? 'application/wasm' : 'text/javascript';
}

export function ortPlugin(): Plugin {
  const root = ortDirectory();
  return {
    name: 'narenglish-ort',
    configureServer(server) {
      server.middlewares.use('/ort', (request, response, next) => {
        const name = (request.url ?? '').split('?')[0]?.replace(/^\//, '') ?? '';
        if (!(ORT_FILES as readonly string[]).includes(name)) {
          next();
          return;
        }
        response.setHeader('Content-Type', typeOf(name));
        response.end(readFileSync(join(root, name)));
      });
    },
    generateBundle() {
      for (const name of ORT_FILES) {
        this.emitFile({
          type: 'asset',
          fileName: `ort/${name}`,
          source: readFileSync(join(root, name)),
        });
      }
    },
  };
}
