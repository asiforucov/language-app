import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { DESKTOP, gotoReady } from './helpers';

function shippedPolicy(): string {
  const text = readFileSync(join(process.cwd(), 'public', '_headers'), 'utf8');
  const block = text.split(/\n\s*\n/)[0] ?? '';
  const line = block
    .split('\n')
    .find((entry) => entry.trim().startsWith('Content-Security-Policy:'));
  if (!line) throw new Error('public/_headers has no Content-Security-Policy');
  return line.slice(line.indexOf(':') + 1).trim();
}

const PATHS = [
  '/today',
  '/map',
  '/learn/l-a1-01-5',
  '/review',
  '/words',
  '/lab/read/st-a1-01',
  '/games',
  '/stats',
  '/cheats',
  '/settings/data',
  '/help',
];

test.describe('@journey the content security policy', () => {
  test.use({ viewport: DESKTOP });

  test('is strict and keeps the app working', async ({ page }) => {
    const policy = shippedPolicy();
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).not.toMatch(/script-src[^;]*unsafe-inline/);
    expect(policy).not.toMatch(/script-src[^;]*'unsafe-eval'/);

    await page.route('**/*', async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: { ...response.headers(), 'content-security-policy': policy },
      });
    });
    await page.addInitScript(() => {
      const found: string[] = [];
      (window as unknown as { __csp: string[] }).__csp = found;
      document.addEventListener('securitypolicyviolation', (event) => {
        found.push(`${event.violatedDirective} ${event.blockedURI}`);
      });
    });
    const errors: string[] = [];
    page.on('pageerror', (error) => {
      errors.push(error.message);
    });

    for (const path of PATHS) {
      await gotoReady(page, path);
      await expect(page.locator('#main')).toBeVisible();
    }
    await gotoReady(page, '/settings/look');
    await page.getByRole('switch', { name: /Sakit rejim/ }).click();

    const violations = await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);
    expect(violations).toEqual([]);
    expect(errors).toEqual([]);
  });
});
