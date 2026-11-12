import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { DataTable } from './data-table';
import { ListPager } from './data-table-pager';
import { SplitHeading } from './split-heading';
import type { DataTableColumn } from './data-table-types';
import { PAGE_SIZE_OPTIONS, type PagerModel } from './pager-model';

interface Item {
  id: string;
  name: string;
  qty: number;
}

const rows: Item[] = [
  { id: 'a', name: 'Extruder 1', qty: 12 },
  { id: 'b', name: 'Extruder 2', qty: 7 },
];

const columns: ReadonlyArray<DataTableColumn<Item>> = [
  { id: 'name', header: 'Unit', cell: (row) => row.name },
  { id: 'qty', header: 'Lost quantity', cell: (row) => `${row.qty} t`, align: 'right' },
  { id: 'note', header: 'Over-accounted / plan', cell: () => 'n/a', wrapHeader: true },
];

/** jsdom has no layout: the table's scroll box reports `scrollWidth` × `clientWidth`. */
function stubWidths(scrollWidth: number, clientWidth: number) {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(scrollWidth);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(clientWidth);
}

afterEach(() => vi.restoreAllMocks());

/** UI review X5 (owner D15/D16): wide tables at 1000 and 390 px keep their row names and show that they scroll. */
describe('DataTable at narrow widths (UI review X5)', () => {
  it('(a) stickyFirstColumn keeps the row name at the start edge on the card surface; other columns scroll', () => {
    render(<DataTable caption="Losses" columns={columns} rows={rows} getRowKey={(row) => row.id} pager="none" stickyFirstColumn />);
    const firstHead = screen.getByRole('columnheader', { name: 'Unit' });
    expect(firstHead).toHaveClass('sticky', 'start-0', 'bg-card');
    expect(screen.getByText('Extruder 1').closest('td')).toHaveClass('sticky', 'start-0', 'bg-card');
    expect(screen.getByText('12 t').closest('td')).not.toHaveClass('sticky');
  });

  it('(a) without the option no cell is sticky sideways', () => {
    render(<DataTable caption="Losses" columns={columns} rows={rows} getRowKey={(row) => row.id} pager="none" />);
    expect(screen.getByText('Extruder 1').closest('td')).not.toHaveClass('sticky');
  });

  it('(b, c) a table that overflows is a labelled, focusable region with an end fade until scrolled to the end', () => {
    stubWidths(900, 300);
    render(<DataTable caption="Losses" columns={columns} rows={rows} getRowKey={(row) => row.id} pager="none" />);
    const region = screen.getByRole('region', { name: 'Losses (scrolls sideways)' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(screen.getByTestId('scroll-fade-end')).toHaveAttribute('aria-hidden', 'true');
    region.scrollLeft = 600;
    fireEvent.scroll(region);
    expect(screen.queryByTestId('scroll-fade-end')).toBeNull();
  });

  it('(b, c) a table that fits shows no fade and adds no tab stop; `scrollable` still makes the region', () => {
    stubWidths(300, 300);
    const { unmount } = render(<DataTable caption="Losses" columns={columns} rows={rows} getRowKey={(row) => row.id} pager="none" />);
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByTestId('scroll-fade-end')).toBeNull();
    unmount();
    render(<DataTable caption="Losses" columns={columns} rows={rows} getRowKey={(row) => row.id} pager="none" scrollable />);
    expect(screen.getByRole('region', { name: 'Losses (scrolls sideways)' })).toHaveAttribute('tabindex', '0');
  });

  it('(d) a column may let its heading wrap; every other heading stays on one line', () => {
    render(<DataTable caption="Losses" columns={columns} rows={rows} getRowKey={(row) => row.id} pager="none" />);
    expect(screen.getByRole('columnheader', { name: 'Over-accounted / plan' })).toHaveClass('whitespace-normal');
    expect(screen.getByRole('columnheader', { name: 'Over-accounted / plan' })).not.toHaveClass('whitespace-nowrap');
    expect(screen.getByRole('columnheader', { name: 'Unit' })).toHaveClass('whitespace-nowrap');
  });

  it('(d) SplitHeading puts each line on its own line and the shared limit under them, muted and in normal case', () => {
    const split: DataTableColumn<Item> = { id: 'value', header: <SplitHeading lines={['Value (USD)']} whole="Contribution margin" />, headerLabel: 'Value (USD) · Contribution margin', align: 'right', cell: (row) => row.qty };
    render(<DataTable caption="Values" columns={[columns[0], split]} rows={rows} getRowKey={(row) => row.id} pager="none" />);
    const head = screen.getByRole('columnheader', { name: 'Value (USD) · Contribution margin' });
    expect(within(head).getByText('Value (USD)')).toHaveClass('block');
    expect(within(head).getByText('Contribution margin')).toHaveClass('block', 'normal-case', 'text-muted-foreground');
  });

  it('(e) figure cells (right-aligned) never break inside a value', () => {
    render(<DataTable caption="Losses" columns={columns} rows={rows} getRowKey={(row) => row.id} pager="none" />);
    expect(screen.getByText('12 t').closest('td')).toHaveClass('whitespace-nowrap');
    expect(screen.getByText('Extruder 1').closest('td')).not.toHaveClass('whitespace-nowrap');
  });
});

describe('ListPager on a keyset list (UI review 3.6)', () => {
  const keyset: PagerModel = {
    pageIndex: 0,
    pageSize: 20,
    pageSizeOptions: PAGE_SIZE_OPTIONS,
    setPageSize: () => undefined,
    canPrevious: false,
    canNext: true,
    previous: () => undefined,
    next: () => undefined,
    first: () => undefined,
    pageCount: null,
    totalCount: null,
    rangeStart: 21,
    rangeEnd: 40,
    isFetchingPage: false,
    mode: 'pages',
  };

  it('with no page count it states the position once, the range, between the step buttons', () => {
    render(<ListPager pager={keyset} label="Loss events pages" />);
    const previous = screen.getByRole('button', { name: 'Previous page' });
    const group = previous.parentElement as HTMLElement;
    expect(within(group).getByText('21–40')).toBeInTheDocument();
    expect(screen.getAllByText(/21–40/)).toHaveLength(1);
    expect(screen.queryByText(/^Page \d/)).toBeNull();
  });

  it('with a page count it keeps "Page x of y" and no range', () => {
    render(<ListPager pager={{ ...keyset, pageCount: 3, totalCount: 47 }} label="Loss events pages" />);
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.queryByText(/21–40/)).toBeNull();
  });
});

