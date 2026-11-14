import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render as renderPlain, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';

const view = {
  appName: 'Traverse Forge',
  appSubtitle: 'Production loss accounting',
  logoInitials: 'TF',
  primaryColor: '#2563eb',
  secondaryColor: '#ec4899',
  logoSize: 32,
  isStored: true,
  updatedAt: null,
};
const submit = vi.fn(() => Promise.resolve(view));

vi.mock('@/api/v2/queries/administration-config', () => ({
  useBranding: () => ({ data: view, isLoading: false, error: null, refetch: vi.fn() }),
  useSaveBranding: () => ({ submit, isPending: false }),
  useResetBranding: () => ({ submit: vi.fn(), isPending: false }),
}));
vi.mock('../shared/use-command-feedback', () => ({
  useCommandFeedback: () => (run: () => Promise<unknown>) => run(),
}));

const { BrandingSection } = await import('./branding-section');
/** The form's unsaved-changes guard needs the router (page 62 ruling 13). */
const render = (node: ReactElement) => renderPlain(<MemoryRouter>{node}</MemoryRouter>);

describe('branding form (settings audit, 21 Oct 2026)', () => {
  it('saves a cleared subtitle as empty instead of bringing the default back', () => {
    render(<BrandingSection />);
    fireEvent.change(screen.getByLabelText(/Subtitle/), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ appSubtitle: '' }));
  });

  it('the colour fields are disabled and say why: colours come from the design system (owner D3 / D4-3)', () => {
    submit.mockClear();
    render(<BrandingSection />);
    for (const label of [/Primary color/, /Secondary color/, /Frame background opacity/]) {
      const field = screen.getByLabelText(label);
      expect(field).toBeDisabled();
      const described = (field.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '');
      expect(described.join(' ')).toContain('Colours come from the Traverse design system');
    }
    expect(screen.queryByText(/primary color is used by buttons/i)).toBeNull();
    // the stored values travel back unchanged: the API contract is untouched
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ primaryColor: '#2563eb', secondaryColor: '#ec4899' }));
  });

  it('shows the server limits on the size fields', () => {
    render(<BrandingSection />);
    const size = screen.getByLabelText(/Logo size/);
    fireEvent.change(size, { target: { value: '4' } });
    expect(screen.getByText('Enter 8–256.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Frame background opacity/)).toHaveAttribute('max', '1');
  });
});
