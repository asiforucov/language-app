import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const WIDTHS = [360, 768, 1280] as const;
const THEMES = ['light', 'dark'] as const;
const PORT = 4173;
const BASE = process.env['SHOTS_URL'] ?? `http://localhost:${PORT}`;
const OUT = join(process.cwd(), '.shots');

export function slug(route: string): string {
  const cleaned = route
    .replace(/[?#].*$/, '')
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-');
  return cleaned === '' ? 'home' : cleaned;
}

async function reachable(): Promise<boolean> {
  try {
    const response = await fetch(BASE);
    return response.ok;
  } catch {
    return false;
  }
}

async function ensureServer(): Promise<ChildProcess | null> {
  if (await reachable()) return null;
  const server = spawn(
    'npx',
    [
      'vite',
      'preview',
      '--mode',
      'e2e',
      '--outDir',
      'dist-e2e',
      '--port',
      String(PORT),
      '--strictPort',
    ],
    {
      stdio: 'ignore',
    },
  );
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (await reachable()) return server;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  server.kill();
  throw new Error('Preview server did not start. Run npm run build:e2e first.');
}

async function main(): Promise<void> {
  const routes = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
  const targets = routes.length > 0 ? routes : ['/'];
  const channel = process.env['PW_CHANNEL'];
  mkdirSync(OUT, { recursive: true });
  const server = await ensureServer();
  const browser = await chromium.launch(channel ? { channel } : {});
  try {
    for (const route of targets) {
      for (const theme of THEMES) {
        for (const width of WIDTHS) {
          const context = await browser.newContext({
            viewport: { width, height: width < 600 ? 780 : 900 },
            reducedMotion: 'reduce',
            colorScheme: theme,
            deviceScaleFactor: 1,
          });
          await context.addInitScript(
            (value) => localStorage.setItem('narenglish:ui', JSON.stringify(value)),
            { theme },
          );
          const page = await context.newPage();
          const separator = route.includes('?') ? '&' : '?';
          const fixture = route.includes('fixture=') ? '' : `${separator}fixture=demo`;
          await page.goto(`${BASE}${route}${fixture}`, { waitUntil: 'networkidle' });
          await page.evaluate(() => document.fonts.ready);
          const file = join(OUT, `${slug(route)}-${width}-${theme}.png`);
          await page.screenshot({ path: file, fullPage: true });
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth,
          );
          console.log(`${file}${overflow > 0 ? `  OVERFLOW ${overflow}px` : ''}`);
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
    server?.kill();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
