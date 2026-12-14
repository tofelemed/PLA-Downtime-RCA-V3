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
/** The hover lines of a card's version badge (owner 14 Dec 2026), shown on keyboard focus; plant-date spaces as plain ones. */
const badgeDetails = async (scope: HTMLElement) => {
  within(scope).getByRole('button', { name: /^v\d/ }).focus();
  return [...(await screen.findByRole('tooltip')).querySelectorAll('p')].map((line) => line.textContent?.replace(/\s/g, ' '));
};

afterEach(() => {
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
});

describe('page 62: Loss accounting rules (split from Plant settings 10 Dec 2026)', () => {
  it('Loss accounting rules: two groups — Accounting, then Close & follow-up; "?" only on the cards with a formula or hard rule; RCA triggers left for the RCA library (owner 14 Dec 2026)', async () => {
    show('SuperAdmin');
    const accounting = ['Loss accounting', 'PLA cadence', 'Tolerance and coding gates', 'Coverage gate', 'OEE rules'];
    const close = ['Month close', 'Reconciliation deadlines', 'Work reminders'];
    const withHelp = ['Loss accounting', 'PLA cadence', 'Tolerance and coding gates', 'Coverage gate', 'Month close'];
    for (const title of [...accounting, ...close]) {
      const help = within(await card(title)).queryByRole('button', { name: `About this card: ${title}` });
      expect(Boolean(help), title).toBe(withHelp.includes(title));
    }
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Accounting', 'Close & follow-up']);
    const titlesOf = (group: string) => within(screen.getByRole('region', { name: group })).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
    // UI review 62.3: the card with accounting weight comes first
    expect(titlesOf('Accounting').filter((title) => accounting.includes(title ?? ''))).toEqual(accounting);
    expect(titlesOf('Close & follow-up')).toEqual(close);
    expect(screen.queryByRole('heading', { name: 'RCA triggers' })).toBeNull();
    expect(await card('Loss accounting')).toHaveAttribute('id', 'loss-accounting');
  });

  it('loss accounting: the rules in force as rows, the version and since when on the head badge; its help has the tolerance formula', async () => {
    show('SuperAdmin');
    const loss = await card('Loss accounting');
    const facts = await within(loss).findByTestId('loss-in-force');
    for (const text of ['Declared by the OT production loss event', 'OT planned figure']) expect(facts).toHaveTextContent(text);
    // owner 14 Dec 2026: the version is one badge in the head, when and who on its hover; the card lists only the rules
    expect(within(facts).queryByText('Version', { selector: 'dt' })).toBeNull();
    await waitFor(() => expect(within(loss).getByTestId('loss-version-badge')).toHaveTextContent('v2 · Signed off'));
    expect(await badgeDetails(loss)).toEqual(['In force since 27 Oct 00:00', 'Approved by Reza · 26 Oct 14:30']);
    await waitFor(() => expect(facts).toHaveTextContent('HDPE grade A'));
    // P4 4.2b: no accounting period or unit; each unit's PLA cadence decides
    for (const text of ['Accounting period', 'Accounting unit', 'HDPE Extruder 1']) expect(facts).not.toHaveTextContent(text);
    // UI review 62.8 (owner D28): every setting the approver signs off is a row, the tolerance and the cross-check included
    expect(valueOf(facts, 'Identity tolerance (t)')).toHaveTextContent(/^0\.5$/);
    expect(valueOf(facts, 'Stops cross-check')).toHaveTextContent('On');
    fireEvent.click(within(loss).getByRole('button', { name: 'About this card: Loss accounting' }));
    const help = await screen.findByRole('dialog', { name: 'About loss accounting' });
    // owner 14 Dec 2026: the "?" holds the formula only; the values in force are the rows
    expect(help).toHaveTextContent('Identity tolerance');
    expect(help).not.toHaveTextContent('t in force');
  });

  it('the seeded default reads "In force from the start", never 1970, on the badge and in Versions (UI review 62.2)', async () => {
    const replaced = version({ id: 'v1', version: 1, inForce: false, effectiveFrom: EPOCH, basedOnId: null });
    show('SuperAdmin', 'user-1', { inForce: { ...IN_FORCE, policyId: 'v1', version: 1, effectiveFrom: EPOCH, policy: DECLARED }, versions: [version({}), replaced] });
    const loss = await card('Loss accounting');
    await within(loss).findByTestId('loss-in-force');
    await waitFor(() => expect(within(loss).getByTestId('loss-version-badge')).toHaveTextContent('v1 ·'));
    expect((await badgeDetails(loss))[0]).toBe('In force from the start');
    fireEvent.click(within(loss).getByTestId('loss-versions-toggle'));
    const rows = within(await screen.findByTestId('loss-versions')).getAllByTestId('loss-version');
    expect(rows[1]).toHaveTextContent('From the start');
    expect(loss).not.toHaveTextContent('1970');
    expect(screen.getByTestId('loss-versions-dialog')).not.toHaveTextContent('1970');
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
    const list = await screen.findByTestId('loss-versions');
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
