import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ListFilters } from '../hooks/use-list-filters';
import { ListBand, type ListBandProps } from './list-band';
import { listBandSummary } from './list-band-summary';

const FILTERS: ListFilters = { q: '', status: 'active', sort: 'code' };

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
function viewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

const show = (props: Partial<ListBandProps> = {}) => {
  const onChange = vi.fn();
  render(<ListBand label="Assets scope" filters={FILTERS} onChange={onChange} searchLabel="Search assets" {...props} />);
  return onChange;
};

/** Pages 43–63 C-2: the list filter toolbar as a band (`PageBand` rules: unlabelled fields named by their options, a phone summary below 640 px). */
describe('ListBand, the master-data list band', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('one named band: search, Status and Sort, unlabelled, named for screen readers only', () => {
    viewport(1440);
    show();
    const band = screen.getByRole('group', { name: 'Assets scope' });
    expect(band).toHaveClass('rounded-lg', 'border', 'bg-card');
    expect(within(band).getByRole('searchbox', { name: 'Search assets' })).toBeInTheDocument();
    const status = within(band).getByRole('combobox', { name: 'Status' }) as HTMLSelectElement;
    const sort = within(band).getByRole('combobox', { name: 'Sort' }) as HTMLSelectElement;
    expect(status.selectedOptions[0].textContent).toBe('Active');
    expect(sort.selectedOptions[0].textContent).toBe('Code (A–Z)');
    for (const word of ['Search', 'Status', 'Sort']) expect(screen.queryByText(word, { selector: 'label:not(.sr-only)' })).toBeNull();
    expect(status).toHaveClass('h-9', 'sm:w-48');
    expect(sort).toHaveClass('h-9', 'sm:w-44');
  });

  it('the choices write the URL filters through onChange; the search after its pause', () => {
    viewport(1440);
    vi.useFakeTimers();
    const onChange = show();
    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'all' } });
    expect(onChange).toHaveBeenLastCalledWith({ status: 'all' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort' }), { target: { value: 'name' } });
    expect(onChange).toHaveBeenLastCalledWith({ sort: 'name' });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search assets' }), { target: { value: 'pump' } });
    act(() => vi.advanceTimersByTime(400));
    expect(onChange).toHaveBeenLastCalledWith({ q: 'pump' });
  });

  it('a page’s own scope field leads; the far-end links come last', () => {
    viewport(1440);
    show({ leading: { content: <select aria-label="Unit"><option>All units</option></select>, summary: 'All units' }, end: <a href="/master-data/assets/new">Add asset</a> });
    const unit = screen.getByRole('combobox', { name: 'Unit' });
    const search = screen.getByRole('searchbox', { name: 'Search assets' });
    const end = screen.getByRole('link', { name: 'Add asset' });
    expect(unit.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(search.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('a list sorted by name only offers its own sort choices', () => {
    viewport(1440);
    show({ sortLabels: { name: 'Name (A–Z)', '-createdAt': 'Newest first' }, filters: { ...FILTERS, sort: 'name' } });
    const sort = screen.getByRole('combobox', { name: 'Sort' });
    expect(within(sort).getAllByRole('option').map((option) => option.textContent)).toEqual(['Name (A–Z)', 'Newest first']);
  });

  it('below 640 px the band is one button reading what it is set to', () => {
    viewport(390);
    show({ leading: { content: <select aria-label="Unit"><option>All units</option></select>, summary: 'All units' } });
    expect(screen.getByRole('button', { name: 'Assets scope: All units · Active · Code (A–Z)' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Status' })).toBeNull();
  });
});

describe('listBandSummary', () => {
  it('the scope words, the search in quotes, the status and the sort, in the controls’ own words', () => {
    expect(listBandSummary(FILTERS)).toBe('Active · Code (A–Z)');
    expect(listBandSummary({ q: ' pump ', status: 'all', sort: '-createdAt' }, undefined, 'HDPE Extruder 1')).toBe('HDPE Extruder 1 · “pump” · Active and retired · Newest first');
    expect(listBandSummary({ ...FILTERS, sort: 'name' }, { name: 'Name (A–Z)' })).toBe('Active · Name (A–Z)');
  });
});
