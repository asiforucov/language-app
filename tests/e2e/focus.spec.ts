import { expect, test } from '@playwright/test';
import { gotoReady, horizontalOverflow, seriousViolations } from './helpers';

test.describe('@smoke focus layout', () => {
  test('actions align with the stage at tablet width', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await gotoReady(page, '/dev/focus');
    const check = page.getByRole('button', { name: 'Yoxla' });
    const stage = page.locator('main > div');
    const [checkBox, stageBox] = await Promise.all([check.boundingBox(), stage.boundingBox()]);
    expect(checkBox).not.toBeNull();
    expect(stageBox).not.toBeNull();
    const checkRight = (checkBox?.x ?? 0) + (checkBox?.width ?? 0);
    const stageRight = (stageBox?.x ?? 0) + (stageBox?.width ?? 0);
    expect(stageRight - checkRight).toBeLessThan(40);
  });

  test('keyboard hints are real controls: H, T and the buttons work', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoReady(page, '/dev/focus');
    await page.keyboard.press('h');
    await expect(page.getByText('Bu söz iş yerində')).toBeVisible();
    await page.keyboard.press('t');
    await expect(page.getByText('Mənim iş yoldaşım Bakıdandır.')).toBeVisible();
    await page.getByRole('button', { name: 'Tərcümə' }).click();
    await expect(page.getByText('Mənim iş yoldaşım Bakıdandır.')).toBeHidden();
  });

  test('Space on a focused choice selects it instead of triggering the listen shortcut', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoReady(page, '/dev/focus');
    const choice = page.getByRole('radio', { name: /müəllim/ });
    await choice.focus();
    await page.keyboard.press('Space');
    await expect(choice).toBeChecked();
  });

  test('the feedback sheet replaces the action bar and never hides the answer on a small phone', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await gotoReady(page, '/dev/focus');
    await page.getByRole('radio', { name: /müəllim/ }).click();
    await page.getByRole('button', { name: 'Yoxla' }).click();
    const feedback = page.getByRole('status').filter({ hasText: 'Hələ yox' });
    await expect(feedback).toBeVisible();
    await expect(page.getByRole('button', { name: 'Növbəti' })).toBeVisible();
    const lastChoice = page.getByRole('radio', { name: /dost/ });
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    const [choiceBox, feedbackBox] = await Promise.all([
      lastChoice.boundingBox(),
      feedback.boundingBox(),
    ]);
    expect((choiceBox?.y ?? 0) + (choiceBox?.height ?? 0)).toBeLessThanOrEqual(feedbackBox?.y ?? 0);
    const answerText = page.getByText('Düzgün cavab');
    const answerBox = await answerText.boundingBox();
    expect((answerBox?.y ?? 0) + (answerBox?.height ?? 0)).toBeLessThanOrEqual(640);
    expect(await seriousViolations(page)).toEqual([]);
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
    await page.getByRole('button', { name: 'Növbəti' }).click();
    await expect(page.getByRole('button', { name: 'Yoxla' })).toBeVisible();
  });

  test('phone shows touch tools and skip next to the main action', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await gotoReady(page, '/dev/focus');
    await expect(page.getByRole('button', { name: 'İpucu' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tərcümə' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Keç' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Yoxla' })).toBeVisible();
  });
});
