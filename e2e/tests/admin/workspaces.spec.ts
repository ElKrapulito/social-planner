import { expect, test } from '@playwright/test';
import { readSeedMeta } from '../../support/accounts';

test.describe('workspace registry', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/workspaces');
    await expect(page.getByRole('heading', { name: 'Workspaces', level: 1 })).toBeVisible();
  });

  test('opens the workspace inspector with members, channels and groups', async ({ page }) => {
    const card = page.locator('.workspace-card').filter({ hasText: 'Northlight Studio' });
    await expect(card).toBeVisible();

    const seed = readSeedMeta();
    await expect(card).toContainText(seed.variant === 'current' ? '2 managers' : '1 managers');

    await card.getByRole('button', { name: /inspect workspace/i }).click();

    const dialog = page.getByRole('dialog', { name: 'Workspace inspector' });
    await expect(dialog).toBeVisible();

    const plannerLink = dialog.getByRole('link', { name: /open in planner/i });
    await expect(plannerLink).toBeVisible();
    await expect(plannerLink).toHaveAttribute('href', /\/calendar\?workspace=/);
    const northlightId = seed.mayaWorkspaceIds.northlight;
    if (!northlightId) {
      throw new Error('Northlight workspace id is missing from the seed metadata.');
    }
    await expect(plannerLink).toHaveAttribute(
      'href',
      new RegExp(`/calendar\\?workspace=${northlightId}$`),
    );
    await expect(plannerLink).toHaveAttribute('target', '_blank');
    await expect(plannerLink).toHaveAttribute('rel', 'noopener');

    for (const heading of [
      'Workspace managers',
      'Members',
      'Linked channels',
      'Permission groups',
    ]) {
      await expect(dialog.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    }

    await expect(dialog.getByText('@northlight.studio').first()).toBeVisible();
    await expect(dialog.getByText('Managers', { exact: true }).first()).toBeVisible();
    await expect(dialog.getByText('maya@theplanner.dev').first()).toBeVisible();

    await dialog.getByRole('button', { name: '[ close ]' }).click();
    await expect(dialog).toBeHidden();
  });

  test('opens the create workspace dialog', async ({ page }) => {
    await page.getByRole('button', { name: /new workspace/i }).click();

    const dialog = page.getByRole('dialog', { name: 'Create workspace' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Workspace name')).toBeVisible();
    await expect(dialog.getByLabel('Description (optional)')).toBeVisible();
    await expect(dialog.getByLabel('Owner email (optional)')).toBeVisible();

    await dialog.getByRole('button', { name: '[ cancel ]' }).click();
    await expect(dialog).toBeHidden();
  });
});
