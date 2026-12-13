import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Plugin } from 'vite';

const CACHE_DIR = resolve('node_modules/.cache/narenglish-content');

function build(): void {
  mkdirSync(CACHE_DIR, { recursive: true });
  const result = spawnSync(
    process.execPath,
    ['--import', 'tsx', 'scripts/content/build.ts', '--out', CACHE_DIR],
    { encoding: 'utf8' },
  );
  if (result.status !== 0) {
    throw new Error(`Content build failed:\n${result.stdout}\n${result.stderr}`);
  }
}

export function contentPlugin(): Plugin {
  return {
    name: 'narenglish-content',
    buildStart() {
      build();
    },
    configureServer(server) {
      build();
      let timer: NodeJS.Timeout | undefined;
      server.watcher.add(resolve('content'));
      server.watcher.on('all', (_event, file) => {
        if (!file.startsWith(resolve('content')) || !file.endsWith('.json')) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          try {
            build();
            server.ws.send({ type: 'full-reload' });
          } catch (error) {
            server.config.logger.error(String(error));
          }
        }, 150);
      });
      server.middlewares.use('/content', (request, response, next) => {
        const name = (request.url ?? '').split('?')[0]?.replace(/^\//, '') ?? '';
        const path = join(CACHE_DIR, name);
        if (!name.endsWith('.json') || name.includes('..') || !existsSync(path)) {
          next();
          return;
        }
        response.setHeader('Content-Type', 'application/json');
        response.setHeader('Cache-Control', 'no-store');
        response.end(readFileSync(path));
      });
    },
    generateBundle() {
      for (const name of readdirSync(CACHE_DIR)) {
        this.emitFile({
          type: 'asset',
          fileName: `content/${name}`,
          source: readFileSync(join(CACHE_DIR, name)),
        });
      }
    },
  };
}
