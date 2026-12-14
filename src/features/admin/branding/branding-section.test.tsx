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

/** Opens a card's edit dialog (owner 14 Dec 2026: label + value cards, Edit opens the card's fields). */
const edit = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('branding form (settings audit, 21 Oct 2026)', () => {
  it('saves a cleared subtitle as empty instead of bringing the default back', () => {
    render(<BrandingSection />);
    edit('Edit name');
    fireEvent.change(screen.getByLabelText(/Subtitle/), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ appSubtitle: '' }));
  });

  it('the colours are shown, not edited, and say why; their stored values travel back unchanged (owner D3 / D4-3)', () => {
    submit.mockClear();
    render(<BrandingSection />);
    const colors = screen.getByTestId('branding-card-colors');
    expect(colors).toHaveTextContent('#2563eb');
    expect(colors).toHaveTextContent('#ec4899');
    expect(screen.getByRole('button', { name: 'Colors come from the Traverse design system.' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Primary color/)).toBeNull();
    // the stored values travel back unchanged: the API contract is untouched
    edit('Edit name');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(submit).toHaveBeenCalledWith(expect.objectContaining({ primaryColor: '#2563eb', secondaryColor: '#ec4899', logoSize: 32 }));
  });

  it('shows the server limits on the size fields', () => {
    render(<BrandingSection />);
    edit('Edit logo frame');
    const size = screen.getByLabelText(/Logo size/);
    fireEvent.change(size, { target: { value: '4' } });
    expect(screen.getByText('Enter 8–256.')).toBeInTheDocument();
    expect(size).toHaveAttribute('max', '256');
  });
});
