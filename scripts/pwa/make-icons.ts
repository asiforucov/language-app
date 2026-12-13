import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const OUT = join(ROOT, 'public', 'icons');
const BACKGROUND = '#f1eadf';

const ICONS = [
  { file: 'icon-192.png', size: 192, pad: 0.14 },
  { file: 'icon-512.png', size: 512, pad: 0.14 },
  { file: 'icon-maskable-512.png', size: 512, pad: 0.3 },
  { file: 'apple-touch-icon.png', size: 180, pad: 0.16 },
] as const;

async function main(): Promise<void> {
  const svg = readFileSync(join(ROOT, 'public', 'favicon.svg'), 'utf8').replace(
    '<svg ',
    '<svg width="100%" height="100%" ',
  );
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const icon of ICONS) {
      const inner = Math.round(icon.size * (1 - icon.pad * 2));
      const page = await browser.newPage({ viewport: { width: icon.size, height: icon.size } });
      await page.setContent(
        `<body style="margin:0;background:${BACKGROUND};display:grid;place-items:center;width:${icon.size}px;height:${icon.size}px"><div style="width:${inner}px;height:${inner}px">${svg}</div></body>`,
      );
      await page.screenshot({ path: join(OUT, icon.file) });
      await page.close();
      console.log(`${icon.file} ${icon.size}x${icon.size}`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
