import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import { SmartSpacePlanner } from '../SmartSpacePlanner';

function renderPlanner() {
  return render(
    <MemoryRouter>
      <SmartSpacePlanner />
    </MemoryRouter>
  );
}

describe('SmartSpacePlanner', () => {
  beforeEach(() => {
    void i18n.changeLanguage('en');
  });

  it('renders 2D floor plan with room dimensions, activity zone, obstacle, camera marker, arrow, FOV cone, planning note, and clear status', () => {
    renderPlanner();

    expect(screen.getByTestId('planner-2d-svg')).toBeInTheDocument();
    expect(screen.getByTestId('planner-room-rect')).toBeInTheDocument();
    expect(screen.getByTestId('planner-activity-rect')).toBeInTheDocument();
    expect(screen.getByTestId('planner-obstacle-obs-chair')).toBeInTheDocument();
    expect(screen.getByTestId('planner-camera-marker')).toBeInTheDocument();
    expect(screen.getByTestId('planner-camera-arrow')).toBeInTheDocument();
    expect(screen.getByTestId('planner-fov-cone')).toBeInTheDocument();

    expect(screen.getByText('5.0 m')).toBeInTheDocument();
    expect(screen.getByText('4.0 m')).toBeInTheDocument();
    expect(
      screen.getByText(/Planning preview — actual recording readiness is verified by Member 2's live camera setup\./i)
    ).toBeInTheDocument();
    expect(screen.getByTestId('planner-status-banner')).toHaveTextContent(
      /Space looks clear inside 5m × 4m\./i
    );

    const openAssessLink = screen.getByRole('link', { name: /Open Assess/i });
    expect(openAssessLink).toHaveAttribute('href', '/assess?sport=squat&protocol=proto_squat_depth');
  });

  it('supports numeric inputs, directional nudge and rotate buttons, overlap detection, sample room, and reset', async () => {
    const user = userEvent.setup();
    renderPlanner();

    // Rotate camera +15°
    const yawInput = screen.getByLabelText(/Camera angle \(°\)/i) as HTMLInputElement;
    expect(yawInput.value).toBe('0');
    await user.click(screen.getByRole('button', { name: /Rotate \+15°/i }));
    expect(yawInput.value).toBe('15');
    await user.click(screen.getByRole('button', { name: /Rotate -15°/i }));
    expect(yawInput.value).toBe('0');

    // Nudge camera right into activity zone (2.4..4.4) -> triggers overlap warning
    const camXInput = screen.getByLabelText(/Camera X \(m\)/i) as HTMLInputElement;
    await user.clear(camXInput);
    await user.type(camXInput, '3.0');
    expect(screen.getByTestId('planner-status-banner')).toHaveTextContent(
      /Overlap detected: move obstacles or camera outside the activity zone\./i
    );

    // Nudge obstacle right and verify value updates clamped inside room
    const obsXInput = screen.getByLabelText(/Obstacle X \(m\)/i) as HTMLInputElement;
    const beforeObsX = Number(obsXInput.value);
    await user.click(screen.getByRole('button', { name: /Bench \/ Bag Right/i }));
    expect(Number(obsXInput.value)).toBeGreaterThan(beforeObsX);

    // Use sample room restores clear space
    await user.click(screen.getByRole('button', { name: /Use sample room/i }));
    expect(screen.getByTestId('planner-status-banner')).toHaveTextContent(
      /Space looks clear inside 5m × 4m\./i
    );

    // Invalid room width shows validation alert without breaking state
    const widthInput = screen.getByLabelText(/Width \(m\)/i);
    await user.clear(widthInput);
    await user.type(widthInput, '1');
    expect(screen.getByRole('alert')).toHaveTextContent(/2m – 25m/i);

    // Reset restores clean default state
    await user.click(screen.getByRole('button', { name: /Reset/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByTestId('planner-status-banner')).toHaveTextContent(
      /Space looks clear inside 5m × 4m\./i
    );
  });

  it('shows WebGL unavailable fallback and returns to 2D when clicking 3D Preview without WebGL', async () => {
    const user = userEvent.setup();
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    renderPlanner();

    await user.click(screen.getByRole('button', { name: /3D Preview/i }));

    await waitFor(() => {
      expect(screen.getByTestId('planner-3d-fallback')).toBeInTheDocument();
    });
    expect(screen.getByTestId('planner-2d-svg')).toBeInTheDocument();

    getContextSpy.mockRestore();
  });
});
