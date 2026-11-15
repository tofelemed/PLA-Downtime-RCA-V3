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
  it('eyebrow and "Audit entry"; the band returns to the list as left and opens the record; the facts, no id', async () => {
    const view = renderAt(<AuditEntryPage />, '/audit/e1?back=%2Faudit%3Fentity%3DTask', '/audit/:entryId');
    const header = (await screen.findByRole('heading', { level: 1, name: 'Audit entry' })).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    const band = await screen.findByRole('group', { name: 'Audit entry' });
    expect(within(band).getByRole('link', { name: /Audit log/ })).toHaveAttribute('href', '/audit?entity=Task');
    const record = within(band).getByRole('link', { name: /Task/ });
    expect(record).toHaveAttribute('href', '/tasks/t1');
    expect(record.querySelector('[data-exit-glyph]')).not.toBeNull();
    const card = (await screen.findByRole('heading', { name: 'Entry' })).closest('section') as HTMLElement;
    for (const term of ['Time', 'User', 'Summary']) expect(within(card).getByText(term, { selector: 'dt' })).toBeInTheDocument();
    expect(within(card).getByText(TASK_ENTRY.message as string)).toBeInTheDocument();
    expect(looksLikeRawId(view.container.textContent ?? '')).toBe(false);
    expect(screen.queryByText(TASK_ENTRY.entityId as string)).toBeNull();
  });

  it('refusal: a production engineer is refused the entry under "Administration", in the current words (fix round 6)', () => {
    actAs('production_engineer');
    renderAt(<AuditEntryPage />, '/audit/e1', '/audit/:entryId');
    const header = screen.getByRole('heading', { level: 1, name: 'Audit entry' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Administration')).toBeInTheDocument();
    expect(screen.getByText('Your roles in this plant do not include Audit log.')).toBeInTheDocument();
    expect(screen.queryByText(/permission/)).toBeNull();
  });

  it('the band names the entry: the action badge and the record type first, "Audit log ↗" last; the card leaves them out (UI review 63.7)', async () => {
    renderAt(<AuditEntryPage />, '/audit/e1', '/audit/:entryId');
    const band = await screen.findByRole('group', { name: 'Audit entry' });
    const badge = within(band).getByText('Created').closest('[data-tone]') as HTMLElement;
    expect(badge).toHaveAttribute('data-tone', 'neutral');
    const record = within(band).getByRole('link', { name: /Task/ });
    const exit = within(band).getByRole('link', { name: /Audit log/ });
    expect(badge.compareDocumentPosition(record) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(record.compareDocumentPosition(exit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const card = (await screen.findByRole('heading', { name: 'Entry' })).closest('section') as HTMLElement;
    expect(within(card).queryByText('Action', { selector: 'dt' })).toBeNull();
    expect(within(card).queryByText('Record type', { selector: 'dt' })).toBeNull();
  });

  it('an entry whose record has no page names its type as text in the band', async () => {
    renderAt(<AuditEntryPage />, '/audit/e4', '/audit/:entryId');
    const band = await screen.findByRole('group', { name: 'Audit entry' });
    expect(within(band).getByText('Signed in').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
    expect(within(band).getByText('User session')).toBeInTheDocument();
    expect(within(band).getAllByRole('link')).toHaveLength(1);
  });
});
