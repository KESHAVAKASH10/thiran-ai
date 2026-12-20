import { test, expect } from '@playwright/test';

test.describe('Member 3 Visualization & Interactive Journeys', () => {
  test('Homepage stays free of 3D chunks until View in 3D; 2D/3D switch preserves exact time & selected evidence', async ({
    page,
  }) => {
    const threeRequests: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (
        url.includes('three-viewer') ||
        url.includes('DigitalTwin3D') ||
        url.includes('Arena3DCanvas') ||
        url.includes('SpacePlanner3DCanvas')
      ) {
        threeRequests.push(url);
      }
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(/Sample session/i).first()).toBeVisible();
    expect(threeRequests).toHaveLength(0);

    // Sample controls: switch to See the movement then Review the evidence
    await page.getByRole('tab', { name: /See the movement/i }).click();
    await expect(page.getByText(/Landmark playback/i).first()).toBeVisible();

    await page.getByRole('tab', { name: /Review the evidence/i }).click();
    await page.getByRole('link', { name: /Continue to Assess Workspace/i }).click();
    await expect(page).toHaveURL(/\/assess/);

    // Assess arrives in completed sample stage; still no 3D chunk loaded before View in 3D
    expect(threeRequests).toHaveLength(0);

    const markers = page.locator('[data-testid^="timeline-marker-"]');
    await expect(markers.first()).toBeVisible();
    await markers.nth(1).click();

    const slider = page.getByRole('slider').first();
    const sliderTimeBefore = await slider.inputValue();
    const detail = page.getByTestId('selected-evidence-detail');
    await expect(detail).toBeVisible();
    const timeTextBefore = (await detail.textContent()) ?? '';

    // Open 3D Digital Movement Twin, test camera presets when WebGL active, and return to 2D preserving time & evidence
    await page.getByTestId('toggle-3d-viewer').click();
    await expect(page.getByTestId('selected-evidence-detail')).toBeVisible();
    await expect(page.getByTestId('selected-evidence-detail')).toHaveText(timeTextBefore);
    await expect(slider).toHaveValue(sliderTimeBefore);

    const frontBtn = page.getByTestId('twin-view-front');
    if (await frontBtn.isVisible().catch(() => false)) {
      await frontBtn.click();
      await page.getByTestId('twin-view-side').click();
      await page.getByTestId('twin-view-orbit').click();
      await page.getByTestId('twin-view-reset').click();
    }

    await page.getByTestId('toggle-3d-viewer').click();
    await expect(page.getByTestId('selected-evidence-detail')).toHaveText(timeTextBefore);
    await expect(slider).toHaveValue(sliderTimeBefore);
  });

  test('3D unavailable fallback keeps motion timeline and evidence details working', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const origGetContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
        if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
          return null;
        }
        return origGetContext.call(this, type as '2d', ...(args as []));
      };
    });

    await page.goto('/assess?mode=sample&stage=evidence');
    await page.getByTestId('toggle-3d-viewer').click();

    await expect(page.getByTestId('viewer3d-unavailable-banner')).toBeVisible();
    const markers = page.locator('[data-testid^="timeline-marker-"]');
    await markers.first().click();
    await expect(page.getByTestId('selected-evidence-detail')).toBeVisible();
  });

  test('Keyboard-only timeline scrubber, Discover Arena, Space Planner, Skill Map, and Tamil + Reduced Motion', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/assess?mode=sample&stage=evidence');

    const slider = page.getByRole('slider').first();
    await slider.focus();
    const beforeVal = await slider.inputValue();
    await page.keyboard.press('ArrowRight');
    const afterVal = await slider.inputValue();
    expect(Number(afterVal)).toBeGreaterThan(Number(beforeVal));

    // Discover: Arena, Space Planner (keyboard controls), Skill Map, Tamil labels
    await page.goto('/discover');
    await page.getByTestId('language-switcher').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ta');

    // Arena tab + keyboard zone button
    await page.getByTestId('discover-tab-arena').click();
    const trackBtn = page.getByRole('button', { name: /ஓடுபாதை|Track/i }).first();
    await trackBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('arena-zone-detail')).toBeVisible();

    // Space Planner tab + Reset / Sample room + keyboard nudge
    await page.getByTestId('discover-tab-planner').click();
    await page.getByRole('button', { name: /மாதிரி அறையைப் பயன்படுத்து|Use sample room/i }).click();
    const nudgeRight = page.getByRole('button', { name: /வலது|Nudge right/i }).first();
    await nudgeRight.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('link', { name: /மதிப்பீட்டைத் திற|Open Assess/i })).toBeVisible();

    // Skill Map tab + Browseable list switch
    await page.getByTestId('discover-tab-skill-map').click();
    await expect(page.getByText(/மாதிரி|Sample/i).first()).toBeVisible();
    await page.getByRole('tab', { name: /பட்டியல் காட்சி|Browseable list/i }).click();

    // Space Planner Reset + Open Assess handoff
    await page.getByTestId('discover-tab-planner').click();
    await page.getByRole('button', { name: /மீட்டமை|Reset/i }).click();
    await page.getByRole('link', { name: /மதிப்பீட்டைத் திற|Open Assess/i }).click();
    await expect(page).toHaveURL(/\/assess\?sport=.*&protocol=/);
  });

  test('Learn demonstration player renders 2D playback, live bilingual captions, cues, and transcript', async ({
    page,
  }) => {
    await page.goto('/learn');
    await expect(page.getByText(/Demonstration/i).first()).toBeVisible();
    await expect(page.getByText(/Landmark playback/i).first()).toBeVisible();

    const liveCaption = page.getByTestId('learn-live-caption');
    await expect(liveCaption).toBeVisible();

    await page.getByTestId('cue-chip-c2').click();
    await expect(liveCaption).toContainText(/1\.4s/);

    // Switch to Tamil and verify cue & caption render Tamil labels cleanly
    await page.getByTestId('language-switcher').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ta');
    await expect(liveCaption).toContainText(/முதல் அடி உந்துதல்/);
  });
});
