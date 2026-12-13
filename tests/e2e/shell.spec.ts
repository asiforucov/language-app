import { expect, test } from '@playwright/test';
import {
  APP_ROUTES,
  DESKTOP,
  FOCUS_ROUTES,
  PHONE,
  gotoReady,
  horizontalOverflow,
  seriousViolations,
  setPrefs,
} from './helpers';

test.describe('@smoke shell on desktop', () => {
  test.use({ viewport: DESKTOP });

  test('redirects to Today and shows rail, search and level badge', async ({ page }) => {
    await gotoReady(page, '/?fixture=demo');
    await expect(page).toHaveURL(/\/today/);
    await expect(page.getByRole('heading', { level: 1, name: 'Bu gün' })).toBeVisible();
    const rail = page.getByRole('navigation', { name: 'Əsas menyu' });
    await expect(rail.getByRole('link')).toHaveCount(14);
    await expect(rail.getByRole('link', { name: 'Bu gün' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByRole('navigation', { name: 'Əsas bölmələr' })).toBeHidden();
    await expect(page.getByLabel('Səviyyə: A1')).toBeVisible();
    await expect(rail.getByLabel('Təkrar üçün 62 kart var')).toHaveText('62');
  });

  test('keyboard: skip link, route focus, palette, shortcuts and focus return', async ({
    page,
  }) => {
    await gotoReady(page, '/today');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Əsas məzmuna keç' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();

    await page.getByRole('link', { name: 'Sözlər' }).first().focus();
    await page.keyboard.press('Control+k');
    const combobox = page.getByRole('combobox', { name: 'Səhifə və ya əmr axtar' });
    await expect(combobox).toBeFocused();
    await combobox.fill('statis');
    await expect(page.getByRole('option', { name: 'Statistika' })).toHaveCount(1);
    await expect(page.getByRole('option').first()).toHaveText('Statistika');
    await page.keyboard.press('Escape');
    await expect(combobox).toBeHidden();
    await expect(page.getByRole('link', { name: 'Sözlər' }).first()).toBeFocused();

    await page.keyboard.press('?');
    const help = page.getByRole('dialog', { name: 'Qısa yollar' });
    await expect(help).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(help).toBeHidden();

    await page.keyboard.press('g');
    await page.keyboard.press('m');
    await expect(page).toHaveURL(/\/map$/);
    await expect(page.locator('#main')).toBeFocused();
    await expect(page).toHaveTitle('Yol xəritəsi | NarEnglish');
  });

  test('search button opens the palette and Enter opens the page', async ({ page }) => {
    await gotoReady(page, '/today');
    await page.getByRole('button', { name: 'Axtar' }).click();
    await page.getByRole('combobox').fill('parametr');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/settings/);
  });

  test('collapsing the rail keeps navigation usable and remembers the choice', async ({ page }) => {
    await gotoReady(page, '/today');
    await page.getByRole('button', { name: 'Menyunu daralt' }).click();
    const rail = page.getByRole('navigation', { name: 'Əsas menyu' });
    await expect(rail.getByRole('link', { name: 'Təkrar' })).toBeVisible();
    await expect
      .poll(() =>
        page
          .locator('aside')
          .first()
          .evaluate((element) => element.getBoundingClientRect().width),
      )
      .toBeLessThan(100);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Menyunu aç' })).toBeVisible();
    await rail.getByRole('link', { name: 'Yol xəritəsi' }).click();
    await expect(page).toHaveURL(/\/map$/);
  });
});

test.describe('@smoke shell on phone', () => {
  test.use({ viewport: PHONE, hasTouch: true });

  test('bottom tabs replace the rail and navigate between sections', async ({ page }) => {
    await gotoReady(page, '/today?fixture=demo');
    const tabs = page.getByRole('navigation', { name: 'Əsas bölmələr' });
    await expect(tabs.getByRole('link')).toHaveCount(5);
    await expect(page.getByRole('navigation', { name: 'Əsas menyu' })).toBeHidden();
    await expect(tabs.getByRole('link', { name: /Bu gün/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await tabs.getByRole('link', { name: /Kəşf et/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Kəşf et' })).toBeVisible();
    await page
      .getByRole('link', { name: /Qrammatika/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/grammar$/);
    await expect(tabs.getByRole('link', { name: /Kəşf et/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  test('touch targets in the tab bar and top bar are at least 44 px', async ({ page }) => {
    await gotoReady(page, '/today');
    const boxes = await page
      .locator('nav[aria-label="Əsas bölmələr"] a, button[aria-label="Axtar"]')
      .evaluateAll((elements) =>
        elements.map((element) => {
          const rect = element.getBoundingClientRect();
          return { w: rect.width, h: rect.height };
        }),
      );
    expect(boxes.length).toBeGreaterThanOrEqual(6);
    for (const box of boxes) {
      expect(box.w).toBeGreaterThanOrEqual(44);
      expect(box.h).toBeGreaterThanOrEqual(44);
    }
  });

  for (const route of [...APP_ROUTES, ...FOCUS_ROUTES]) {
    test(`no horizontal scroll on ${route}`, async ({ page }) => {
      await gotoReady(page, route);
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    });
  }
});

test.describe('@smoke accessibility', () => {
  test.use({ viewport: DESKTOP });

  for (const route of [...APP_ROUTES, ...FOCUS_ROUTES]) {
    test(`axe is clean on ${route}`, async ({ page }) => {
      await gotoReady(page, route);
      expect(await seriousViolations(page)).toEqual([]);
    });
  }

  for (const route of ['/today', '/explore', '/dev/focus']) {
    test(`axe is clean in dark mode on ${route}`, async ({ page }) => {
      await setPrefs(page, { theme: 'dark' });
      await gotoReady(page, route);
      expect(await seriousViolations(page)).toEqual([]);
    });
  }
});

test.describe('@smoke preferences', () => {
  test('stored theme, size and calm mode apply before the app renders', async ({ page }) => {
    await setPrefs(page, { theme: 'dark', size: 'xl', calm: true });
    await page.goto('/today', { waitUntil: 'domcontentloaded' });
    const state = await page.evaluate(() => ({
      theme: document.documentElement.dataset['theme'],
      size: document.documentElement.dataset['size'],
      calm: document.documentElement.dataset['calm'],
      font: getComputedStyle(document.documentElement).fontSize,
    }));
    expect(state).toEqual({ theme: 'dark', size: 'xl', calm: 'true', font: '20px' });
    await gotoReady(page, '/today');
    const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(background).toBe('rgb(18, 19, 31)');
    const transition = await page
      .getByRole('link', { name: 'Başla' })
      .first()
      .evaluate((element) => getComputedStyle(element).transitionDuration);
    expect(Number.parseFloat(transition)).toBeLessThan(0.001);
  });

  test('system dark preference is followed when the theme is automatic', async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: 'dark' });
    const page = await context.newPage();
    await gotoReady(page, '/today');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await context.close();
  });

  test('changing the theme in the palette persists across a reload', async ({ page }) => {
    await gotoReady(page, '/today');
    await page.keyboard.press('Control+k');
    await page.getByRole('combobox').fill('qaranl');
    await page.getByRole('option', { name: 'Görünüş: Qaranlıq' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});

test.describe('@smoke privacy', () => {
  test('never asks for the microphone', async ({ page }) => {
    await page.addInitScript(() => {
      const calls: string[] = [];
      Object.defineProperty(window, '__micCalls', { value: calls });
      if (navigator.mediaDevices) {
        navigator.mediaDevices.getUserMedia = () => {
          calls.push('getUserMedia');
          return Promise.reject(new Error('blocked'));
        };
      }
    });
    for (const route of ['/today', '/lab/speak', '/dev/ui']) await gotoReady(page, route);
    const calls = await page.evaluate(
      () => (window as unknown as { __micCalls: string[] }).__micCalls,
    );
    expect(calls).toEqual([]);
  });
});
