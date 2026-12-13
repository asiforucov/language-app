import { expect, test, type Page } from '@playwright/test';
import {
  DESKTOP,
  finish,
  gotoReady,
  horizontalOverflow,
  press,
  seriousViolations,
} from './helpers';

async function rows<T>(page: Page, store: string): Promise<T[]> {
  const found = await page.evaluate(
    (name) =>
      new Promise<unknown[]>((resolve) => {
        const open = indexedDB.open('narenglish');
        open.onsuccess = () => {
          const db = open.result;
          const all = db.transaction(name).objectStore(name).getAll();
          all.onsuccess = () => {
            db.close();
            resolve(all.result as unknown[]);
          };
          all.onerror = () => {
            db.close();
            resolve([]);
          };
        };
        open.onerror = () => {
          resolve([]);
        };
      }),
    store,
  );
  return found as T[];
}

async function learn(page: Page, lessonId: string): Promise<void> {
  const before = (await rows(page, 'cards')).length;
  await gotoReady(page, `/learn/${lessonId}`);
  await finish(page);
  await expect.poll(async () => (await rows(page, 'cards')).length).toBeGreaterThan(before);
}

async function playRound(page: Page, limit = 80): Promise<number> {
  const radios = page.getByRole('radio');
  const over = page.getByRole('heading', { name: 'Raund bitdi' });
  let answered = 0;
  for (let turn = 0; turn < limit; turn += 1) {
    await expect(radios.first().or(over)).toBeVisible();
    if (await over.isVisible()) return answered;
    await page.keyboard.press('1');
    answered += 1;
    await expect(radios.first()).toBeDisabled();
    await expect(radios.first().or(over)).toBeEnabled();
  }
  throw new Error('The round did not end');
}

test.describe('@journey 7: the games arcade', () => {
  test('a fresh learner opens the speed round only after learning words and is asked only about them', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, '/games');
    await expect(page.getByRole('heading', { level: 2, name: 'Hələ bağlı oyunlar' })).toBeVisible();
    await expect(page.getByText(/kifayət qədər söz yoxdur/)).toBeVisible();
    await expect(page.getByRole('link', { name: /^Oyna: / })).toHaveCount(0);
    expect(await rows(page, 'cards')).toHaveLength(0);

    await learn(page, 'l-a0-01-2');

    await gotoReady(page, '/games');
    await page.getByRole('link', { name: 'Oyna: Sürət raundu' }).click();
    await expect(page).toHaveURL(/\/games\/speed$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Sürət raundu' })).toBeVisible();
    await press(page, 'Başla');
    await expect(page.getByLabel('Xal: 0')).toBeVisible();

    await press(page, 'Fasilə');
    await expect(page.getByText('Oyun dayandırıldı')).toBeVisible();
    await page.getByRole('button', { name: 'Davam et' }).first().click();

    const answered = await playRound(page);
    expect(answered).toBeGreaterThanOrEqual(8);
    await expect(page.getByText('Yeni rekord')).toBeVisible();
    await expect(page.getByText(/XP qazandın/)).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);

    const cards = await rows<{ id: string }>(page, 'cards');
    const known = new Set(cards.map((entry) => `rv-${entry.id}`));
    const attempts = await rows<{ exerciseId: string }>(page, 'attempts');
    const played = attempts.filter((attempt) => attempt.exerciseId.startsWith('rv-'));
    expect(played.length).toBeGreaterThanOrEqual(answered);
    for (const attempt of played) expect(known.has(attempt.exerciseId)).toBe(true);

    await page.getByRole('link', { name: 'Oyunlara qayıt' }).first().click();
    await expect(page).toHaveURL(/\/games$/);
    await expect(page.getByText(/^Ən yaxşı nəticə: \d+$/)).toBeVisible();
  });

  test('on a small phone the options stay above the footer and the falling game stays visible with the keyboard up', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await gotoReady(page, '/games');
    await expect(page.getByRole('heading', { level: 1, name: 'Oyunlar' })).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    expect(await seriousViolations(page)).toEqual([]);

    await learn(page, 'l-a0-01-2');
    await gotoReady(page, '/games/speed');
    await page.getByRole('button', { name: 'Başla' }).click();
    const radios = page.getByRole('radio');
    await expect(radios.first()).toBeVisible();
    const last = await radios.last().boundingBox();
    const footer = await page.locator('footer').boundingBox();
    if (!last || !footer) throw new Error('no layout boxes');
    expect(last.y + last.height).toBeLessThanOrEqual(footer.y);
    await radios.first().click();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    expect(await seriousViolations(page)).toEqual([]);

    await page.setViewportSize({ width: 360, height: 350 });
    await gotoReady(page, '/games/falling');
    await page.getByRole('button', { name: 'Başla' }).click();
    const input = await page.getByRole('textbox', { name: 'Sözü ingiliscə yaz' }).boundingBox();
    const bar = await page.getByRole('progressbar').first().boundingBox();
    const bottom = await page.locator('footer').boundingBox();
    if (!input || !bar || !bottom) throw new Error('no layout boxes');
    expect(bar.y).toBeGreaterThanOrEqual(0);
    expect(input.y + input.height).toBeLessThanOrEqual(bottom.y);
  });
});
