import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { slug } from './screenshots';

const BASE = process.env['SHOTS_URL'] ?? 'http://localhost:4173';
const OUT = join(process.cwd(), '.shots', 'dom');
const ASSETS = `file://${join(process.cwd(), 'dist-e2e')}/assets/`;
const THEMES = ['light', 'dark'] as const;

export function rewriteAssets(css: string, assetsUrl: string): string {
  return css.replace(
    /url\((["']?)\/assets\//g,
    (_whole, quote: string) => `url(${quote}${assetsUrl}`,
  );
}

async function main(): Promise<void> {
  const routes = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
  const targets = routes.length > 0 ? routes : ['/today'];
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(
    process.env['PW_CHANNEL'] ? { channel: process.env['PW_CHANNEL'] } : {},
  );
  try {
    for (const route of targets) {
      for (const theme of THEMES) {
        const context = await browser.newContext({
          viewport: { width: 1280, height: 900 },
          reducedMotion: 'reduce',
        });
        await context.addInitScript(
          (value) => localStorage.setItem('narenglish:ui', JSON.stringify(value)),
          { theme },
        );
        const page = await context.newPage();
        const separator = route.includes('?') ? '&' : '?';
        await page.goto(`${BASE}${route}${separator}fixture=demo`, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        const css = await page.evaluate(() =>
          [...document.styleSheets]
            .map((sheet) => {
              try {
                return [...sheet.cssRules].map((rule) => rule.cssText).join('\n');
              } catch {
                return '';
              }
            })
            .join('\n'),
        );
        const html = await page.evaluate(() => {
          document
            .querySelectorAll('script, canvas, link[rel="stylesheet"], style')
            .forEach((node) => {
              node.remove();
            });
          return document.documentElement.outerHTML;
        });
        const styled = html.replace(
          '</head>',
          `<style>${rewriteAssets(css, ASSETS)}</style></head>`,
        );
        const file = join(OUT, `${slug(route)}-${theme}.html`);
        writeFileSync(file, `<!doctype html>${styled}`);
        console.log(file);
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
