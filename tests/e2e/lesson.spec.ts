import { expect, test, type Page } from '@playwright/test';
import {
  DESKTOP,
  finish,
  gotoReady,
  horizontalOverflow,
  PHONE,
  playStep,
  press,
  seriousViolations,
  setPrefs,
} from './helpers';

const SHORT_LESSON = '/learn/l-a1-01-5';
const LONG_LESSON = '/learn/l-a1-01-7';

async function savedEvents(page: Page, lessonId: string): Promise<number> {
  return page.evaluate(
    (id) =>
      new Promise<number>((resolve) => {
        const open = indexedDB.open('narenglish');
        open.onsuccess = () => {
          const db = open.result;
          const get = db.transaction('lessonState').objectStore('lessonState').get(id);
          get.onsuccess = () => {
            const row = get.result as { results?: unknown[] } | undefined;
            db.close();
            resolve(row?.results?.length ?? 0);
          };
          get.onerror = () => {
            db.close();
            resolve(0);
          };
        };
        open.onerror = () => {
          resolve(0);
        };
      }),
    lessonId,
  );
}

test.describe('@smoke lesson player', () => {
  test('a lesson can be finished with the keyboard alone', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, SHORT_LESSON);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
    await finish(page);
    await expect(page.getByRole('button', { name: 'Növbəti dərs' })).toBeVisible();
    await expect(page.getByText(/İlk cəhddə düzgün/).first()).toBeVisible();
  });

  test('progress survives a reload and the learner resumes on the same step', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, LONG_LESSON);
    await playStep(page);
    await playStep(page);
    await expect.poll(() => savedEvents(page, 'l-a1-01-7')).toBe(2);
    const before = await page
      .getByText(/^\d+\/\d+$/)
      .first()
      .textContent();
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByText('Qaldığın yerdən davam edirsən').first()).toBeVisible();
    await expect(page.getByText(/^\d+\/\d+$/).first()).toHaveText(before ?? '');
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`the lesson screens are accessible and never scroll sideways in ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize(PHONE);
      await setPrefs(page, { theme });
      await gotoReady(page, SHORT_LESSON);
      expect(await seriousViolations(page), 'dialogue step').toEqual([]);
      expect(await horizontalOverflow(page), 'overflow').toBeLessThanOrEqual(0);
      await press(page, 'Davam et');
      await page.getByRole('radio').first().click();
      await press(page, 'Yoxla');
      await page.getByRole('button', { name: 'Növbəti' }).waitFor();
      expect(await seriousViolations(page), 'feedback').toEqual([]);
      expect(await horizontalOverflow(page), 'feedback overflow').toBeLessThanOrEqual(0);
    });
  }

  test('leaving mid-lesson asks first and the unit page offers to continue', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, LONG_LESSON);
    await playStep(page);
    await page.getByRole('button', { name: 'Bağla' }).click();
    await expect(page.getByRole('dialog', { name: 'Dərsdən çıxırsan?' })).toBeVisible();
    await page.getByRole('button', { name: 'Dərsdən çıx' }).click();
    await expect(page).toHaveURL(/\/unit\/u-a1-01$/);
    await expect(page.getByRole('link', { name: 'Davam et' })).toBeVisible();
  });
});
