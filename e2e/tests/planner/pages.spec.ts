import { expect, test } from '@playwright/test';
import { choosePlannerOption } from '../../support/helpers';

test.describe('board', () => {
  test('renders the weekday board and filter controls', async ({ page }) => {
    await page.goto('/board');

    await expect(page.getByRole('heading', { name: 'Board', level: 1 })).toBeVisible();
    await expect(page.getByText('Weekday board')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Content board' })).toBeVisible();

    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) {
      await expect(page.getByRole('heading', { name: day, exact: true })).toBeVisible();
    }

    await expect(page.getByRole('combobox', { name: 'Month' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Year' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Status' })).toBeVisible();

    const cardBadges = page.locator('.kanban-card .badge');
    await expect(cardBadges.first()).toBeVisible();
    await expect(
      cardBadges.filter({ hasText: /BORRADOR|REVISIÓN|CAMBIOS|APROBADO|COLA|ENVIANDO|PUBLICADO|FALLIDO/ }),
    ).toHaveCount(0);
    await expect(
      cardBadges
        .filter({ hasText: /DRAFT|REVIEW|CHANGES|APPROVED|QUEUED|SENDING|PUBLISHED|FAILED/ })
        .first(),
    ).toBeVisible();
  });

  test('filters the board by status and month', async ({ page }) => {
    await page.goto('/board');
    await expect(page.getByRole('heading', { name: 'Board', level: 1 })).toBeVisible();

    const status = page.getByRole('combobox', { name: 'Status' });
    await choosePlannerOption(page, status, 'Published');
    await expect(status).toContainText('Published');

    const month = page.getByRole('combobox', { name: 'Month' });
    await choosePlannerOption(page, month, 'January');
    await expect(month).toContainText('January');
  });
});

test.describe('approvals', () => {
  test('renders the review desk and its counters', async ({ page }) => {
    await page.goto('/approvals');

    await expect(page.getByRole('heading', { name: 'Approvals', level: 1 })).toBeVisible();
    await expect(page.getByText('Review desk')).toBeVisible();

    const summary = page.getByRole('region', { name: 'Review summary' });
    await expect(summary).toBeVisible();
    await expect(summary.getByText('Waiting', { exact: true })).toBeVisible();
    await expect(summary.getByText('Needs changes', { exact: true })).toBeVisible();
    await expect(summary.getByText('Open notes', { exact: true })).toBeVisible();

    await expect(page.locator('.review-list, .review-empty')).toBeVisible();
  });
});

test.describe('metrics', () => {
  test('renders the workspace KPIs and pipeline', async ({ page }) => {
    await page.goto('/analytics');

    await expect(page.getByRole('heading', { name: 'Metrics', level: 1 })).toBeVisible();
    await expect(page.getByText('Workspace pulse')).toBeVisible();

    const kpis = page.getByRole('region', { name: 'Key figures' });
    await expect(kpis).toBeVisible();
    for (const label of [
      'Total posts',
      'Waiting for approval',
      'Published · 30 days',
      'Open feedback',
    ]) {
      await expect(kpis.getByText(label, { exact: true })).toBeVisible();
    }

    await expect(page.getByRole('heading', { name: 'Posts by status' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Upcoming queue' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Linked platforms' })).toBeVisible();

    await page.getByRole('button', { name: 'Refresh data' }).click();
    await expect(page.getByRole('button', { name: 'Refresh data' })).toBeEnabled();
  });
});
