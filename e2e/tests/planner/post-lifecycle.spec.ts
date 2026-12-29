import { expect, test } from '@playwright/test';
import { MEDIA_FILE, acceptNextDialog, toast, uniqueId } from '../../support/helpers';

test.describe('post lifecycle', () => {
  test('creates a post with media, submits it, approves it and publishes it', async ({ page }) => {
    const caption = uniqueId('E2E lifecycle post');

    await page.goto('/calendar');
    await page.getByRole('button', { name: 'New post' }).click();

    const composer = page.getByRole('dialog', { name: 'New post' });
    await expect(composer).toBeVisible();

    await composer.locator('input[type="file"]').first().setInputFiles(MEDIA_FILE);
    await expect(toast(page, 'Media uploaded.')).toBeVisible();
    await expect(composer.locator('.composer__preview img')).toBeVisible();

    await composer.getByRole('textbox', { name: /Caption/ }).fill(caption);
    await composer.getByRole('textbox', { name: /Hashtags/ }).fill('e2e automated');
    await composer.getByRole('textbox', { name: /Alt text/ }).fill('Playwright test poster');

    const instagram = composer.getByRole('button', { name: /Instagram Northlight Studio/i });
    await instagram.click();
    await expect(instagram).toHaveAttribute('aria-pressed', 'true');

    await composer.getByRole('button', { name: /Save & submit for approval/i }).click();

    await expect(composer).toBeHidden();
    await expect(toast(page, 'Post submitted for approval.')).toBeVisible();

    await page.getByRole('link', { name: 'Approvals' }).click();
    await expect(page.getByText('Review desk')).toBeVisible();

    const reviewRow = page.locator('.review-row').filter({ hasText: caption });
    await expect(reviewRow).toBeVisible();
    await reviewRow.click();

    const detail = page.getByRole('dialog', { name: 'Post review' });
    await expect(detail).toBeVisible();
    await expect(detail.getByText(caption)).toBeVisible();
    await expect(detail.locator('.detail__topline')).toContainText('Waiting for approval');

    await detail.getByRole('textbox', { name: /Approval note/ }).fill('Approved by Playwright.');
    await detail.getByRole('button', { name: 'Approve post' }).click();

    await expect(toast(page, 'Post approved.')).toBeVisible();
    await expect(detail.getByText('Approved by Playwright.')).toBeVisible();

    acceptNextDialog(page);
    await detail.getByRole('button', { name: 'Publish now' }).click();

    await expect(toast(page, 'Publishing finished.')).toBeVisible();
    await expect(detail.locator('.detail__topline')).toContainText('Published');
    await expect(detail.getByText('Publish results')).toBeVisible();
    await expect(detail.getByText('@northlight.studio').first()).toBeVisible();

    await detail.getByRole('button', { name: 'Close', exact: true }).click();
    await page.goto('/approvals');
    await expect(page.getByText(caption)).toHaveCount(0);
  });

  test('requires media before submitting for approval', async ({ page }) => {
    await page.goto('/calendar');
    await page.getByRole('button', { name: 'New post' }).click();

    const composer = page.getByRole('dialog', { name: 'New post' });
    await composer.getByRole('textbox', { name: /Caption/ }).fill('E2E validation without media');
    await composer.getByRole('button', { name: /Instagram Northlight Studio/i }).click();
    await composer.getByRole('button', { name: /Save & submit for approval/i }).click();

    await expect(
      composer.getByText('Upload an image or video before submitting for approval.'),
    ).toBeVisible();
    await expect(composer).toBeVisible();

    await composer.getByRole('button', { name: 'Cancel' }).click();
    await expect(composer).toBeHidden();
  });
});
