import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderAt } from '@/features/users/page60-test-world';
import { looksLikeRawId } from '@/features/ux-kit/labels/assert-no-raw-id';
import { actAs } from '@/test/acting-user';
import { AuditEntryPage } from './audit-entry-page';
import { stubAudit, TASK_ENTRY } from './page63-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'site', loading: false }) }));

beforeEach(() => {
  actAs('SuperAdmin');
  stubAudit();
});
afterEach(() => vi.unstubAllGlobals());

describe('page 63: an audit entry', () => {
  it('"Audit log › Created · Task", the parent the list as left; "Open task" top right; the facts, no id', async () => {
    const view = renderAt(<AuditEntryPage />, '/audit/e1?back=%2Faudit%3Fentity%3DTask', '/audit/:entryId');
    const header = (await screen.findByRole('heading', { level: 1, name: 'Created · Task' })).closest('header') as HTMLElement;
    expect(within(header).getByRole('link', { name: 'Audit log' })).toHaveAttribute('href', '/audit?entity=Task');
    expect(within(header).getByRole('link', { name: 'Open task' })).toHaveAttribute('href', '/tasks/t1');
    const card = screen.getByTestId('audit-entry-facts');
    for (const term of ['Time', 'User', 'Record', 'Summary']) expect(within(card).getByText(term, { selector: 'dt' })).toBeInTheDocument();
    expect(within(card).getByText(TASK_ENTRY.message as string)).toBeInTheDocument();
    expect(within(card).getByText('Replace seal')).toBeInTheDocument();
    expect(looksLikeRawId(view.container.textContent ?? '')).toBe(false);
    expect(screen.queryByText(TASK_ENTRY.entityId as string)).toBeNull();
    expect(screen.queryByTestId('audit-entry-change')).toBeNull();
  });

  it('refusal: a production engineer is refused the entry under "Administration", in the current words (fix round 6)', () => {
    actAs('production_engineer');
    renderAt(<AuditEntryPage />, '/audit/e1', '/audit/:entryId');
    const header = screen.getByRole('heading', { level: 1, name: 'Audit entry' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(screen.getByText('Your roles in this plant do not include Audit log.')).toBeInTheDocument();
    expect(screen.queryByText(/permission/)).toBeNull();
  });

  it('a recorded change: Field · Before · After, one row per field, nothing left out; other recorded facts with the entry', async () => {
    renderAt(<AuditEntryPage />, '/audit/e2', '/audit/:entryId');
    const change = await screen.findByTestId('audit-entry-change');
    expect(within(change).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Field', 'Before', 'After']);
    const week = within(change).getByRole('row', { name: /Week start/ });
    expect(within(week).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['Week start', 'monday', 'saturday']);
    expect(within(within(change).getByRole('row', { name: /Timezone/ })).getByText('Not set')).toBeInTheDocument();
    expect(within(screen.getByTestId('audit-entry-facts')).getByText('10.0.0.7')).toBeInTheDocument();
  });

  it('an entry whose record has no page: no Open button; the action and type in the title', async () => {
    renderAt(<AuditEntryPage />, '/audit/e4', '/audit/:entryId');
    const header = (await screen.findByRole('heading', { level: 1, name: 'Signed in · User session' })).closest('header') as HTMLElement;
    expect(within(header).getAllByRole('link')).toHaveLength(1);
  });
});
