import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { PROTECTED_ROUTES } from '@/app/routes';
import { CrumbReachFromRoutes } from '@/app/routes/crumb-reach-from-routes';
import { DECLARED, IN_FORCE, PROPOSED, stubAdmin, version, VERSIONS, type AdminWorld } from '@/features/admin/page62-test-fixtures';
import { renderAt } from '@/features/users/page60-test-world';
import { actAs } from '@/test/acting-user';
import type { V2Call } from '@/test/v2-fetch';
import { LossAccountingRulesPage } from './loss-accounting-rules-page';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant', loading: false }) }));

let calls: V2Call[];

function show(role: string, id = 'user-1', world: AdminWorld = {}) {
  actAs(role, id);
  calls = stubAdmin(world);
  vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); });
  return renderAt(
    <CrumbReachFromRoutes routes={PROTECTED_ROUTES}>
      {/* Plant settings has its own spec since 14 Dec 2026 (plant-settings-page.test.tsx) */}
      <LossAccountingRulesPage />
    </CrumbReachFromRoutes>,
    '/setup/plant-settings',
    '/setup/plant-settings',
  );
}
const card = async (title: string) => (await screen.findByRole('heading', { name: title })).closest('section') as HTMLElement;
/** The value of a label/value row: the `dd` after the `dt` reading `term`. */
const valueOf = (scope: HTMLElement, term: string) => {
  const label = within(scope).getByText(term, { selector: 'dt' });
  return label.nextElementSibling as HTMLElement;
};
const EPOCH = '1970-01-01T00:00:00.000Z';

afterEach(() => {
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
});

describe('page 62: Loss accounting rules (split from Plant settings 10 Dec 2026)', () => {
  it('Loss accounting rules: Loss accounting, the PLA cadence (4.10b), the seven plant rules (P6); each with one help button', async () => {
    show('SuperAdmin');
    const rules = ['Month close', 'Reconciliation deadlines', 'Coverage gate', 'Tolerance and coding gates', 'OEE rules', 'RCA triggers', 'Work reminders'];
    const order = ['Loss accounting', 'PLA cadence', ...rules];
    for (const title of order) {
      expect(within(await card(title)).getByRole('button', { name: `About this card: ${title}` })).toBeInTheDocument();
    }
    // UI review 62.3: the card with accounting weight comes first
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(order);
    expect(await card('Loss accounting')).toHaveAttribute('id', 'loss-accounting');
  });

  it('loss accounting: the facts of the version in force and since when; its help has the tolerance and the cross-check', async () => {
    show('SuperAdmin');
    const loss = await card('Loss accounting');
    const facts = await within(loss).findByTestId('loss-in-force');
    for (const text of ['Declared by the OT production loss event', 'OT planned figure']) expect(facts).toHaveTextContent(text);
    // UI review 62.4: the version is a row of the same list
    expect(valueOf(facts, 'Version')).toHaveTextContent('2 · in force since 27 Oct 00:00');
    await waitFor(() => expect(facts).toHaveTextContent('HDPE grade A'));
    // P4 4.2b: no accounting period or unit; each unit's PLA cadence decides
    for (const text of ['Accounting period', 'Accounting unit', 'HDPE Extruder 1']) expect(facts).not.toHaveTextContent(text);
    // UI review 62.8 (owner D28): every setting the approver signs off is a row, the tolerance and the cross-check included
    expect(valueOf(facts, 'Identity tolerance (t)')).toHaveTextContent(/^0\.5$/);
    expect(valueOf(facts, 'Stops cross-check')).toHaveTextContent('On');
    fireEvent.click(within(loss).getByRole('button', { name: 'About this card: Loss accounting' }));
    const help = await screen.findByRole('dialog', { name: 'About loss accounting' });
    expect(help).toHaveTextContent('Stops cross-check');
    // each fact once: the values in force are the rows, the help explains the terms
    expect(help).not.toHaveTextContent('t in force');
  });

  it('the seeded default reads "in force from the start", never 1970, in the card and in Versions (UI review 62.2)', async () => {
    const replaced = version({ id: 'v1', version: 1, inForce: false, effectiveFrom: EPOCH, basedOnId: null });
    show('SuperAdmin', 'user-1', { inForce: { ...IN_FORCE, policyId: 'v1', version: 1, effectiveFrom: EPOCH, policy: DECLARED }, versions: [version({}), replaced] });
    const loss = await card('Loss accounting');
    const facts = await within(loss).findByTestId('loss-in-force');
    expect(valueOf(facts, 'Version')).toHaveTextContent('1 · in force from the start');
    fireEvent.click(within(loss).getByTestId('loss-versions-toggle'));
    const rows = within(await within(loss).findByTestId('loss-versions')).getAllByTestId('loss-version');
    expect(rows[1]).toHaveTextContent('From the start');
    expect(loss).not.toHaveTextContent('1970');
  });

  it('a proposed version shows open with "Proposed" in info with its glyph, as the inbox; reza decides on its approval page (UI review 62.8, owner D28, fix round 6)', async () => {
    show('manager_approver', 'reza');
    const proposed = await within(await card('Loss accounting')).findByTestId('loss-proposed');
    const badge = within(proposed).getByText('Proposed').closest('[data-tone]') as HTMLElement;
    expect(badge).toHaveAttribute('data-tone', 'info');
    expect(badge.querySelector('svg')).not.toBeNull();
    expect(proposed).not.toHaveTextContent('Waiting for approval');
    const decide = within(proposed).getByRole('link', { name: /Review and decide/ });
    expect(decide).toHaveAttribute('href', `/approvals/loss-accounting/${PROPOSED.id}`);
    expect(decide.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(within(proposed).queryByRole('button', { name: /Approve/ })).toBeNull();
    expect(within(proposed).queryByRole('button', { name: /Reject/ })).toBeNull();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
  });

  it('the drafter is sent to the same approval page, where separation of duties applies', async () => {
    show('production_accountant', 'mina');
    const proposed = await within(await card('Loss accounting')).findByTestId('loss-proposed');
    expect(within(proposed).getByRole('link', { name: /Review and decide/ })).toBeInTheDocument();
    expect(within(proposed).queryByRole('button', { name: /Approve/ })).toBeNull();
  });

  it('Versions: In force success with its glyph, an older version neutral "Approved" with its start, who drafted and when', async () => {
    show('SuperAdmin');
    const loss = await card('Loss accounting');
    fireEvent.click(await within(loss).findByTestId('loss-versions-toggle'));
    const list = await within(loss).findByTestId('loss-versions');
    const rows = within(list).getAllByTestId('loss-version');
    expect(rows).toHaveLength(VERSIONS.length);
    const inForce = within(rows[1]).getByText('In force').closest('[data-tone]') as HTMLElement;
    expect(inForce).toHaveAttribute('data-tone', 'success');
    expect(inForce.querySelector('svg')).not.toBeNull();
    expect(within(rows[2]).getByText('Approved').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
    expect(rows[2]).toHaveTextContent('From 18 Oct 00:00');
    await waitFor(() => expect(rows[0]).toHaveTextContent('Drafted by Mina · 13 Nov 10:42'));
  });
});
