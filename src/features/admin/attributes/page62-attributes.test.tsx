import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { viewportMatcher } from '@/features/rca/pages/page18-test-render';
import { renderAt, where } from '@/features/users/page60-test-world';
import { actAs } from '@/test/acting-user';
import { stubAdmin } from '../page62-test-fixtures';
import { AttributeDefinitionsPanel } from './attribute-definitions-panel';
import { AttributeFormPage } from './attribute-form-page';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

beforeEach(() => {
  stubAdmin();
  vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); });
});
afterEach(() => {
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
});

describe('page 62: custom attributes', () => {
  it('the band holds the level select; the list card has Add attribute (primary) for master-data administrators', async () => {
    actAs('master_data_admin');
    renderAt(<AttributeDefinitionsPanel />, '/admin?tab=attributes', '/admin');
    const band = await screen.findByRole('group', { name: 'Custom attributes scope' });
    expect(within(band).getByRole('combobox', { name: 'Hierarchy level' })).toHaveTextContent('Units');
    expect(screen.queryByText('Level', { selector: 'label' })).toBeNull();
    const card = (await screen.findByRole('heading', { name: 'Attribute list' })).closest('section') as HTMLElement;
    expect(within(card).getByRole('link', { name: /Add attribute/ })).toHaveAttribute('href', '/admin/attributes/new?level=Unit');
    expect(within(card).getByRole('button', { name: 'About this card: Attribute list' })).toBeInTheDocument();
  });

  it('a manager approver gets no Add attribute; In use is info with its glyph, Hidden neutral', async () => {
    actAs('manager_approver');
    renderAt(<AttributeDefinitionsPanel />, '/admin?tab=attributes', '/admin');
    const room = await screen.findByRole('row', { name: /Room/ });
    expect(screen.queryByRole('link', { name: /Add attribute/ })).toBeNull();
    const inUse = within(room).getByText('In use').closest('[data-tone]') as HTMLElement;
    expect(inUse).toHaveAttribute('data-tone', 'info');
    expect(inUse.querySelector('svg')).not.toBeNull();
    expect(within(screen.getByRole('row', { name: /Old tag/ })).getByText('Hidden').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
  });

  it('phone: one stacked column per attribute', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    renderAt(<AttributeDefinitionsPanel />, '/admin?tab=attributes', '/admin');
    const rows = await screen.findAllByTestId('attribute-stacked-row');
    expect(rows[0]).toHaveTextContent('Room');
    expect(rows[0]).toHaveTextContent('Text · Required');
    expect(screen.getAllByRole('columnheader')).toHaveLength(1);
  });

  it('the attribute page: eyebrow header, a band of what cannot change, titled parts at 40 px, Delete after Save', async () => {
    renderAt(<AttributeFormPage />, '/admin/attributes/a1', '/admin/attributes/:attributeId');
    const header = (await screen.findByRole('heading', { level: 1, name: 'Room' })).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(within(header).queryByRole('navigation')).toBeNull();
    const band = screen.getByRole('group', { name: 'Attribute' });
    expect(band).toHaveTextContent('Units');
    expect(band).toHaveTextContent('Applies to: This plant');
    expect(band).toHaveTextContent('room');
    expect(within(band).getByRole('link', { name: /Custom attributes/ })).toHaveAttribute('href', '/admin?tab=attributes&level=Unit');
    for (const part of ['Field', 'Value', 'Rules']) expect(screen.getByRole('group', { name: part })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Internal name/)).toBeNull();
    expect(screen.queryByRole('combobox', { name: /Hierarchy level/ })).toBeNull();
    expect(screen.getByLabelText(/Display name/)).toHaveClass('h-10');
    const buttons = screen.getAllByRole('button').map((button) => button.textContent?.trim());
    expect(buttons.indexOf('Delete attribute')).toBeGreaterThan(buttons.indexOf('Save changes'));
  });

  it('refusal: an engineer is refused the attribute page under "Administration", in the current words (fix round 6)', () => {
    actAs('production_engineer');
    renderAt(<AttributeFormPage />, '/admin/attributes/a1', '/admin/attributes/:attributeId');
    const header = screen.getByRole('heading', { level: 1, name: 'Custom attribute' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(screen.getByText('Your roles in this plant do not include Custom attribute.')).toBeInTheDocument();
  });

  it('a new attribute keeps the level and internal name fields', async () => {
    renderAt(<AttributeFormPage />, '/admin/attributes/new?level=Unit', '/admin/attributes/new');
    expect(await screen.findByRole('heading', { level: 1, name: 'Add custom attribute' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Internal name/)).toHaveClass('h-10');
    expect(screen.getByRole('combobox', { name: /Hierarchy level/ })).toBeInTheDocument();
  });

  it('a shared definition: its note in the band, the facts as text with "Not set"', async () => {
    renderAt(<AttributeFormPage />, '/admin/attributes/a2', '/admin/attributes/:attributeId');
    const facts = await screen.findByTestId('attribute-read-only');
    expect(within(facts).getAllByText('Not set').length).toBeGreaterThan(0);
    expect(screen.getByRole('group', { name: 'Attribute' })).toHaveTextContent('This attribute is shared with other plants; only a super administrator can change it.');
  });

  it('Cancel returns to the list at the level', async () => {
    renderAt(<AttributeFormPage />, '/admin/attributes/a1', '/admin/attributes/:attributeId');
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(where.current).toBe('/admin?tab=attributes&level=Unit'));
  });
});
