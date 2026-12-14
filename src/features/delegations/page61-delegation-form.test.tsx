import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderAt } from '@/features/users/page60-test-world';
import { actAs } from '@/test/acting-user';
import type { V2Call } from '@/test/v2-fetch';
import { stubDelegations, type DelegationsWorld } from './page61-test-fixtures';
import { DelegationsPage } from './delegations-page';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'UTC', source: 'tenant', loading: false }) }));

let calls: V2Call[];

async function openForm(role: string, id: string, world: DelegationsWorld = {}) {
  actAs(role, id);
  calls = stubDelegations(world);
  renderAt(<DelegationsPage />, '/delegations', '/delegations');
  fireEvent.click(await screen.findByTestId('delegation-new'));
  const dialog = await screen.findByRole('dialog', { name: 'New delegation' });
  await waitFor(() => expect(within(dialog).getByRole('option', { name: 'Fatima Haddad' })).toBeInTheDocument());
  return dialog;
}

const optionsOf = (select: HTMLElement) => within(select).getAllByRole('option').map((option) => option.textContent);

function fill(dialog: HTMLElement, values: { from: string; until: string }) {
  fireEvent.change(within(dialog).getByTestId('delegation-delegate'), { target: { value: 'fatima' } });
  fireEvent.change(within(dialog).getByTestId('delegation-reason'), { target: { value: 'Annual leave' } });
  fireEvent.change(within(dialog).getByLabelText('From date'), { target: { value: values.from } });
  fireEvent.change(within(dialog).getByLabelText('Until (at most 90 days) date'), { target: { value: values.until } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  actAs('SuperAdmin', 'user-1');
});

describe('page 61: the New delegation form', () => {
  it('titled parts Who · What · When · Why, 32 px controls, plant-format date-time fields, no "?" (owner 14 Dec 2026)', async () => {
    const dialog = await openForm('manager_approver', 'reza');
    for (const part of ['Who', 'What', 'When', 'Why']) expect(within(dialog).getByRole('group', { name: part })).toBeInTheDocument();
    for (const id of ['delegation-delegate', 'delegation-role', 'delegation-unit', 'delegation-reason']) expect(within(dialog).getByTestId(id)).toHaveClass('h-8');
    expect(within(dialog).getByTestId('field-delegation-from')).toBeInTheDocument();
    expect(within(dialog).getByTestId('field-delegation-until')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('a production accountant is offered only their own role, chosen at the start', async () => {
    const dialog = await openForm('production_accountant', 'sara');
    const role = within(dialog).getByTestId('delegation-role');
    expect(optionsOf(role)).toEqual(['Production accountant']);
    expect(role).toHaveValue('production_accountant');
  });

  it('a manager approver is offered only Manager (approver)', async () => {
    const dialog = await openForm('manager_approver', 'reza');
    expect(optionsOf(within(dialog).getByTestId('delegation-role'))).toEqual(['Manager (approver)']);
  });

  it('an administrator chooses who hands over first; the roles follow that person’s plant roles', async () => {
    const dialog = await openForm('SuperAdmin', 'user-1');
    const role = within(dialog).getByTestId('delegation-role');
    expect(role).toBeDisabled();
    expect(within(dialog).getByText('Choose who hands over first.')).toBeInTheDocument();
    const delegator = within(dialog).getByTestId('delegation-delegator');
    await waitFor(() => expect(optionsOf(delegator)).toEqual(['Choose a person', 'Reza', 'Sara']));
    fireEvent.change(delegator, { target: { value: 'reza' } });
    expect(role).toBeEnabled();
    expect(optionsOf(role)).toEqual(['Manager (approver)']);
    fireEvent.change(delegator, { target: { value: 'sara' } });
    expect(optionsOf(role)).toEqual(['Production accountant']);
  });

  it('more than 90 days marks Until and says why Delegate waits', async () => {
    const dialog = await openForm('manager_approver', 'reza');
    fill(dialog, { from: '2099-01-01', until: '2099-04-02' });
    const until = within(dialog).getByLabelText('Until (at most 90 days) date');
    await waitFor(() => expect(until).toHaveAttribute('aria-invalid', 'true'));
    expect(within(dialog).getAllByText('A delegation lasts at most 90 days.').length).toBeGreaterThan(0);
    expect(within(dialog).getByTestId('delegation-save')).toBeDisabled();
  });

  it('Until before From is refused before sending', async () => {
    const dialog = await openForm('manager_approver', 'reza');
    fill(dialog, { from: '2099-02-01', until: '2099-01-01' });
    expect(await within(dialog).findAllByText('Until must be after From.')).not.toHaveLength(0);
    expect(within(dialog).getByTestId('delegation-save')).toBeDisabled();
  });

  it('an empty form says what is missing beside Delegate', async () => {
    const dialog = await openForm('manager_approver', 'reza');
    expect(within(dialog).getByTestId('delegation-save')).toBeDisabled();
    expect(within(dialog).getByText('Fill in every field first.')).toBeInTheDocument();
  });

  it('a valid draft sends one POST with exactly the declared fields', async () => {
    const dialog = await openForm('manager_approver', 'reza');
    fill(dialog, { from: '2099-01-01', until: '2099-01-15' });
    const save = within(dialog).getByTestId('delegation-save');
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    await waitFor(() => expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1));
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
      delegatorId: 'reza',
      delegateId: 'fatima',
      role: 'manager_approver',
      scopeKind: 'tenant',
      scopeId: 'tenant-a',
      reason: 'Annual leave',
      validFrom: '2099-01-01T00:00:00.000Z',
      validUntil: '2099-01-15T00:00:00.000Z',
    });
  });

  it('a refusal shows its alert and the dialog stays open', async () => {
    const dialog = await openForm('manager_approver', 'reza', { refuseCreate: { status: 422, code: 'DELEGATOR_LACKS_ROLE', message: 'The delegator does not hold this role here.' } });
    fill(dialog, { from: '2099-01-01', until: '2099-01-15' });
    fireEvent.click(within(dialog).getByTestId('delegation-save'));
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'New delegation' })).toBeInTheDocument();
  });
});
