import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { EXAMPLE_SPORTS_CATALOG } from '@/adapters/sampleData';
import { SportsDiscoveryArena } from '@/components/discover/SportsDiscoveryArena';
import i18n from '@/i18n';

function renderArena(sports = EXAMPLE_SPORTS_CATALOG) {
  return render(
    <MemoryRouter>
      <SportsDiscoveryArena filteredSports={sports} />
    </MemoryRouter>
  );
}

describe('SportsDiscoveryArena', () => {
  beforeEach(() => {
    void i18n.changeLanguage('en');
  });

  it('partitions filteredSports into court, field, and track zones and links to Assess & Learn', async () => {
    const user = userEvent.setup();
    renderArena();

    const courtBtn = screen.getByTestId('arena-btn-zone-court');
    const fieldBtn = screen.getByTestId('arena-btn-zone-field');
    const trackBtn = screen.getByTestId('arena-btn-zone-track');

    expect(courtBtn).toHaveAttribute('aria-pressed', 'true');
    expect(within(courtBtn).getByText('8')).toBeInTheDocument();
    expect(within(fieldBtn).getByText('1')).toBeInTheDocument();
    expect(within(trackBtn).getByText('1')).toBeInTheDocument();

    // Select Field via HTML button
    await user.click(fieldBtn);
    expect(fieldBtn).toHaveAttribute('aria-pressed', 'true');
    const detailPanel = screen.getByTestId('arena-zone-detail');
    expect(within(detailPanel).getByText(/Cricket Fast Bowling Stride/i)).toBeInTheDocument();

    const assessLinks = within(detailPanel).getAllByRole('link', { name: /Assess this skill/i });
    expect(assessLinks[0]).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/assess\?sport=.*&protocol=/)
    );
    const learnLinks = within(detailPanel).getAllByRole('link', { name: /Open lesson/i });
    expect(learnLinks[0]).toHaveAttribute('href', expect.stringMatching(/^\/learn\?lesson=/));

    // Select Track via SVG zone keyboard interaction
    const svgTrack = screen.getByTestId('arena-svg-zone-track');
    svgTrack.focus();
    await user.keyboard('{Enter}');
    expect(trackBtn).toHaveAttribute('aria-pressed', 'true');
    expect(
      within(detailPanel).getByRole('heading', { name: /Track Sprint Start/i })
    ).toBeInTheDocument();
  });

  it('preserves Discover active filters and falls back cleanly when WebGL is unavailable', async () => {
    const user = userEvent.setup();
    const groundOnly = EXAMPLE_SPORTS_CATALOG.filter((s) => s.spaceRequired === 'ground');
    renderArena(groundOnly);

    expect(within(screen.getByTestId('arena-btn-zone-court')).getByText('0')).toBeInTheDocument();
    expect(within(screen.getByTestId('arena-btn-zone-field')).getByText('1')).toBeInTheDocument();
    expect(within(screen.getByTestId('arena-btn-zone-track')).getByText('1')).toBeInTheDocument();

    // Initial zone auto-selects first non-empty zone (field)
    expect(screen.getByTestId('arena-btn-zone-field')).toHaveAttribute('aria-pressed', 'true');

    // Toggle 3D preview in jsdom (no WebGL) -> keeps 2D SVG map & shows fallback notice
    await user.click(screen.getByTestId('arena-toggle-3d'));
    await waitFor(() => {
      expect(screen.getByText(/3D WebGL view is unavailable/i)).toBeInTheDocument();
    });
    expect(screen.getByTestId('arena-svg-zone-field')).toBeInTheDocument();
  });
});
