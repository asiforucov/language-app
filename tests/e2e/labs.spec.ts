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

interface MicWindow {
  __mic?: number;
}

test.describe('@journey 6: the writing studio', () => {
  test('a draft autosaves and survives a reload, the checker flags a mistake and the rubric completes', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, '/lab/write/t-request-email');
    const box = page.getByRole('textbox', { name: 'Mətnini bura yaz' });
    await expect(box).toHaveValue(/Can you send me the ___/);
    await expect(page.getByRole('button', { name: 'Bitirdim, nümunəyə bax' })).toBeDisabled();

    const text =
      'Hello Leyla, I am agree. Can you send me the file, please? It is more better. I need it by Friday. Thank you!';
    await box.fill(text);
    await expect(page.getByText('I am agree', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Qaralama saxlanıldı')).toBeVisible({ timeout: 6000 });

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByRole('textbox', { name: 'Mətnini bura yaz' })).toHaveValue(text);

    await press(page, 'Bitirdim, nümunəyə bax');
    await expect(page.getByText('Nümunə mətn')).toBeVisible();
    await page.getByRole('radio', { name: /Çətin oldu/ }).click();
    await press(page, 'Qiymətləndirməni saxla');
    await expect(page.getByText('Qiymətləndirmə saxlanıldı').first()).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);

    await gotoReady(page, '/errors');
    await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
  });

  test('the writing studio hub is usable on a phone without sideways scrolling', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await gotoReady(page, '/lab/write');
    await expect(page.getByRole('heading', { level: 1, name: 'Yaz' })).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    expect(await seriousViolations(page)).toEqual([]);
  });
});

test.describe('@journey the labs', () => {
  test('a number practice in the listening lab runs to its summary', async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, '/lab/listen');
    await page.getByRole('button', { name: 'Telefon' }).click();
    await page.locator('a[href="/practice/listen/numbers?kind=phone"]').click();
    await expect(page).toHaveURL(/\/practice\/listen\/numbers\?kind=phone/);
    await finish(page, 60, 'Məşq tamamlandı');
    await press(page, 'Laboratoriyaya qayıt');
    await expect(page).toHaveURL(/\/lab\/listen$/);
  });

  test('the sound library opens a sound with its diagram and starts its practice', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, '/lab/pronounce');
    await page.getByText('think', { exact: true }).click();
    await expect(page.getByRole('img', { name: 'Ağız diaqramı: θ' })).toBeVisible();
    await page.getByRole('link', { name: 'Bu səsi məşq et' }).first().click();
    await expect(page).toHaveURL(/\/practice\/pronounce\/pairs\?kind=theta/);
    await expect(page.getByText('Hansı sözü eşitdin?')).toBeVisible();
  });
});

test.describe('@journey 13: no microphone', () => {
  test('the speaking studio never asks for the microphone', async ({ page }) => {
    await page.addInitScript(() => {
      const win = window as unknown as MicWindow;
      win.__mic = 0;
      const devices = navigator.mediaDevices as MediaDevices | undefined;
      if (devices) {
        const original = devices.getUserMedia.bind(devices);
        devices.getUserMedia = (...args: Parameters<MediaDevices['getUserMedia']>) => {
          win.__mic = (win.__mic ?? 0) + 1;
          return original(...args);
        };
      }
    });
    await page.setViewportSize(DESKTOP);
    for (const path of [
      '/lab/speak',
      '/lab/listen',
      '/lab/pronounce',
      '/lab/write',
      '/words',
      '/today',
    ]) {
      await gotoReady(page, `${path}${path === '/today' ? '' : ''}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    }
    await gotoReady(page, '/practice/speak/say?fixture=mistakes');
    await page
      .getByRole('button', { name: 'Dedim, cavabı göstər' })
      .first()
      .click()
      .catch(() => undefined);
    expect(await page.evaluate(() => (window as unknown as MicWindow).__mic)).toBe(0);
  });
});
