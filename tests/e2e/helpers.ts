import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const PHONE = { width: 360, height: 740 } as const;
export const DESKTOP = { width: 1280, height: 800 } as const;

export const APP_ROUTES = [
  '/today',
  '/explore',
  '/me',
  '/map',
  '/level/a1',
  '/unit/u-a1-01',
  '/words',
  '/words/new',
  '/words/w-door',
  '/dictionary',
  '/grammar',
  '/grammar/g-be',
  '/lab/listen',
  '/lab/pronounce',
  '/lab/speak',
  '/lab/read',
  '/lab/read/st-a1-01',
  '/lab/write',
  '/lab/write/t-intro-email',
  '/games',
  '/games/speed',
  '/tools/business',
  '/tools/it',
  '/media',
  '/errors',
  '/passport',
  '/stats',
  '/settings',
  '/settings/learning',
  '/settings/sound',
  '/settings/look',
  '/settings/reminders',
  '/settings/data',
  '/settings/offline',
  '/settings/about',
  '/verbs',
  '/phrasal',
  '/cheats',
  '/cheats?sheet=verbs',
  '/journal',
  '/help',
  '/credits',
  '/nowhere',
] as const;

export const FOCUS_ROUTES = [
  '/learn/l-1',
  '/review',
  '/fixit/agreement',
  '/practice/listen/numbers?kind=price',
  '/practice/pronounce/pairs?kind=all',
  '/practice/verbs',
  '/practice/phrasal',
  '/checkpoint/a1',
  '/welcome',
  '/dev/focus',
] as const;

export type Theme = 'light' | 'dark';

export async function setPrefs(page: Page, prefs: Record<string, unknown>): Promise<void> {
  await page.addInitScript((value) => {
    window.localStorage.setItem('narenglish:ui', JSON.stringify(value));
  }, prefs);
}

function withFixture(path: string): string {
  if (path.includes('fixture=') || path.startsWith('/welcome') || path.startsWith('/dev/')) {
    return path;
  }
  return `${path}${path.includes('?') ? '&' : '?'}fixture=onboarded`;
}

export async function gotoReady(page: Page, path: string): Promise<void> {
  await page.goto(withFixture(path), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
}

export async function seriousViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map(
      (violation) =>
        `${violation.id}: ${violation.nodes
          .slice(0, 3)
          .map((node) => node.target.join(' '))
          .join(' | ')}`,
    );
}

export async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

export async function press(page: Page, name: string | RegExp): Promise<void> {
  const button = page.getByRole('button', { name });
  await expect(button).toBeEnabled();
  await button.focus();
  await page.keyboard.press('Enter');
}

async function feedbackThenNext(page: Page): Promise<void> {
  await press(page, 'Yoxla');
  await page.getByRole('button', { name: /^(Növbəti|Bitir)$/ }).waitFor();
  await press(page, /^(Növbəti|Bitir)$/);
}

async function rate(page: Page): Promise<void> {
  const group = page.getByRole('radiogroup', { name: 'Özünü qiymətləndir' });
  await group.getByRole('radio').first().focus();
  await page.keyboard.press('Space');
}

export async function playStep(page: Page): Promise<void> {
  const reveal = page.getByRole('button', { name: 'Cavabı göstər' });
  if (await reveal.isVisible()) {
    await press(page, 'Cavabı göstər');
    await expect(reveal).toBeHidden();
    return;
  }
  const check = page.getByRole('button', { name: 'Yoxla' });
  if (!(await check.isVisible())) {
    await press(page, 'Davam et');
    return;
  }
  const stage = page.locator('main');
  const talk = page.getByRole('button', { name: /danışmağa başla/ });
  const said = page.getByRole('button', { name: 'Dedim, modeli dinlə' });
  if (await talk.isVisible()) {
    await press(page, /danışmağa başla/);
    await press(page, 'Danışmağı bitirdim');
    await rate(page);
  } else if (await said.isVisible()) {
    await press(page, 'Dedim, modeli dinlə');
    await rate(page);
  } else if (await page.getByRole('textbox', { name: 'Mətnini bura yaz' }).isVisible()) {
    await page.getByRole('textbox', { name: 'Mətnini bura yaz' }).focus();
    await page.keyboard.type("Hi, I'm Kamran. I'm from Baku.");
    await rate(page);
  } else if (await page.getByRole('textbox').first().isVisible()) {
    await page.getByRole('textbox').first().focus();
    await page.keyboard.type('a');
    if (await page.getByRole('textbox', { name: 'Düzgün sözü yaz' }).count()) {
      await page.getByRole('textbox', { name: 'Düzgün sözü yaz' }).type('is');
    }
  } else if (await page.getByRole('group', { name: 'Sol sütun' }).isVisible()) {
    const left = page.getByRole('group', { name: 'Sol sütun' }).getByRole('button');
    const right = page.getByRole('group', { name: 'Sağ sütun' }).getByRole('button');
    const pairs = await left.count();
    for (let index = 0; index < pairs; index += 1) {
      await left.nth(index).focus();
      await page.keyboard.press('Enter');
      await right.nth(index).focus();
      await page.keyboard.press('Enter');
    }
  } else if (await page.getByRole('group', { name: 'Sözlər' }).isVisible()) {
    const pool = page.getByRole('group', { name: 'Sözlər' }).getByRole('button');
    for (
      let guard = 0;
      guard < 12 && (await check.isDisabled()) && (await pool.count()) > 0;
      guard += 1
    ) {
      await pool.first().focus();
      await page.keyboard.press('Enter');
    }
  } else if (await page.getByRole('radio').first().isVisible()) {
    await page.keyboard.press('1');
  } else {
    await stage.getByRole('button').first().focus();
    await page.keyboard.press('Enter');
    if (await page.getByRole('textbox', { name: 'Düzgün sözü yaz' }).count()) {
      await page.getByRole('textbox', { name: 'Düzgün sözü yaz' }).type('is');
    }
  }
  await feedbackThenNext(page);
}

export async function finish(
  page: Page,
  limit = 150,
  heading: string = 'Dərs tamamlandı',
): Promise<void> {
  const done = page.getByRole('heading', { name: heading });
  for (let turn = 0; turn < limit; turn += 1) {
    if (await done.isVisible()) return;
    await playStep(page);
  }
  throw new Error('The lesson did not end');
}
