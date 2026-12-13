import { expect, test } from '@playwright/test';
import {
  DESKTOP,
  finish,
  gotoReady,
  horizontalOverflow,
  PHONE,
  press,
  seriousViolations,
} from './helpers';

test.describe('@journey 5: the story reader', () => {
  test('tapping a word shows its meaning and adds it to the cards, a sentence can be mined, reading aloud can be stopped', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, '/lab/read/st-a1-01');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const words = page.getByRole('main').getByRole('button', { name: /^[A-Za-z]{4,}$/ });
    const total = Math.min(await words.count(), 15);
    let added = false;
    for (let index = 0; index < total && !added; index += 1) {
      await words.nth(index).click();
      const add = page.getByRole('dialog').getByRole('button', { name: 'Kartlara əlavə et' });
      const offered = await add
        .waitFor({ state: 'visible', timeout: 1500 })
        .then(() => true)
        .catch(() => false);
      if (offered) {
        await add.click();
        await expect(page.getByRole('dialog').getByText('Kartlara əlavə olundu')).toBeVisible();
        added = true;
      }
      await page.keyboard.press('Escape');
    }
    expect(added).toBe(true);

    await page.getByRole('button', { name: 'Cümləni kartlara əlavə et' }).first().click();
    const mine = page.getByRole('dialog');
    await mine.getByRole('button', { name: 'Əlavə et' }).first().click();
    await expect(mine.getByText('Əlavə olundu')).toBeVisible();
    await page.keyboard.press('Escape');

    const readAlong = page.getByRole('button', { name: 'Dinləyərək oxu' });
    await readAlong.click();
    await page.getByRole('button', { name: 'Dayandır' }).click();
    await expect(readAlong).toBeVisible();

    await gotoReady(page, '/words');
    await page.getByRole('button', { name: 'Cümlə', exact: true }).click();
    await expect(page.getByRole('main').getByRole('list').getByRole('link').first()).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });
});

test.describe('@journey the word bank, lists and own cards', () => {
  test('stars a word, makes a list from it and practises that list', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, '/words?fixture=demo');
    await expect(page.getByRole('heading', { level: 1, name: 'Sözlər' })).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);

    await page.getByRole('main').getByRole('link').filter({ hasText: 'Öyrənilir' }).first().click();
    const star = page.getByRole('button', { name: 'Ulduzla' });
    await star.click();
    await expect(star).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: 'Siyahıya əlavə et' }).click();
    await page.getByLabel('Yeni siyahı yarat').fill('Müsahibə sözləri');
    await page.getByRole('button', { name: 'Siyahı yarat' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: /^Müsahibə sözləri/ })).toBeVisible();

    await page.getByRole('button', { name: /^Müsahibə sözləri/ }).click();
    await page.getByRole('link', { name: 'Siyahını təkrar et' }).click();
    await expect(page).toHaveURL(/\/review\?list=ls-/);
    await expect(page.getByRole('heading', { level: 1, name: 'Təkrar' })).toBeAttached();
    await expect(page.getByRole('button', { name: /Yoxla|Cavabı göstər/ })).toBeVisible();
  });

  test('adds an own word on a phone and meets it in the next review', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await gotoReady(page, '/words/new');
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await page.getByLabel(/^İngiliscə/).fill('ostrich');
    await page.getByLabel(/^Azərbaycanca mənası/).fill('dəvəquşu');
    await page.getByRole('button', { name: 'Kartı əlavə et' }).click();
    await expect(page).toHaveURL(/\/words\/cu-/);
    await expect(page.getByRole('heading', { level: 2, name: 'ostrich' })).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

    await gotoReady(page, '/review');
    await expect(page.getByText('dəvəquşu')).toBeVisible();
    await page.getByRole('textbox').first().fill('ostrich');
    await press(page, 'Yoxla');
    await expect(page.getByText('Düzdür')).toBeVisible();
  });
});

test.describe('@journey the mistake notebook and fix-it drills', () => {
  test('shows the most frequent mistake, drills it and removes what is now right', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, '/errors?fixture=mistakes');
    await expect(page.getByRole('heading', { level: 1, name: 'Səhv dəftəri' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(
      'Feilin şəxslə uyğunluğu',
    );
    expect(await seriousViolations(page)).toEqual([]);

    await page
      .getByRole('link', { name: /^Düzəlt/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/fixit\/agreement/);
    await finish(page, 40, 'Düzəliş tamamlandı');
    await press(page, 'Səhv dəftərinə qayıt');
    await expect(page).toHaveURL(/\/errors$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Səhv dəftəri' })).toBeVisible();
  });

  test('the fix-it block appears on Today and opens the drill', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, '/today?fixture=mistakes');
    const block = page.getByRole('listitem').filter({ hasText: 'Səhvləri düzəlt' });
    await expect(block).toBeVisible();
    await block.getByRole('link', { name: 'Başla' }).click();
    await expect(page).toHaveURL(/\/fixit\/agreement\?block=/);
    await expect(page.getByRole('button', { name: 'Yoxla' })).toBeVisible();
  });
});
