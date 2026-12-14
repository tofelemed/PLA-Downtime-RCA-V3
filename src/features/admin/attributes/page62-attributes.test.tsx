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
  it('the list card head holds the level filter (left) and New attribute (small, primary) for master-data administrators', async () => {
    actAs('master_data_admin');
    renderAt(<AttributeDefinitionsPanel />, '/admin?tab=attributes', '/admin');
    const card = (await screen.findByRole('heading', { name: 'Attribute list' })).closest('section') as HTMLElement;
    expect(within(within(card).getByTestId('section-filters')).getByRole('combobox', { name: 'Hierarchy level' })).toHaveTextContent('Units');
    expect(screen.queryByRole('group', { name: 'Custom attributes scope' })).toBeNull();
    const add = within(within(card).getByTestId('section-head-end')).getByRole('link', { name: /New attribute/ });
    expect(add).toHaveAttribute('href', '/admin/attributes/new?level=Unit');
    expect(within(card).getByRole('button', { name: 'About this card: Attribute list' })).toBeInTheDocument();
    // one value per cell: the display name and the internal name in their own columns
    expect(within(card).getByRole('columnheader', { name: 'Internal name' })).toBeInTheDocument();
  });

  it('a manager approver gets no New attribute; In use is info with its glyph, Hidden neutral', async () => {
    actAs('manager_approver');
    renderAt(<AttributeDefinitionsPanel />, '/admin?tab=attributes', '/admin');
    const room = await screen.findByRole('row', { name: /Room/ });
    expect(screen.queryByRole('link', { name: /New attribute/ })).toBeNull();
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

  it('the attribute page: "Admin panel › Room", Delete (grey) and Edit (primary) top right, facts cards; Edit opens the dialog', async () => {
    renderAt(<AttributeFormPage />, '/admin/attributes/a1', '/admin/attributes/:attributeId');
    const header = (await screen.findByRole('heading', { level: 1, name: 'Room' })).closest('header') as HTMLElement;
    expect(within(header).getByRole('link', { name: 'Admin panel' })).toHaveAttribute('href', '/admin?tab=attributes&level=Unit');
    const buttons = within(header).getAllByRole('button').map((button) => button.textContent?.trim());
    expect(buttons.indexOf('Edit')).toBeGreaterThan(buttons.indexOf('Delete attribute'));
    const field = screen.getByTestId('attribute-field-card');
    for (const text of ['Units', 'room', 'This plant']) expect(within(field).getByText(text)).toBeInTheDocument();
    expect(screen.getByTestId('attribute-rules-card')).toHaveTextContent('20');
    fireEvent.click(within(header).getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit attribute' });
    for (const part of ['Field', 'Value', 'Rules']) expect(within(dialog).getByRole('group', { name: part })).toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/Internal name/)).toBeNull();
    expect(within(dialog).queryByRole('combobox', { name: /Hierarchy level/ })).toBeNull();
    expect(within(dialog).getByLabelText(/Display name/)).toHaveValue('Room');
  });

  it('refusal: an engineer is refused the attribute page under "Administration", in the current words (fix round 6)', () => {
    actAs('production_engineer');
    renderAt(<AttributeFormPage />, '/admin/attributes/a1', '/admin/attributes/:attributeId');
    const header = screen.getByRole('heading', { level: 1, name: 'Custom attribute' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(screen.getByText('Your roles in this plant do not include Custom attribute.')).toBeInTheDocument();
  });

  it('a new attribute is a step form: Field (level, internal name) → Value → Rules → Review, Next closed with its reason', async () => {
    renderAt(<AttributeFormPage />, '/admin/attributes/new?level=Unit', '/admin/attributes/new');
    expect(await screen.findByRole('heading', { level: 1, name: 'New attribute' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Admin panel' })).toHaveAttribute('href', '/admin?tab=attributes&level=Unit');
    expect(screen.getByLabelText(/Internal name/)).toHaveClass('h-8');
    expect(screen.getByRole('combobox', { name: /Hierarchy level/ })).toBeInTheDocument();
    expect(screen.getByTestId('attribute-form-next')).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Internal name/), { target: { value: 'room_code' } });
    fireEvent.change(screen.getByLabelText(/Display name/), { target: { value: 'Room code' } });
    fireEvent.click(screen.getByTestId('attribute-form-next'));
    expect(await screen.findByLabelText(/Position/)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('attribute-form-next'));
    expect(await screen.findByLabelText(/Pattern/)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('attribute-form-next'));
    expect(await screen.findByTestId('attribute-review')).toHaveTextContent('room_code');
    expect(screen.getByTestId('attribute-form-submit')).toHaveTextContent('Create attribute');
  });

  it('a shared definition: one "!" on the Field card, the facts with "Not set", Edit closed with the reason', async () => {
    renderAt(<AttributeFormPage />, '/admin/attributes/a2', '/admin/attributes/:attributeId');
    const facts = await screen.findByTestId('attribute-facts');
    expect(within(facts).getAllByText('Not set').length).toBeGreaterThan(0);
    expect(within(screen.getByTestId('attribute-field-card')).getByRole('button', { name: 'This attribute is shared with other plants; only a super administrator can change it.' })).toBeInTheDocument();
    expect(screen.getByTestId('attribute-edit')).toBeDisabled();
  });

  it('Cancel on a new attribute returns to the list at the level', async () => {
    renderAt(<AttributeFormPage />, '/admin/attributes/new?level=Asset', '/admin/attributes/new');
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(where.current).toBe('/admin?tab=attributes&level=Asset'));
  });
});
