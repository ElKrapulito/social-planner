import { expect, test } from '@playwright/test';

test.describe('admin overview', () => {
  test('renders platform figures, pipeline and activity', async ({ page }) => {
    await page.goto('/overview');

    await expect(page.getByRole('heading', { name: 'Overview', level: 1 })).toBeVisible();
    await expect(page.getByText('// control plane')).toBeVisible();

    const cards = page.locator('.stat-card');
    await expect(cards).toHaveCount(4);
    for (const title of ['Users', 'Workspaces', 'Posts', 'Queue status']) {
      await expect(cards.filter({ has: page.getByText(title, { exact: true }) })).toBeVisible();
    }

    await expect(page.getByText('Publishing pipeline', { exact: true })).toBeVisible();
    await expect(page.getByText('Latest activity', { exact: true })).toBeVisible();
    await expect(page.getByText('System notes', { exact: true })).toBeVisible();
    await expect(page.getByText('mongodb / mongoose')).toBeVisible();
    await expect(page.getByText('scheduled worker 30s')).toBeVisible();

    await page.getByRole('button', { name: /refresh/i }).click();
    await expect(page.getByRole('button', { name: /refresh/i })).toBeEnabled();
  });

  test('navigates the admin sections', async ({ page }) => {
    await page.goto('/overview');

    const adminNav = page.getByRole('navigation', { name: 'Admin sections' });

    for (const section of [
      { link: 'Users', heading: 'Users', url: /\/users$/ },
      { link: 'Workspaces', heading: 'Workspaces', url: /\/workspaces$/ },
      { link: 'Roles & permissions', heading: 'Roles & permissions', url: /\/roles$/ },
      { link: 'Overview', heading: 'Overview', url: /\/overview$/ },
    ]) {
      await adminNav.getByRole('link', { name: new RegExp(section.link) }).click();
      await expect(page).toHaveURL(section.url);
      await expect(page.getByRole('heading', { name: section.heading, level: 1 })).toBeVisible();
    }
  });
});
