import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));

const { VersionActions } = await import('./version-actions');

const DECIDE_AT = '/approvals/flow-route/fr-1?back=%2Fmaster-data%2Fplant-flow%23flow-route-fr-1';

let calls: V2Call[];
let reply: (call: V2Call) => Response;

const wrap = (node: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  actAs('manager_approver');
  reply = () => jsonResponse(200, {});
  calls = stubV2Fetch((call) => reply(call));
});
afterEach(() => {
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
});

/** Page 48 Ask 48.2 (a): plant flow decides drafts on the approval detail; the opt-in `decideAt` replaces Approve. */
describe('VersionActions decideAt (opt-in)', () => {
  it('a draft shows "Review and decide ↗" to the approval page instead of Approve, supersede and Retire', () => {
    wrap(<VersionActions resource="flow-routes" id="fr-1" state="draft" timezone="Asia/Tehran" authorId="u-charlotte" decideAt={DECIDE_AT} />);
    const link = screen.getByRole('link', { name: 'Review and decide' });
    expect(link).toHaveAttribute('href', DECIDE_AT);
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(screen.queryByTestId('approve-version')).toBeNull();
    expect(screen.queryByTestId('supersede')).toBeNull();
    expect(screen.queryByRole('button', { name: /Retire/ })).toBeNull();
  });

  it('an approved version keeps Retire behind its confirmation; a retired one renders nothing', () => {
    const { unmount } = wrap(<VersionActions resource="flow-routes" id="fr-1" state="approved" timezone="Asia/Tehran" decideAt={DECIDE_AT} />);
    expect(screen.queryByRole('link', { name: 'Review and decide' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retire…' }));
    expect(screen.getByRole('alertdialog', { name: 'Retire this flow route?' })).toBeInTheDocument();
    unmount();
    const { container } = wrap(<VersionActions resource="flow-routes" id="fr-1" state="retired" timezone="Asia/Tehran" decideAt={DECIDE_AT} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('a role that cannot approve gets no link', () => {
    actAs('production_engineer');
    const { container } = wrap(<VersionActions resource="flow-routes" id="fr-1" state="draft" timezone="Asia/Tehran" decideAt={DECIDE_AT} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('without decideAt every caller is unchanged: Approve, the supersede tick, Retire…; a retired version has no actions (UI review 53.2)', () => {
    const { unmount } = wrap(<VersionActions resource="rates" id="r2" state="draft" timezone="Asia/Tehran" authorId="someone-else" />);
    expect(screen.getByTestId('approve-version')).toHaveTextContent(/^Approve$/);
    expect(screen.getByTestId('supersede')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retire…' })).toBeInTheDocument();
    unmount();
    const { container } = wrap(<VersionActions resource="rates" id="r2" state="retired" timezone="Asia/Tehran" />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText(/kept as history/)).toBeNull();
  });
});

/** Page 53 ruling 10 (pages 48, 51, 53 by opt-in): "Approve…" opens a confirmation holding the supersede choice and any refusal. */
describe('VersionActions confirmApprove (opt-in)', () => {
  it('"Approve…" asks first; the supersede tick sits inside; confirming posts the unchanged request', async () => {
    wrap(<VersionActions resource="rates" id="r2" state="draft" timezone="Asia/Tehran" authorId="someone-else" version={3} confirmApprove />);
    expect(screen.queryByTestId('supersede')).toBeNull();
    fireEvent.click(screen.getByTestId('approve-version'));
    expect(screen.getByTestId('approve-version')).toHaveTextContent('Approve…');
    const dialog = screen.getByRole('alertdialog', { name: 'Approve rate version 3?' });
    expect(dialog).toHaveTextContent('New plans and calculations from its start use this version.');
    expect(dialog).not.toHaveTextContent('revaluation');
    const supersede = within(dialog).getByRole('checkbox', { name: "End the approved version it overlaps at this version's start" });
    expect(supersede).toHaveAttribute('data-testid', 'supersede');
    expect(calls).toHaveLength(0);
    fireEvent.click(supersede);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve rate version' }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].url.pathname).toMatch(/\/v2\/rates\/r2\/approve$/);
    expect(calls[0].body).toEqual({ supersede: true });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it('an overlap refusal shows inside the confirmation, which stays open', async () => {
    reply = () => jsonResponse(409, errorBody('VERSION_OVERLAP', 'overlap', { conflicts: [{ id: 'r0', version: 1, effectiveFrom: '2026-10-01T02:30:00.000Z', effectiveTo: null }] }));
    wrap(<VersionActions resource="rates" id="r2" state="draft" timezone="Asia/Tehran" authorId="someone-else" confirmApprove />);
    fireEvent.click(screen.getByTestId('approve-version'));
    const dialog = screen.getByRole('alertdialog', { name: 'Approve this rate version?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve rate version' }));
    await waitFor(() => expect(within(dialog).getByTestId('refusal')).toHaveAttribute('data-code', 'VERSION_OVERLAP'));
    expect(screen.getByRole('alertdialog')).toBe(dialog);
  });

  it('a valuation rate says that approving queues a revaluation', () => {
    actAs('finance_approver');
    wrap(<VersionActions resource="valuation-rates" id="v1" state="draft" timezone="Asia/Tehran" authorId="someone-else" confirmApprove />);
    fireEvent.click(screen.getByTestId('approve-version'));
    expect(screen.getByRole('alertdialog', { name: 'Approve this valuation rate?' })).toHaveTextContent(
      'Approving queues a revaluation of the periods it covers; approved periods get a change proposal, never an overwrite.',
    );
  });

  it('the author’s own draft stays disabled, with no dialog', () => {
    actAs('manager_approver', 'author-1');
    wrap(<VersionActions resource="rates" id="r2" state="draft" timezone="Asia/Tehran" authorId="author-1" confirmApprove />);
    const button = screen.getByTestId('approve-version');
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

/** UI review 53.2 and 55.6: one look for Retire in Configuration; 53.3: retiring the version in force says what it leaves behind. */
describe('VersionActions retire (UI review 53.2, 53.3, 55.6)', () => {
  it('the row trigger reads "Retire…" in the outline look, never the destructive fill', () => {
    wrap(<VersionActions resource="rates" id="r1" state="approved" timezone="Asia/Tehran" />);
    const retire = screen.getByRole('button', { name: 'Retire…' });
    expect(retire).toHaveAttribute('data-variant', 'outline');
    expect(retire.className).not.toMatch(/destructive/);
  });

  it('an in-force version’s confirmation carries what retiring leaves behind; a version not in force does not', () => {
    const note = 'until another is approved, new plans and calculations of this profile have no sustained rate.';
    const { unmount } = wrap(<VersionActions resource="rates" id="r1" state="approved" timezone="Asia/Tehran" retireNote={note} />);
    fireEvent.click(screen.getByRole('button', { name: 'Retire…' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Retire this rate version?' });
    expect(within(dialog).getByTestId('retire-in-force')).toHaveTextContent(`This is the version in force: ${note}`);
    unmount();
    wrap(<VersionActions resource="rates" id="r1" state="approved" timezone="Asia/Tehran" />);
    fireEvent.click(screen.getByRole('button', { name: 'Retire…' }));
    expect(within(screen.getByRole('alertdialog')).queryByTestId('retire-in-force')).toBeNull();
  });
});
