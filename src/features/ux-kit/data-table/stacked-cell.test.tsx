import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DataTable } from './data-table';
import { StackedCell } from './stacked-cell';

/** UI review X16: below 640 px a page hands its narrow table one column whose cell is the row as stacked lines. */
describe('StackedCell', () => {
  it('joins each line\'s parts with a dot that sticks to the part before it, and keeps short parts whole', () => {
    render(<StackedCell testId="cell" lines={[{ parts: ['17 Oct', '06:00'], keepWhole: true, tone: 'strong', testId: 'one' }, { parts: ['Target 224.00', 'Gap 35.00'], tone: 'muted', testId: 'two' }]} />);
    const one = screen.getByTestId('one');
    expect(one.textContent).toBe('17 Oct\u00a0· 06:00');
    expect(one.textContent).not.toMatch(/ ·/);
    expect(one).not.toHaveClass('font-medium');
    expect(within(one).getByText('06:00')).toHaveClass('whitespace-nowrap');
    expect(screen.getByTestId('two')).toHaveClass('text-muted-foreground');
    expect(within(screen.getByTestId('two')).getByText('Gap 35.00')).not.toHaveClass('whitespace-nowrap');
  });

  it('sets a badge after the parts with a space, leaves out an empty line and puts the action on its own line', () => {
    render(
      <StackedCell
        testId="cell"
        lines={[{ parts: ['Unaccounted 12.00 t'], badge: <span data-tone="danger">Unaccounted</span>, testId: 'state' }, { parts: [], testId: 'empty' }]}
        action={<a href="/rca">Start investigation</a>}
        actionTestId="action"
      />,
    );
    expect(screen.getByTestId('state').textContent).toBe('Unaccounted 12.00 t Unaccounted');
    expect(screen.queryByTestId('empty')).toBeNull();
    expect(screen.getByTestId('action')).toContainElement(screen.getByRole('link', { name: 'Start investigation' }));
    expect(screen.getByTestId('cell').children).toHaveLength(2);
  });

  it('carries the row\'s data attributes', () => {
    render(<StackedCell testId="cell" lines={[{ parts: ['x'] }]} attributes={{ 'data-period-id': 'p1' }} />);
    expect(screen.getByTestId('cell')).toHaveAttribute('data-period-id', 'p1');
  });

  it('in a DataTable the stacked row keeps its click, keyboard opening and name', () => {
    const open = vi.fn();
    render(
      <DataTable
        caption="Periods"
        columns={[{ id: 'period', header: 'Period', cell: (row: { id: string }) => <StackedCell testId="stacked" lines={[{ parts: [row.id, '06:00'] }]} /> }]}
        rows={[{ id: '17 Oct · A' }]}
        getRowKey={(row) => row.id}
        pager="none"
        onRowClick={open}
        rowLabel={(row) => `Open period ${row.id}`}
      />,
    );
    const stacked = screen.getByTestId('stacked');
    const tableRow = stacked.closest('tr') as HTMLElement;
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Period']);
    expect(within(tableRow).getByText('Open period 17 Oct · A.')).toBeInTheDocument();
    fireEvent.click(stacked);
    fireEvent.keyDown(tableRow, { key: 'Enter' });
    expect(open).toHaveBeenCalledTimes(2);
  });
});
