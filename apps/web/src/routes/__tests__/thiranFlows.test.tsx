import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/App';
import { translateReasonCode } from '@/i18n';
import i18n from '@/i18n';

function navigateTo(path: string) {
  window.history.pushState({}, '', path);
}

describe('Thiran AI Member 1 Frontend Flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    navigateTo('/');
    void i18n.changeLanguage('en');
    document.documentElement.lang = 'en';
  });

  it('renders Home with warm paper theme and completes Sample -> Evidence -> Assess without touching camera', async () => {
    const getUserMediaSpy = vi.fn();
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: getUserMediaSpy },
    });

    const user = userEvent.setup();
    render(<App />);

    expect(document.documentElement.getAttribute('data-theme')).toBe('home');
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/Sample session — no camera required/i)).toBeInTheDocument();

    // Switch sample controls: Set up the camera -> See the movement -> Review the evidence
    await user.click(screen.getByRole('tab', { name: /See the movement/i }));
    expect(
      screen.getByRole('heading', { name: /Track 2D joint landmarks frame by frame/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Review the evidence/i }));
    expect(
      screen.getByRole('heading', { name: /Inspect plain-language evidence & timeline/i })
    ).toBeInTheDocument();

    // Sample never asks for camera access
    expect(getUserMediaSpy).not.toHaveBeenCalled();

    // Follow Continue to Assess Workspace into Midnight & Lime theme
    await user.click(screen.getByRole('link', { name: /Continue to Assess Workspace/i }));
    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('assess');
    });
    expect(getUserMediaSpy).not.toHaveBeenCalled();
  });

  it('filters sports on /discover, handles empty state, and resets filters', async () => {
    const user = userEvent.setup();
    navigateTo('/discover');
    render(<App />);

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('discover');
    });

    expect(await screen.findByRole('heading', { name: /Track Sprint Start/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Badminton Footwork & Clear/i })).toBeInTheDocument();

    // Filter to Team play + Court -> produces empty state because no team sport is court-only
    await user.click(screen.getByRole('button', { name: 'Team play' }));
    await user.click(screen.getByRole('button', { name: 'Half / full court' }));

    expect(screen.getByText(/No sports match those filters yet/i)).toBeInTheDocument();

    const clearButtons = screen.getAllByRole('button', { name: /Clear all filters/i });
    await user.click(clearButtons[clearButtons.length - 1]);
    expect(screen.getByRole('heading', { name: /Track Sprint Start/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Badminton Footwork & Clear/i })).toBeInTheDocument();
  });

  it('switches between English and Tamil, updates document.lang, and falls back for unknown reason codes', async () => {
    const user = userEvent.setup();
    render(<App />);

    const langBtn = screen.getByTestId('language-switcher');
    await user.click(langBtn);

    await waitFor(() => {
      expect(document.documentElement.lang).toBe('ta');
    });
    expect(screen.getByText(/திறன் எவ்வாறு செயல்படுகிறது/i)).toBeInTheDocument();

    // Unknown reason code fallback check
    const msg = translateReasonCode(i18n.t.bind(i18n), 'CUSTOM_NEW_CODE');
    expect(msg).toContain('CUSTOM_NEW_CODE');
  });

  it('preserves active sample session across Quick <-> Guided toggle, handles interruption & explicit resume, and opens Pro evidence drawer', async () => {
    const user = userEvent.setup();
    navigateTo('/assess');
    render(<App />);

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('assess');
    });

    // Start sample session in Quick mode
    const trySampleBtn = await screen.findByRole('button', { name: /Try Sample \(No Camera\)/i });
    await user.click(trySampleBtn);

    await waitFor(() => {
      expect(screen.getByText(/Setup ready/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Begin Capture/i }));
    await waitFor(() => {
      expect(screen.getByText(/Session active/i)).toBeInTheDocument();
    });

    // Switch to Guided mode while active — session remains active!
    await user.click(screen.getByRole('tab', { name: /Guided/i }));
    expect(screen.getByText(/Session active/i)).toBeInTheDocument();

    // Simulate interruption -> must re-check setup before explicit Confirm & Resume
    await user.click(screen.getByRole('button', { name: /Simulate interruption/i }));
    await waitFor(() => {
      expect(screen.getByText(/Session paused \/ interrupted/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Re-check Setup/i }));
    await waitFor(() => {
      expect(screen.getByText(/Ready to resume/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Confirm & Resume/i }));
    await waitFor(() => {
      expect(screen.getByText(/Session active/i)).toBeInTheDocument();
    });

    // Wait for sample completion or stop after frames, then open Pro evidence drawer
    await waitFor(
      () => {
        expect(screen.getByText(/Assessment complete/i)).toBeInTheDocument();
      },
      { timeout: 6000 }
    );

    await user.click(screen.getAllByRole('button', { name: /Pro evidence drawer/i })[0]);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Pro Evidence & Diagnostics/i)).toBeInTheDocument();
  }, 12000);

  it('handles camera permission denial gracefully with recoverable retry/sample actions', async () => {
    const deniedErr = new DOMException('Permission denied', 'NotAllowedError');
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockRejectedValue(deniedErr),
      },
    });

    const user = userEvent.setup();
    navigateTo('/assess');
    render(<App />);

    const camBtn = await screen.findByRole('button', { name: /Open Camera Setup/i });
    await user.click(camBtn);

    await waitFor(() => {
      expect(screen.getByText(/Camera permission blocked/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Retry Setup/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Try Sample \(No Camera\)/i })).toBeInTheDocument();
  });

  it('renders Learn and Progress routes with their palettes and guest explanation', async () => {
    navigateTo('/learn');
    const { unmount } = render(<App />);

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('learn');
    });
    expect(await screen.findByText(/Transcript & Coaching Cues/i)).toBeInTheDocument();

    unmount();
    navigateTo('/progress');
    render(<App />);

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('progress');
    });
    expect(await screen.findByText(/You are browsing as a Guest/i)).toBeInTheDocument();
    expect(screen.getByText(/No saved sessions yet/i)).toBeInTheDocument();
  });

  it('shows 10 activities initially on /progress when >10 exist and reveals more on Show more', async () => {
    const seeded = Array.from({ length: 12 }, (_, idx) => ({
      id: `sess-${idx + 1}`,
      source: idx % 2 === 0 ? 'sample' : 'personal',
      sportId: idx % 3 === 0 ? 'squat' : 'pushup',
      protocolId: idx % 3 === 0 ? 'proto_squat_depth' : 'proto_pushup_form',
      createdAt: new Date(Date.now() - idx * 60000).toISOString(),
      updatedAt: new Date(Date.now() - idx * 60000).toISOString(),
      state: 'complete',
      entryMode: 'quick',
      recoverable: false,
    }));
    window.localStorage.setItem('thiran.sessions.v1', JSON.stringify(seeded));

    const user = userEvent.setup();
    navigateTo('/progress');
    render(<App />);

    expect(await screen.findByTestId('progress-show-more')).toBeInTheDocument();
    expect(screen.getAllByTestId(/^session-card-/)).toHaveLength(10);

    await user.click(screen.getByTestId('progress-show-more'));
    expect(screen.getAllByTestId(/^session-card-/)).toHaveLength(12);
    expect(screen.queryByTestId('progress-show-more')).not.toBeInTheDocument();
  });
});
