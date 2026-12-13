import { expect, test, type Page } from '@playwright/test';
import {
  DESKTOP,
  finish,
  gotoReady,
  horizontalOverflow,
  PHONE,
  press,
  seriousViolations,
  setPrefs,
} from './helpers';

interface NarDevWindow {
  narDev?: { seedDue(count: number): Promise<number> };
}

async function seedDue(page: Page, count: number): Promise<void> {
  await page.evaluate(
    (amount) => (window as unknown as NarDevWindow).narDev?.seedDue(amount),
    count,
  );
}

async function dueText(page: Page): Promise<string> {
  return (
    (await page
      .getByText(/kart hazırdır|Hələlik təkrar yoxdur/)
      .first()
      .textContent()) ?? ''
  );
}

test.describe('@smoke journey 1: a new learner starts', () => {
  test('onboards with the keyboard on a phone and finishes the first lesson', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await gotoReady(page, '/?fixture=none');
    await expect(page).toHaveURL(/\/welcome$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Xoş gəldin' })).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

    await press(page, 'Başla');
    await expect(page.getByRole('heading', { level: 1, name: 'Adın nədir?' })).toBeVisible();
    await page.getByRole('textbox', { name: 'Adın' }).focus();
    await page.keyboard.type('Aysel');
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await press(page, 'Davam et');

    const questions = [
      'Hansı tələffüzü dinləmək istəyirsən?',
      'Gündə nə qədər öyrənmək istəyirsən?',
      'Nə üçün öyrənirsən?',
      'Nə ilə maraqlanırsan?',
      'Haradan başlayaq?',
    ];
    for (const question of questions) {
      await expect(page.getByRole('heading', { level: 1, name: question })).toBeVisible();
      expect(await horizontalOverflow(page), question).toBeLessThanOrEqual(0);
      await press(page, 'Davam et');
    }

    await expect(page).toHaveURL(/\/learn\/l-a0-01-1$/);
    await finish(page);
    await expect(page.getByRole('button', { name: 'Növbəti dərs' })).toBeVisible();

    await page.goto('/today', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1, name: 'Bu gün' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Günün missiyası' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Başla|Davam et/ }).first()).toBeVisible();
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`every onboarding screen is accessible and never scrolls sideways in ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize(PHONE);
      await setPrefs(page, { theme });
      for (const path of [
        '/welcome',
        '/welcome/name',
        '/welcome/accent',
        '/welcome/goal',
        '/welcome/why',
        '/welcome/interests',
        '/welcome/level',
      ]) {
        await gotoReady(page, path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(await seriousViolations(page), path).toEqual([]);
        expect(await horizontalOverflow(page), path).toBeLessThanOrEqual(0);
      }
    });
  }

  test('the accent and target cards work with the arrow keys alone', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await gotoReady(page, '/welcome/accent');
    const us = page.getByRole('radio', { name: /Amerika/ });
    const uk = page.getByRole('radio', { name: /Britaniya/ });
    await us.focus();
    await page.keyboard.down('ArrowDown');
    await page.waitForTimeout(60);
    await page.keyboard.up('ArrowDown');
    await expect(uk).toBeChecked();
    await expect(uk).toBeFocused();
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(60);
    await page.keyboard.up('ArrowUp');
    await expect(us).toBeChecked();
    await expect(page.getByRole('button', { name: 'Nümunəni dinlə: Amerika (US)' })).toBeVisible();
  });

  test('the level check keeps its place after a reload and ends with a result that can be changed', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, '/welcome/level');
    await page.getByRole('radio', { name: /Səviyyəmi yoxla/ }).click();
    await press(page, 'Davam et');
    const progress = page.getByRole('progressbar', { name: 'Yoxlamanın gedişi' });
    await expect(progress).toHaveAttribute('aria-valuenow', '0');
    await page.keyboard.press('b');
    await expect(progress).toHaveAttribute('aria-valuenow', '1');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(progress).toHaveAttribute('aria-valuenow', '1');
    for (let answered = 1; answered < 5; answered += 1) {
      await page.keyboard.press('b');
      await expect(
        progress.or(page.getByRole('heading', { level: 1, name: 'Nəticə' })),
      ).toBeVisible();
    }
    await expect(page.getByRole('heading', { level: 1, name: 'Nəticə' })).toBeVisible();
    await expect(page.getByText('A0', { exact: true })).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
    await press(page, 'Bu bölmədən başla');
    await expect(page).toHaveURL(/\/learn\/l-a0-01-1$/);
  });
});

test.describe('@smoke journey 3: reviews come back on the right days', () => {
  test('a finished review leaves nothing due now and everything due weeks later', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.clock.install({ time: new Date('2026-12-10T08:00:00Z') });
    await page.clock.setFixedTime(new Date('2026-12-10T08:00:00Z'));
    await gotoReady(page, '/today');
    await seedDue(page, 6);
    await page.reload({ waitUntil: 'networkidle' });
    expect(await dueText(page)).toContain('6 kart hazırdır');

    await page.getByRole('link', { name: 'Təkrara başla' }).click();
    await expect(page).toHaveURL(/\/review/);
    await finish(page, 150, 'Təkrar tamamlandı');
    await expect(page.getByRole('heading', { name: 'Təkrar tamamlandı' })).toBeVisible();
    await expect(page.getByText('Növbəti 7 gün')).toBeVisible();
    await page.getByRole('button', { name: 'Bu gün səhifəsinə qayıt' }).click();
    await expect(page).toHaveURL(/\/today/);
    await expect(page.getByText('Hələlik təkrar yoxdur').first()).toBeVisible();

    await page.clock.setFixedTime(new Date('2027-02-10T08:00:00Z'));
    await page.reload({ waitUntil: 'networkidle' });
    expect(await dueText(page)).toContain('6 kart hazırdır');
  });

  test('the warm-up block opens a short review and is ticked off when it ends', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, '/map');
    await seedDue(page, 12);
    await page.goto('/today', { waitUntil: 'networkidle' });
    const lead = page.getByRole('listitem').filter({ hasText: 'İsinmə' });
    await expect(lead).toBeVisible();
    await lead.getByRole('link', { name: 'Başla' }).click();
    await expect(page).toHaveURL(/\/review\?warmup=1/);
    await finish(page, 150, 'Təkrar tamamlandı');
    await page.getByRole('button', { name: 'Bu gün səhifəsinə qayıt' }).click();
    await expect(
      page.getByRole('listitem').filter({ hasText: 'İsinmə' }).getByText('Tamamlanıb'),
    ).toBeAttached();
  });
});

test.describe('@smoke today never limits the learner', () => {
  for (const theme of ['light', 'dark'] as const) {
    test(`today is accessible and never scrolls sideways on a phone in ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize(PHONE);
      await setPrefs(page, { theme });
      await gotoReady(page, '/today?fixture=demo');
      await expect(page.getByRole('heading', { name: 'Günün missiyası' })).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    });
  }

  test('the short day button replaces the plan with a short one that survives a reload', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, '/today?fixture=demo');
    await page.getByRole('button', { name: 'Qısa gün' }).click();
    await expect(page.getByText(/Təxminən 1[0-5] dəq/)).toBeVisible();
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByText(/Təxminən 1[0-5] dəq/)).toBeVisible();
  });
});

