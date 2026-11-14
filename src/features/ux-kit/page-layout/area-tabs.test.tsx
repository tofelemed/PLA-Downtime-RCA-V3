import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AreaTabs, type AreaTab } from './area-tabs';

const TABS: readonly AreaTab[] = [
  { key: 'units', label: 'Production units', to: '/master-data/units', testId: 'tab-units' },
  { key: 'assets', label: 'Assets', to: '/master-data/assets', testId: 'tab-assets' },
  { key: 'products', label: 'Products', to: '/master-data/products' },
];

const show = (props: Partial<Parameters<typeof AreaTabs>[0]> = {}) =>
  render(
    <MemoryRouter>
      <AreaTabs tabs={TABS} current="assets" {...props} />
    </MemoryRouter>,
  );

/** Pages 43–63 C-2: the Setup tab row takes the shared tab look (`TAB_ROW_CLASSES` / `tabLinkClass`), with an optional link at its end. */
describe('AreaTabs, the Setup tab row', () => {
  it('one row of links in the shared tab look that scrolls sideways on a phone', () => {
    show();
    const nav = screen.getByRole('navigation', { name: 'Pages of this setup area' });
    expect(nav).toHaveClass('relative', 'overflow-x-auto');
    const list = within(nav).getByRole('list');
    expect(list).toHaveClass('flex', 'flex-nowrap');
    expect(within(list).getAllByRole('listitem').map((item) => item.className)).toEqual(['shrink-0', 'shrink-0', 'shrink-0']);
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Production units', 'Assets', 'Products']);
  });

  it('the current tab is the selected surface with primary text; no tab uses the old muted fill', () => {
    const { container } = show();
    const current = screen.getByRole('link', { name: 'Assets' });
    expect(current).toHaveAttribute('aria-current', 'page');
    expect(current).toHaveClass('bg-surface-selected', 'text-action-primary');
    const other = screen.getByRole('link', { name: 'Production units' });
    expect(other).not.toHaveAttribute('aria-current');
    expect(other).toHaveClass('text-muted-foreground');
    expect(container.querySelector('.bg-muted')).toBeNull();
  });

  it('keeps the test ids and the hrefs', () => {
    show();
    expect(screen.getByTestId('tab-units')).toHaveAttribute('href', '/master-data/units');
    expect(screen.getByTestId('tab-assets')).toHaveAttribute('href', '/master-data/assets');
  });

  it('a single page has no tab row', () => {
    const { container } = show({ tabs: TABS.slice(0, 1) });
    expect(container).toBeEmptyDOMElement();
  });

  it('without an end link the nav itself carries the bottom rule', () => {
    show();
    expect(screen.getByRole('navigation', { name: 'Pages of this setup area' })).toHaveClass('border-b');
  });

  it('opt-in end: a link at the row’s far end, outside the tabs, under one shared bottom rule', () => {
    show({ end: <a href="/finance/valuation-rates">Valuation rates</a> });
    const nav = screen.getByRole('navigation', { name: 'Pages of this setup area' });
    const end = screen.getByRole('link', { name: 'Valuation rates' });
    expect(within(nav).queryByRole('link', { name: 'Valuation rates' })).toBeNull();
    expect(nav.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const row = screen.getByTestId('area-tabs-row');
    expect(row).toHaveClass('border-b');
    expect(row).toContainElement(nav);
    expect(nav).not.toHaveClass('border-b');
    expect(end.parentElement).toHaveClass('ms-auto', 'shrink-0');
  });
});
