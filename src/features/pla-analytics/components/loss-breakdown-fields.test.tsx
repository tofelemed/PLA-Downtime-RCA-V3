import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const { parseScope } = await import('../model/analytics-scope');
const { LossBreakdownFields } = await import('./loss-breakdown-fields');

const scope = (search = '') => parseScope(new URLSearchParams(`from=2026-10-01T00:00:00.000Z&to=2026-10-31T00:00:00.000Z&window=dates${search}`), 0);

describe('Loss breakdown card-head fields (owner page rules: unlabelled, named by short options; owner 13 Dec 2026)', () => {
  it('loss tree: only Group by, reading "By reason" … "By unit", with no visible label; no Metric (money is Top opportunities\')', () => {
    render(<LossBreakdownFields breakdown="tree" scope={scope()} onChange={vi.fn()} />);
    const groupBy = screen.getByLabelText('Group by');
    expect([...groupBy.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['By reason', 'By impact', 'By OEE component', 'By loss kind', 'By unit']);
    expect(screen.getByText('Group by')).toHaveClass('sr-only');
    expect(screen.queryByLabelText('Metric')).toBeNull();
    expect(screen.getAllByRole('combobox')).toHaveLength(1);
  });

  it('top opportunities: one Valuation view select with short options; the full name stays in the Amount heading (UI review 3.2)', () => {
    const onChange = vi.fn();
    render(<LossBreakdownFields breakdown="opportunities" scope={scope()} onChange={onChange} />);
    const value = screen.getByLabelText('Valuation view');
    const options = [...value.querySelectorAll('option')].map((o) => o.textContent);
    expect(options).toEqual(['Policy default view', 'Economic impact', 'Contribution margin', 'Standard cost', 'Operational cost']);
    fireEvent.change(value, { target: { value: 'margin' } });
    expect(onChange).toHaveBeenCalledWith({ valueMetric: 'margin' });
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

  it('repeat causes: no field of its own', () => {
    const { container } = render(<LossBreakdownFields breakdown="repeat-causes" scope={scope()} onChange={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});
