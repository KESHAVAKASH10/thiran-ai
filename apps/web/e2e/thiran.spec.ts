import { test, expect } from '@playwright/test';

test.describe('Thiran AI E2E User Journeys', () => {
  test('Home -> Sample -> Evidence -> Assess -> Back restores theme and scroll position', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'home');

    // Scroll down to "See how Thiran works"
    const sampleHeading = page.getByRole('heading', { name: /See how Thiran works/i });
    await sampleHeading.scrollIntoViewIfNeeded();
    const scrollBeforeLeave = await page.evaluate(() => window.scrollY);
    expect(scrollBeforeLeave).toBeGreaterThan(100);

    await page.getByRole('tab', { name: /Review the evidence/i }).click();
    await page.getByRole('link', { name: /Continue to Assess Workspace/i }).click();

    await expect(page).toHaveURL(/\/assess/);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'assess');

    // Browser Back restores Home theme & scroll position
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'home');
    await page.waitForTimeout(150);
    const restoredScroll = await page.evaluate(() => window.scrollY);
    expect(restoredScroll).toBeGreaterThan(80);
  });

  test('Direct route refresh preserves palette and language switch persists across navigation', async ({
    page,
  }) => {
    await page.goto('/discover');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'discover');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'discover');

    await page.getByTestId('language-switcher').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ta');

    await page.goto('/learn');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'learn');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ta');
  });
});