test.describe('@journey the first full day', () => {
  test.setTimeout(300_000);

  test('a new learner onboards, finishes the whole mission of the first day and is offered more', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await gotoReady(page, '/?fixture=none');
    await press(page, 'Başla');
    await page.getByRole('textbox', { name: 'Adın' }).focus();
    await page.keyboard.type('Aysel');
    for (const next of ['accent', 'goal', 'why', 'interests', 'level']) {
      await press(page, 'Davam et');
      await expect(page).toHaveURL(new RegExp(`/welcome/${next}$`));
      await expect(page.locator('#main')).toBeFocused();
    }
    await press(page, 'Davam et');
    await expect(page).toHaveURL(/\/learn\/l-a0-01-1$/);
    await finish(page);
    await expect(page.getByRole('button', { name: 'Növbəti dərs' })).toBeEnabled();

    await page.goto('/today', { waitUntil: 'networkidle' });
    const block = page.getByRole('listitem').filter({ hasText: 'Yeni dərs' });
    await expect(block).toBeVisible();
    await block.getByRole('link', { name: 'Başla' }).click();
    await expect(page).toHaveURL(/\/learn\/l-a0-01-2$/);
    await finish(page);
    await press(page, 'Növbəti dərs');
    await expect(page).toHaveURL(/\/learn\/l-a0-01-3$/);
    await expect(page.getByRole('heading', { name: 'Dərs tamamlandı' })).toBeHidden();
    await finish(page);
    await expect(page.getByRole('button', { name: 'Növbəti dərs' })).toBeEnabled();

    await page.goto('/today', { waitUntil: 'networkidle' });
    await expect(
      page.getByRole('listitem').filter({ hasText: 'Yeni dərs' }).getByText('Tamamlanıb'),
    ).toBeAttached();
    await expect(page.getByRole('heading', { name: 'Davam etmək istəyirsən?' })).toBeVisible();
    await expect(page.getByText('Limit yoxdur. İstədiyin qədər öyrən.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Növbəti dərs' })).toHaveAttribute(
      'href',
      '/learn/l-a0-01-4',
    );
  });
});
