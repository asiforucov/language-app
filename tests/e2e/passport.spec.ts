import { expect, test, type Page } from '@playwright/test';
import {
  DESKTOP,
  gotoReady,
  horizontalOverflow,
  PHONE,
  playStep,
  press,
  seriousViolations,
} from './helpers';

async function putSetting(page: Page, key: string, value: unknown): Promise<void> {
  await page.evaluate(
    ([name, data]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('narenglish');
        open.onerror = () => {
          reject(new Error('open failed'));
        };
        open.onsuccess = () => {
          const db = open.result;
          const write = db.transaction('settings', 'readwrite').objectStore('settings');
          write.put({ key: name, value: data, updatedAt: new Date().toISOString() });
          write.transaction.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
    [key, value] as const,
  );
}

async function finishCheckpoint(page: Page): Promise<void> {
  const done = page.getByRole('heading', { name: /^(Hələ tam hazır deyil|Yoxlamadan keçdin)/ });
  const working = page.getByText('Nəticə hesablanır');
  for (let turn = 0; turn < 400; turn += 1) {
    if (await done.isVisible()) return;
    if (await working.isVisible()) {
      await expect(done).toBeVisible();
      return;
    }
    await playStep(page);
  }
  throw new Error('The checkpoint did not end');
}

test.describe('@journey the passport and the level checkpoint', () => {
  test('a checkpoint that is not passed gives a practice plan and no stamp', async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, '/passport');
    const first = page.getByRole('region', { name: 'A0 səviyyəsi' });
    await expect(first.getByText('Hələ yoxlamadan keçilməyib')).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'A1 səviyyəsi' }).getByText('Yoxlama tezliklə'),
    ).toBeVisible();
    await first.getByRole('link', { name: 'Yoxlamaya başla' }).click();
    await expect(page).toHaveURL(/\/checkpoint\/a0$/);
    await expect(
      page.getByRole('heading', { level: 2, name: 'A0 səviyyə yoxlaması' }),
    ).toBeVisible();
    await expect(page.getByText('Dinləmə', { exact: true })).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
    await press(page, 'Yoxlamaya başla');
    await finishCheckpoint(page);
    await expect(
      page.getByRole('heading', { level: 2, name: /^Hələ tam hazır deyil/ }),
    ).toBeVisible();
    await expect(page.getByText(/^Ümumi nəticə: \d+ faiz$/)).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 3, name: 'Bölmələr üzrə nəticə' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'Təkrar planı' })).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
    await page.getByRole('button', { name: 'Pasporta qayıt' }).click();
    await expect(page).toHaveURL(/\/passport$/);
    await expect(
      page.getByRole('region', { name: 'A0 səviyyəsi' }).getByText('Hələ yoxlamadan keçilməyib'),
    ).toBeVisible();
  });

  test('a passed level shows its stamp and a certificate that prints without the app chrome', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, '/passport');
    await putSetting(page, 'stamps', {
      A0: { date: '2026-11-20', score: 0.86, sections: { listening: 0.9, grammar: 0.8 } },
    });
    await gotoReady(page, '/passport');
    const first = page.getByRole('region', { name: 'A0 səviyyəsi' });
    await expect(first.getByText(/Nəticə: 86 faiz/)).toBeVisible();
    await expect(first.getByRole('img', { name: /İçərişəhər/ })).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
    await first.getByRole('link', { name: 'Sertifikat' }).click();
    await expect(page).toHaveURL(/\/passport\/certificate\/a0$/);
    await expect(
      page.getByRole('heading', { level: 2, name: 'Səviyyə yoxlaması sertifikatı' }),
    ).toBeVisible();
    await expect(
      page.getByText('NarEnglish daxili yoxlaması. Bu, rəsmi sertifikat deyil.'),
    ).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('button', { name: 'Çap et' })).toBeHidden();
    await expect(page.getByRole('navigation', { name: 'Əsas bölmələr' })).toBeHidden();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Səviyyə yoxlaması sertifikatı' }),
    ).toBeVisible();
  });

  test('the passport and its achievements fit a phone', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await gotoReady(page, '/passport');
    await expect(page.getByRole('heading', { level: 1, name: 'Pasport' })).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    expect(await seriousViolations(page)).toEqual([]);
    await page.getByRole('tab', { name: 'Nailiyyətlər' }).click();
    await expect(page.getByText(/^\d+ \/ \d+ qazanılıb$/)).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    expect(await seriousViolations(page)).toEqual([]);
  });
});