/** UI review 8.2 (X6): a value shared by a run of rows is a group heading row instead of a repeated column. */
describe('DataTable group heading rows (UI review 8.2)', () => {
  const grouped = [
    { id: 'a', name: 'Extruder 1', qty: 12, unit: 'unit100' },
    { id: 'b', name: 'Extruder 2', qty: 7, unit: 'unit100' },
    { id: 'c', name: 'Extruder 3', qty: 3, unit: 'unit200' },
  ];

  it('opens each run of rows with one heading row spanning every column, named by the group', () => {
    render(<DataTable<Item & { unit: string }> caption="Rates" columns={columns} rows={grouped} getRowKey={(row) => row.id} groupOf={(row) => row.unit} pager="none" />);
    const headings = screen.getAllByRole('rowheader');
    expect(headings.map((cell) => cell.textContent)).toEqual(['unit100', 'unit200']);
    for (const cell of headings) {
      expect(cell).toHaveAttribute('scope', 'rowgroup');
      expect(cell).toHaveAttribute('colspan', String(columns.length));
    }
    const bodyRows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(bodyRows.map((row) => row.textContent?.slice(0, 10))).toEqual(['unit100', 'Extruder 1', 'Extruder 2', 'unit200', 'Extruder 3']);
  });

  it('no groupOf: no heading rows', () => {
    render(<DataTable caption="Rates" columns={columns} rows={grouped} getRowKey={(row) => row.id} pager="none" />);
    expect(screen.queryAllByRole('rowheader')).toHaveLength(0);
  });
});
