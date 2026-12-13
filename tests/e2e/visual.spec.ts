import { expect, test } from '@playwright/test';
import { DESKTOP, PHONE, gotoReady, setPrefs } from './helpers';

const SCREENS = [
  { name: 'today', path: '/today?fixture=demo', fullPage: false },
  { name: 'explore', path: '/explore?fixture=demo', fullPage: false },
  { name: 'focus', path: '/dev/focus?fixture=demo', fullPage: false },
  { name: 'gallery', path: '/dev/ui?fixture=demo', fullPage: true },
] as const;

for (const theme of ['light', 'dark'] as const) {
  for (const [label, size] of [
    ['360', PHONE],
    ['1280', DESKTOP],
  ] as const) {
    for (const screen of SCREENS) {
      test(`@visual ${screen.name} ${label} ${theme}`, async ({ page }) => {
        await page.setViewportSize(size);
        await setPrefs(page, { theme });
        await page.clock.setFixedTime(new Date('2026-12-10T10:00:00Z'));
        await gotoReady(page, screen.path);
        await expect(page).toHaveScreenshot(`${screen.name}-${label}-${theme}.png`, {
          fullPage: screen.fullPage,
          animations: 'disabled',
          caret: 'hide',
        });
      });
    }
  }
}
