import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let money = false;
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => ({ canViewMoney: money }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'Asia/Tehran', units: [], unitName: (id: string) => id }) }));
vi.mock('@/api/v2/queries/loss-statement', () => ({
  useLossStatement: () => ({ data: { pages: [{ isProvisional: true }] } }),
  fetchAllStatementRows: vi.fn(),
}));
vi.mock('@/api/v2/queries/pla-analytics', () => ({ useScopeWaterfall: () => ({ data: { isProvisional: true } }) }));

const { parseScope } = await import('../model/analytics-scope');
const { ScopeActions } = await import('./scope-actions');

const SEARCH = 'from=2026-10-28T02:30:00.000Z&to=2026-10-30T02:30:00.000Z&window=dates&units=u1';

function renderEnd(view: 'statement' | 'losses' | 'trends', extra = '') {
  const scope = parseScope(new URLSearchParams(SEARCH), 0);
  render(
    <MemoryRouter initialEntries={[`/pla-analytics?${SEARCH}${extra}`]}>
      <ScopeActions scope={scope} view={view} />
    </MemoryRouter>,
  );
}

describe('PLA band end (owner D11-7): actions every role uses stay; only "Reports & exports ↗" needs money', () => {
  beforeEach(() => {
    money = false;
  });

  it('statement, operator: the export (blocked while provisional, its reason reachable) and the way back to the event; no Reports link', () => {
    renderEnd('statement', '&source=event:e-7');
    const exportButton = screen.getByRole('button', { name: /Export statement \(CSV\)/ });
    expect(exportButton).toHaveAttribute('aria-disabled', 'true');
    expect(exportButton).not.toBeDisabled();
    const reasonId = exportButton.getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(reasonId)?.textContent).toMatch(/approved/i);
    expect(screen.getByRole('link', { name: 'Back to the event' })).toHaveAttribute('href', '/events/e-7');
    expect(screen.queryByRole('link', { name: 'Reports & exports' })).toBeNull();
  });

  it('statement, money role: the Reports link sits after the export', () => {
    money = true;
    renderEnd('statement');
    expect(screen.getByRole('button', { name: /Export statement/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reports & exports' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Back to the event' })).toBeNull();
  });

  it('loss tree, operator: "Downtime stops ↗" with the same units and window', () => {
    renderEnd('losses');
    const link = screen.getByRole('link', { name: 'Downtime stops' }).getAttribute('href') ?? '';
    expect(link).toContain('/downtime/stops?');
    expect(link).toContain('units=u1');
  });

  it('other loss views and pages: no downtime link; the Reports link only for money roles', () => {
    renderEnd('losses', '&breakdown=loss-events');
    expect(screen.queryByRole('link', { name: 'Downtime stops' })).toBeNull();
    money = true;
    renderEnd('trends');
    expect(screen.getByRole('link', { name: 'Reports & exports' })).toBeInTheDocument();
  });

  it('the exits carry the outlined exit icon, not the "↗" character that Windows draws as an emoji (UI review X3, 7.3)', () => {
    money = true;
    renderEnd('losses');
    for (const name of ['Downtime stops', 'Reports & exports']) {
      const link = screen.getByRole('link', { name });
      expect(link.textContent).not.toContain('↗');
      expect(link.querySelector('svg[data-exit-glyph]')).toHaveAttribute('aria-hidden', 'true');
      expect(link).not.toHaveClass('border');
    }
  });
});
