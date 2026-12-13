import { expect, test } from '@playwright/test';
import {
  DESKTOP,
  PHONE,
  gotoReady,
  horizontalOverflow,
  seriousViolations,
  setPrefs,
} from './helpers';

for (const theme of ['light', 'dark'] as const) {
  for (const [label, size] of [
    ['phone', PHONE],
    ['desktop', DESKTOP],
  ] as const) {
    test.describe(`@smoke gallery ${theme} ${label}`, () => {
      test.use({ viewport: size });

      test('renders every section without overflow and passes axe', async ({ page }) => {
        await setPrefs(page, { theme });
        await gotoReady(page, '/dev/ui?fixture=demo');
        for (const heading of [
          'Preview controls',
          'Colour and type tokens',
          'Buttons',
          'Form controls',
          'Feedback',
          'Panels',
          'Overlays and navigation',
          'Learning composites',
        ]) {
          await expect(page.getByRole('heading', { level: 2, name: heading })).toBeVisible();
        }
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
        expect(await seriousViolations(page)).toEqual([]);
      });
    });
  }
}

test.describe('@smoke gallery interactions', () => {
  test.use({ viewport: DESKTOP });

  test('overlays open, pass axe, close with Escape and return focus', async ({ page }) => {
    await gotoReady(page, '/dev/ui');
    for (const [name, role] of [
      ['Dialog', 'dialog'],
      ['Confirm', 'alertdialog'],
      ['Sheet', 'dialog'],
    ] as const) {
      const trigger = page.getByRole('button', { name, exact: true });
      await trigger.click();
      const overlay = page.getByRole(role);
      await expect(overlay).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(overlay).toBeHidden();
      await expect(trigger).toBeFocused();
    }
  });

  test('type to confirm keeps the destructive action locked', async ({ page }) => {
    await gotoReady(page, '/dev/ui');
    await page.getByRole('button', { name: 'Type to confirm', exact: true }).click();
    const confirm = page.getByRole('button', { name: 'Delete all progress' });
    await expect(confirm).toBeDisabled();
    await page.getByLabel('Type SIL to confirm').fill('SIL');
    await expect(confirm).toBeEnabled();
  });

  test('popover, tabs, checkbox, switch and radio cards respond to the keyboard', async ({
    page,
  }) => {
    await gotoReady(page, '/dev/ui');
    await page.getByRole('button', { name: 'Popover', exact: true }).click();
    await expect(page.getByText('A popover holds learning content')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('A popover holds learning content')).toBeHidden();

    await page.getByRole('tab', { name: 'Words' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Grammar' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    const child = page.getByRole('checkbox', { name: 'Child one' });
    await child.focus();
    await page.keyboard.press('Space');
    await expect(child).not.toBeChecked();
    await expect(page.getByRole('checkbox', { name: /Parent/ })).toHaveAttribute(
      'aria-checked',
      'false',
    );

    const plan = page.getByRole('radio', { name: /60 min/ });
    await plan.focus();
    await page.keyboard.down('ArrowLeft');
    await expect(page.getByRole('radio', { name: /20 min/ })).toBeChecked();
    await page.keyboard.up('ArrowLeft');
  });

  test('the interface level switch changes navigation language progressively', async ({ page }) => {
    await gotoReady(page, '/dev/ui');
    await page.getByRole('radio', { name: 'A2', exact: true }).click();
    await expect(page.getByText('Button', { exact: false }).first()).toBeAttached();
    await page.getByRole('radio', { name: 'B1', exact: true }).click();
    await page.getByRole('button', { name: 'Continue' }).first().waitFor();
    await page.getByRole('radio', { name: 'A0', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Davam et' }).first()).toBeVisible();
  });

  test('toasts appear above the content and can be dismissed', async ({ page }) => {
    await gotoReady(page, '/dev/ui');
    await page.getByRole('button', { name: 'With undo' }).click();
    const toast = page.getByRole('status').filter({ hasText: 'Geri alındı' });
    await expect(toast).toBeVisible();
    await page.getByRole('button', { name: 'Bildirişi bağla' }).click();
    await expect(toast).toBeHidden();
  });
});
