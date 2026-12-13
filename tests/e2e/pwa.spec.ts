import { expect, test, type Page } from '@playwright/test';
import { DESKTOP, gotoReady } from './helpers';

interface Manifest {
  name: string;
  short_name: string;
  display: string;
  lang: string;
  start_url: string;
  scope: string;
  theme_color: string;
  background_color: string;
  icons: { src: string; sizes: string; type: string; purpose?: string }[];
}

async function controlled(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload({ waitUntil: 'networkidle' });
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
}

test.describe('@journey 10: the PWA', () => {
  test.use({ serviceWorkers: 'allow', viewport: DESKTOP });

  test('the manifest is valid and every icon exists', async ({ page, request }) => {
    await gotoReady(page, '/today');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBeTruthy();
    const response = await request.get(href ?? '');
    expect(response.ok()).toBe(true);
    const manifest = (await response.json()) as Manifest;
    expect(manifest).toMatchObject({
      name: 'NarEnglish',
      short_name: 'NarEnglish',
      display: 'standalone',
      lang: 'az',
      start_url: '/',
      scope: '/',
    });
    expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/i);
    const sizes = manifest.icons.map((icon) => icon.sizes);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons) {
      const file = await request.get(icon.src);
      expect(file.ok(), icon.src).toBe(true);
      expect(file.headers()['content-type']).toContain('image/png');
    }
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
  });

  test('a service worker registers and takes control of the page', async ({ page }) => {
    await gotoReady(page, '/today');
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    expect(scope.endsWith('/')).toBe(true);
    await controlled(page);
  });

  test('Chrome finds nothing in the way of installing the app', async ({ page, context }) => {
    await gotoReady(page, '/today');
    await controlled(page);
    const client = await context.newCDPSession(page);
    await client.send('Page.enable');
    const { installabilityErrors } = await client.send('Page.getInstallabilityErrors');
    expect(installabilityErrors).toEqual([]);
  });

  test('a new version shows an update toast that never interrupts a lesson', async ({ page }) => {
    await gotoReady(page, '/today');
    await page.waitForFunction(() => window.narDev !== undefined);
    await page
      .getByRole('link', { name: /Başla|Davam et/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/learn\//);
    await page.evaluate(() => {
      window.narDev?.pwaUpdate();
    });
    await page.waitForTimeout(600);
    await expect(page.getByText('Yeni versiya hazırdır.')).toHaveCount(0);
    await page.getByRole('button', { name: 'Bağla' }).first().click();
    await expect(page.getByText('Yeni versiya hazırdır.')).toBeVisible();
    await page.getByRole('button', { name: 'Yenilə' }).click();
    expect(await page.evaluate(() => window.sessionStorage.getItem('narenglish:pwa-updated'))).toBe(
      '1',
    );
  });
});

test.describe('@journey 9: offline', () => {
  test.use({ serviceWorkers: 'allow', viewport: DESKTOP });

  test('a downloaded level opens and plays without a network', async ({ page, context }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => {
      errors.push(error.message);
    });
    await gotoReady(page, '/settings/offline');
    await controlled(page);
    for (const title of ['Ümumi məzmun', 'Səviyyə A0']) {
      const row = page.getByRole('listitem').filter({ hasText: title });
      await row.getByRole('button', { name: /^(Yüklə|Tamamla)$/ }).click();
      await expect(row.getByText('Yüklənib', { exact: true })).toBeVisible({ timeout: 120_000 });
    }
    await context.setOffline(true);
    await page.goto('/map?fixture=onboarded', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(page.getByText('Səslər və hərflər 1').first()).toBeVisible({ timeout: 20_000 });
    await page.goto('/learn/l-a0-01-1?fixture=onboarded', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('button', { name: /Növbəti|Yoxla|Davam et/ }).first()).toBeVisible({
      timeout: 20_000,
    });
    const listen = page.getByRole('button', { name: /^(US|UK)/ }).first();
    if (await listen.isVisible().catch(() => false)) {
      await listen.click();
      await page.waitForTimeout(800);
    }
    expect(errors).toEqual([]);
    await context.setOffline(false);
  });
});
