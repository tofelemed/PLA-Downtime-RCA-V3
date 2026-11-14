import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DataTable } from './data-table';
import { unitHeading } from './unit-heading';

/** UI review X17: report-table headings are uppercase, so the unit keeps its own case in a span ("(t)", never "(T)"). */
describe('unitHeading', () => {
  it('puts the unit in a normal-case span and names the column with the same words', () => {
    render(
      <table>
        <thead>
          <tr>
            <th aria-label={unitHeading('Target', 't').headerLabel}>{unitHeading('Target', 't').header}</th>
          </tr>
        </thead>
      </table>,
    );
    const header = screen.getByRole('columnheader', { name: 'Target (t)' });
    expect(header).toHaveTextContent(/^Target \(t\)$/);
    expect(header.querySelector('span.normal-case')).toHaveTextContent(/^\(t\)$/);
  });

  it('without a unit the heading is the bare name and needs no separate label', () => {
    expect(unitHeading('Target', null)).toEqual({ header: 'Target' });
    expect(unitHeading('Target', '')).toEqual({ header: 'Target' });
  });

  it('opt-in symbol (UI review 38.1): the symbol shares the unit’s normal-case span, so "u (t)" never reads "U (T)"', () => {
    render(
      <table>
        <thead>
          <tr>
            <th aria-label={unitHeading('Standard uncertainty', 't', 'u').headerLabel}>{unitHeading('Standard uncertainty', 't', 'u').header}</th>
            <th aria-label={unitHeading('Sensitivity', null, 'c').headerLabel}>{unitHeading('Sensitivity', null, 'c').header}</th>
          </tr>
        </thead>
      </table>,
    );
    const u = screen.getByRole('columnheader', { name: 'Standard uncertainty u (t)' });
    expect(u).toHaveTextContent(/^Standard uncertainty u \(t\)$/);
    expect(u.querySelector('span.normal-case')).toHaveTextContent(/^u \(t\)$/);
    const c = screen.getByRole('columnheader', { name: 'Sensitivity c' });
    expect(c.querySelector('span.normal-case')).toHaveTextContent(/^c$/);
  });

  it('spreads into a DataTable column', () => {
    render(<DataTable caption="Rows" columns={[{ id: 'target', ...unitHeading('Gap', 't'), cell: () => '1.00' }]} rows={[{ id: 'a' }]} getRowKey={(row) => row.id} pager="none" />);
    expect(screen.getByRole('columnheader', { name: 'Gap (t)' }).querySelector('span.normal-case')).toHaveTextContent('(t)');
  });
});
