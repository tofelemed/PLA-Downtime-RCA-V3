import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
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
    expect(within(list).getAllByRole('listitem').map((item) => item.className)).toEqual(['shrink-0 snap-start', 'shrink-0 snap-start', 'shrink-0 snap-start']);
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
    expect(row).toHaveClass('sm:border-b');
    expect(row).toContainElement(nav);
    expect(nav).toHaveClass('sm:border-b-0');
    expect(end.parentElement).toHaveClass('sm:ms-auto', 'shrink-0');
  });

  it('opt-in end below 640 px (UI review 55.3): the link drops to its own line under the tabs, right-aligned, so the tabs keep the row', () => {
    show({ end: <a href="/finance/valuation-rates">Valuation rates</a> });
    const row = screen.getByTestId('area-tabs-row');
    const nav = screen.getByRole('navigation', { name: 'Pages of this setup area' });
    // phone first: a column, the nav full width with its own rule, the link under it at the end
    expect(row).toHaveClass('flex-col', 'items-end', 'sm:flex-row', 'sm:items-center');
    expect(row).not.toHaveClass('border-b');
    expect(nav).toHaveClass('w-full', 'border-b');
    expect(nav).not.toHaveClass('flex-1');
    expect(nav).toHaveClass('sm:flex-1');
  });

  describe('edges (UI review 47.8): tabs snap to their start; the side with more tabs fades', () => {
    const sizes = { scrollWidth: 0, clientWidth: 0 };
    const keys = ['scrollWidth', 'clientWidth'] as const;
    const originals = keys.map((key) => [key, Object.getOwnPropertyDescriptor(HTMLElement.prototype, key)] as const);
    const setSizes = (scrollWidth: number, clientWidth: number) => {
      Object.assign(sizes, { scrollWidth, clientWidth });
      for (const key of keys) Object.defineProperty(HTMLElement.prototype, key, { configurable: true, get: () => sizes[key] });
    };
    afterEach(() => {
      for (const [key, descriptor] of originals) {
        if (descriptor) Object.defineProperty(HTMLElement.prototype, key, descriptor);
        else Reflect.deleteProperty(HTMLElement.prototype, key);
      }
    });

    it('the row snaps (the list items snap to their start) and carries the edge mask classes', () => {
      show();
      const nav = screen.getByRole('navigation', { name: 'Pages of this setup area' });
      expect(nav).toHaveClass('snap-x', 'snap-mandatory');
      expect(nav.className).toContain('mask-image');
    });

    it('a row that fits marks no side', () => {
      setSizes(300, 300);
      show();
      const nav = screen.getByRole('navigation', { name: 'Pages of this setup area' });
      expect(nav).not.toHaveAttribute('data-more-start');
      expect(nav).not.toHaveAttribute('data-more-end');
    });

    it('an overflowing row marks only the side that has more tabs, following the scroll', () => {
      setSizes(600, 300);
      show();
      const nav = screen.getByRole('navigation', { name: 'Pages of this setup area' });
      expect(nav).toHaveAttribute('data-more-end');
      expect(nav).not.toHaveAttribute('data-more-start');
      nav.scrollLeft = 300;
      fireEvent.scroll(nav);
      expect(nav).toHaveAttribute('data-more-start');
      expect(nav).not.toHaveAttribute('data-more-end');
      nav.scrollLeft = 150;
      fireEvent.scroll(nav);
      expect(nav).toHaveAttribute('data-more-start');
      expect(nav).toHaveAttribute('data-more-end');
    });
  });
});
