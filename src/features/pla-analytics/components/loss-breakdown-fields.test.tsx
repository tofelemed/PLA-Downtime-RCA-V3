import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => ({ canViewMoney: true }) }));

const { parseScope } = await import('../model/analytics-scope');
const { LossBreakdownFields } = await import('./loss-breakdown-fields');

const scope = (search = '') => parseScope(new URLSearchParams(`from=2026-10-01T00:00:00.000Z&to=2026-10-31T00:00:00.000Z&window=dates${search}`), 0);

describe('Loss breakdown band fields (owner page rules: unlabelled, named by short options; D8 OEE component select)', () => {
  it('loss tree: Group by reads "By reason" … "By unit", with no visible label', () => {
    render(<LossBreakdownFields breakdown="tree" scope={scope()} onChange={vi.fn()} />);
    const groupBy = screen.getByLabelText('Group by');
    expect([...groupBy.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['By reason', 'By impact', 'By OEE component', 'By loss kind', 'By unit']);
    expect(screen.getByText('Group by')).toHaveClass('sr-only');
    expect(screen.getByText('Metric')).toHaveClass('sr-only');
  });

  it('the Metric and Value selects use short band options; the full name stays in the Amount heading (UI review 3.2)', () => {
    const { unmount } = render(<LossBreakdownFields breakdown="tree" scope={scope()} onChange={vi.fn()} />);
    expect([...screen.getByLabelText('Metric').querySelectorAll('option')].map((o) => o.textContent)).toEqual(['Lost quantity', 'Policy default view', 'Economic impact', 'Contribution margin', 'Standard cost', 'Operational cost']);
    unmount();
    render(<LossBreakdownFields breakdown="opportunities" scope={scope()} onChange={vi.fn()} />);
    const value = [...screen.getByLabelText('Value').querySelectorAll('option')].map((o) => o.textContent);
    expect(value).toContain('Operational cost');
    expect(value).not.toContain('Operational cost (per hour of downtime)');
  });

  it('loss events: the event type and the OEE component, the component sent as the scope\'s eventOee', () => {
    const onChange = vi.fn();
    render(<LossBreakdownFields breakdown="loss-events" scope={scope('&oee=availability')} onChange={onChange} />);
    const component = screen.getByLabelText('OEE component');
    expect(component).toHaveValue('availability');
    expect([...component.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['All components', 'Availability', 'Performance', 'Quality']);
    fireEvent.change(component, { target: { value: 'all' } });
    expect(onChange).toHaveBeenCalledWith({ eventOee: 'all' });
    expect(screen.getByLabelText('Event type')).toHaveValue('all');
  });
});
