import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import i18n from '@/i18n';
import { SportsSkillMap } from '@/components/discover/SportsSkillMap';

function renderSkillMap() {
  return render(
    <MemoryRouter>
      <SportsSkillMap />
    </MemoryRouter>
  );
}

describe('SportsSkillMap', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
    document.documentElement.lang = 'en';
  });

  it('renders the sample exploration badge and relationship map mode by default', () => {
    renderSkillMap();

    expect(screen.getByText('Sample exploration graph')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Relationship map/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByRole('tab', { name: /Browseable list/i })).toHaveAttribute(
      'aria-selected',
      'false'
    );

    expect(screen.getAllByText(/uses skill/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/explore lesson/i).length).toBeGreaterThan(0);

    // No talent predictions or scores
    expect(screen.queryByText(/talent|score|rating|percentile/i)).not.toBeInTheDocument();
  });

  it('selects a node via click and Enter key, updates aria-pressed, and opens the detail card with route CTA', async () => {
    const user = userEvent.setup();
    renderSkillMap();

    const sprintButton = screen.getByRole('button', { name: /Track Sprint Start/i });
    expect(sprintButton).toHaveAttribute('aria-pressed', 'false');

    await user.click(sprintButton);
    expect(sprintButton).toHaveAttribute('aria-pressed', 'true');

    const detailRegion = screen.getByRole('region', { name: /Selected node/i });
    expect(within(detailRegion).getByText('Sport')).toBeInTheDocument();
    expect(within(detailRegion).getByRole('heading', { name: /Track Sprint Start/i })).toBeInTheDocument();
    expect(
      within(detailRegion).getByText(/Explosive first-step drive and upright knee lift/i)
    ).toBeInTheDocument();
    expect(within(detailRegion).getAllByText(/uses skill/i).length).toBeGreaterThan(0);
    expect(within(detailRegion).getByText(/explore lesson/i)).toBeInTheDocument();

    const ctaLink = within(detailRegion).getByRole('link', { name: /Open activity/i });
    expect(ctaLink).toHaveAttribute('href', '/assess?sport=sprint&protocol=proto_sprint_drive');

    // Keyboard Enter selection on a Skill node
    const speedButton = screen.getByRole('button', { name: /^Speed$/i });
    speedButton.focus();
    await user.keyboard('{Enter}');

    expect(speedButton).toHaveAttribute('aria-pressed', 'true');
    expect(sprintButton).toHaveAttribute('aria-pressed', 'false');
    expect(within(detailRegion).getByText('Skill')).toBeInTheDocument();
    expect(within(detailRegion).getByRole('link', { name: /Open activity/i })).toHaveAttribute(
      'href',
      '/discover?interest=speed'
    );
  });

  it('switches to Browseable list mode and allows selecting nodes and relationships', async () => {
    const user = userEvent.setup();
    renderSkillMap();

    await user.click(screen.getByRole('tab', { name: /Browseable list/i }));

    expect(screen.getByRole('tab', { name: /Browseable list/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    const lessonBtn = screen.getByRole('button', {
      name: /Explosive First-Three-Step Sprint Drive/i,
    });
    await user.click(lessonBtn);

    const detailRegion = screen.getByRole('region', { name: /Selected node/i });
    expect(within(detailRegion).getByText('Lesson')).toBeInTheDocument();
    expect(within(detailRegion).getByRole('link', { name: /Open activity/i })).toHaveAttribute(
      'href',
      '/learn?lesson=sprint_drive'
    );
  });
});
