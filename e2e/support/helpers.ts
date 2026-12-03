import { resolve } from 'node:path';
import type { Locator, Page } from '@playwright/test';

export const MEDIA_FILE = resolve(__dirname, '..', 'fixtures', 'e2e-post.png');

/** Monotonic-ish suffix so parallel and repeated runs never collide. */
export function uniqueId(prefix: string): string {
  return `${prefix} ${Date.now().toString(36)}`;
}

/** Planner and admin toasts share text rendering but use different host classes. */
export function toast(page: Page, text: string | RegExp): Locator {
  return page.locator('.toast, .admin-toast').filter({ hasText: text });
}

/** Accepts the next native confirm() dialog (publish, delete, disconnect...). */
export function acceptNextDialog(page: Page): void {
  page.once('dialog', (dialog) => dialog.accept());
}

/** Opens a ui-lib select and picks an option by its visible label. */
export async function choosePlannerOption(
  page: Page,
  trigger: Locator,
  option: string | RegExp,
): Promise<void> {
  await trigger.click();
  await page.getByRole('option', { name: option }).click();
}
