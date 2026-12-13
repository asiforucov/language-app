import { expect, test } from '@playwright/test';
import { DESKTOP, gotoReady, seriousViolations } from './helpers';

test.describe('@smoke content and data', () => {
  test.use({ viewport: DESKTOP });

  test('the golden content loads from the built chunks', async ({ page }) => {
    const failures: string[] = [];
    page.on('response', (response) => {
      if (response.url().includes('/content/') && !response.ok()) failures.push(response.url());
    });
    await gotoReady(page, '/dev/content');
    await expect(page.getByRole('heading', { level: 2, name: 'Units' })).toBeVisible();
    await expect(page.getByText("Hello, I'm Kamran")).toBeVisible();
    await expect(page.getByText('15 words, 11 chunks, 37 exercises')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: /Words \(\d+\)/ })).toBeVisible();
    await expect(page.getByText('colleague', { exact: true })).toBeVisible();
    await expect(page.getByText('door', { exact: true })).toBeVisible();
    expect(failures).toEqual([]);
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('chunks are hashed files served with a manifest', async ({ request }) => {
    const manifest = (await (await request.get('/content/manifest.json')).json()) as {
      chunks: Record<string, { file: string }>;
    };
    expect(Object.keys(manifest.chunks)).toContain('unit.u-a1-01');
    const unit = await request.get(`/content/${manifest.chunks['unit.u-a1-01']?.file}`);
    expect(unit.ok()).toBe(true);
    expect((await unit.json()) as { id: string }).toMatchObject({ id: 'u-a1-01' });
  });

  test('backup round trip restores an identical state (journey 8)', async ({ page }) => {
    await gotoReady(page, '/today');
    const result = await page.evaluate(async () => {
      const api = window.narDev;
      if (!api) throw new Error('dev api is missing');
      await api.reset();
      await api.seed();
      const before = await api.hash();
      const text = await api.exportText();
      await api.reset();
      const empty = await api.hash();
      const restored = await api.importText(text, 'replace');
      const after = await api.hash();
      return { before, empty, after, restored, cards: await api.count('cards') };
    });
    expect(result.restored).toBe(true);
    expect(result.empty).not.toBe(result.before);
    expect(result.after).toBe(result.before);
    expect(result.cards).toBe(2);
  });

  test('data and settings survive a reload', async ({ page }) => {
    await gotoReady(page, '/today');
    await page.evaluate(async () => {
      const api = window.narDev;
      if (!api) throw new Error('dev api is missing');
      await api.reset();
      await api.seed();
      await api.setSetting('dailyMinutes', 90);
    });
    await page.reload();
    await page.waitForFunction(() => window.narDev !== undefined);
    const state = await page.evaluate(async () => {
      const api = window.narDev;
      if (!api) throw new Error('dev api is missing');
      return { cards: await api.count('cards'), minutes: (await api.settings()).dailyMinutes };
    });
    expect(state).toEqual({ cards: 2, minutes: 90 });
  });

  test('a rejected backup file is refused without touching the data', async ({ page }) => {
    await gotoReady(page, '/today');
    const outcome = await page.evaluate(async () => {
      const api = window.narDev;
      if (!api) throw new Error('dev api is missing');
      await api.reset();
      await api.seed();
      const before = await api.hash();
      const accepted = await api.importText('{"hello":"world"}', 'replace');
      return { accepted, same: before === (await api.hash()) };
    });
    expect(outcome).toEqual({ accepted: false, same: true });
  });

  test('the error page offers a reload and downloads a backup', async ({ page }) => {
    await page.goto('/dev/crash');
    await expect(page.getByRole('heading', { level: 2, name: 'Nəsə alınmadı' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Yenidən yüklə' })).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Ehtiyat nüsxəni yüklə' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^narenglish-backup-\d{4}-\d{2}-\d{2}\.json$/);
  });
});
