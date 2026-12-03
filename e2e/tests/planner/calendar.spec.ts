import { expect, test } from '@playwright/test';
import { STORAGE_STATE, readSeedMeta } from '../../support/accounts';
import { choosePlannerOption } from '../../support/helpers';

test.describe('calendar', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/calendar');
    await expect(page.getByText('Calendar / month view')).toBeVisible();
  });

  test('renders the summary, view switcher and waiting room', async ({ page }) => {
    const summary = page.getByRole('region', { name: 'Calendar summary' });
    await expect(summary).toBeVisible();

    for (const label of ['All posts', 'Drafts', 'In review', 'Queued', 'Published']) {
      await expect(summary.getByText(label, { exact: true })).toBeVisible();
    }

    await expect(
      page.getByRole('group', { name: 'Calendar view' }).getByRole('button', {
        name: 'Month',
        exact: true,
      }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('heading', { name: 'Unscheduled posts' })).toBeVisible();
    await expect(page.getByText('Waiting room')).toBeVisible();
  });

  test('switches between month, week and day views', async ({ page }) => {
    const viewSwitch = page.getByRole('group', { name: 'Calendar view' });

    await viewSwitch.getByRole('button', { name: 'Day', exact: true }).click();
    await expect(page.getByText('Calendar / day view')).toBeVisible();
    await expect(page.getByText('Agenda', { exact: true })).toBeVisible();

    await viewSwitch.getByRole('button', { name: 'Week', exact: true }).click();
    await expect(page.getByText('Calendar / week view')).toBeVisible();

    await viewSwitch.getByRole('button', { name: 'Month', exact: true }).click();
    await expect(page.getByText('Calendar / month view')).toBeVisible();
  });

  test('moves through periods and returns to today', async ({ page }) => {
    const title = page.getByRole('heading', { level: 1 });
    const currentTitle = await title.textContent();

    await page.getByRole('button', { name: 'Next period' }).click();
    await expect(title).not.toHaveText(currentTitle ?? '');

    await page.getByRole('button', { name: 'Previous period' }).click();
    await expect(title).toHaveText(currentTitle ?? '');

    await page.getByRole('button', { name: 'Next period' }).click();
    await page.getByRole('button', { name: 'Today' }).click();
    await expect(title).toHaveText(currentTitle ?? '');
  });

  test('filters by platform and clears the filter', async ({ page }) => {
    const reset = page.getByRole('button', { name: 'Reset' });
    const platformFilter = page.getByRole('group', { name: 'Filter by platform' });

    await platformFilter.getByRole('button', { name: /Instagram/ }).click();
    await expect(reset).toBeVisible();

    await platformFilter.getByRole('button', { name: /TikTok/ }).click();
    await expect(reset).toBeVisible();

    await reset.click();
    await expect(reset).toBeHidden();
  });

  test('filters by status with the custom select', async ({ page }) => {
    const statusSelect = page.getByRole('combobox', { name: 'Filter by status' });

    await choosePlannerOption(page, statusSelect, 'Draft');

    await expect(statusSelect).toContainText('Draft');
    await expect(page.getByRole('button', { name: 'Reset' })).toBeVisible();

    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(statusSelect).toContainText('All statuses');
  });

  test('switches the interface to Spanish and back to English', async ({ page }) => {
    await choosePlannerOption(page, page.getByRole('combobox', { name: 'Language' }), 'Español');

    await expect(page.getByText('Calendario / vista mensual')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();

    await choosePlannerOption(page, page.getByRole('combobox', { name: 'Idioma' }), 'English');

    await expect(page.getByText('Calendar / month view')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  });
});

test.describe('workspace switching', () => {
  // Maya belongs to both seeded workspaces in every seed version.
  test.use({ storageState: STORAGE_STATE.plannerMaya });

  test('switches workspace and updates the effective role', async ({ page }) => {
    const meta = readSeedMeta();
    await page.goto('/calendar');
    await expect(page.getByText('Calendar / month view')).toBeVisible();

    const workspaceSelect = page.getByRole('combobox', { name: 'Switch workspace' });

    await choosePlannerOption(page, workspaceSelect, 'Northlight Studio');
    await expect(workspaceSelect).toContainText('Northlight Studio');
    if (meta.mayaGroups.northlight) {
      await expect(page.locator('.sidebar__workspace-meta')).toContainText(
        meta.mayaGroups.northlight,
      );
    }

    await choosePlannerOption(page, workspaceSelect, 'Andes Coffee');
    await expect(workspaceSelect).toContainText('Andes Coffee');
    if (meta.mayaGroups.andes) {
      await expect(page.locator('.sidebar__workspace-meta')).toContainText(meta.mayaGroups.andes);
    }
  });

  test('selects a workspace from a deep link and removes the query parameter', async ({ page }) => {
    const andesId = readSeedMeta().mayaWorkspaceIds.andes;
    if (!andesId) {
      throw new Error('Andes workspace id is missing from the seed metadata.');
    }

    await page.goto(`/calendar?workspace=${andesId}`);
    await expect(page.getByText('Calendar / month view')).toBeVisible();

    const workspaceSelect = page.getByRole('combobox', { name: 'Switch workspace' });
    await expect(workspaceSelect).toContainText('Andes Coffee');
    await expect(page).toHaveURL(/\/calendar$/);
  });
});
