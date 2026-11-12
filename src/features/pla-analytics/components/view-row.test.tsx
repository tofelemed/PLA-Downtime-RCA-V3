import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { BREAKDOWN_MODES, INSPECTION_MODES, nextViewMode } from '../model/view-modes';
import { ViewRow } from './view-row';

const renderRow = (search: string) =>
  render(
    <MemoryRouter initialEntries={[`/pla-analytics/losses?${search}`]}>
      <ViewRow param="breakdown" options={BREAKDOWN_MODES} label="Loss breakdown views" />
    </MemoryRouter>,
  );

describe('ViewRow: a page\'s distinct questions as a row of views (owner D8)', () => {
  it('names every view, marks the current one, and keeps the scope in each link', () => {
    renderRow('units=u1&breakdown=repeat-causes');
    const nav = screen.getByRole('navigation', { name: 'Loss breakdown views' });
    expect(nav).toBeInTheDocument();
    expect(screen.getAllByRole('link').map((l) => l.textContent)).toEqual(['Loss tree', 'Top opportunities', 'Repeat causes', 'Loss events']);
    expect(screen.getByRole('link', { name: 'Repeat causes' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Loss events' })).toHaveAttribute('href', '/pla-analytics/losses?units=u1&breakdown=loss-events');
    expect(screen.getByRole('link', { name: 'Loss tree' })).toHaveAttribute('href', '/pla-analytics/losses?units=u1');
  });

  it('below 640 px the row is one line that scrolls sideways; from 640 px it wraps (UI review X2)', () => {
    renderRow('');
    const nav = screen.getByRole('navigation', { name: 'Loss breakdown views' });
    expect(nav).toHaveClass('flex-nowrap', 'overflow-x-auto', 'sm:flex-wrap');
    for (const link of screen.getAllByRole('link')) expect(link).toHaveClass('shrink-0', 'whitespace-nowrap');
  });

  it('scrolls sideways so the selected view is in view on a phone (batch B1 check: Loss events was off screen)', () => {
    const scrollTo = vi.fn();
    const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
    const saved = proto.scrollTo;
    proto.scrollTo = scrollTo;
    const left = vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) {
      return this.getAttribute('aria-current') === 'page' ? 400 : 0;
    });
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(90);
    const client = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(330);
    try {
      renderRow('breakdown=loss-events');
      expect(screen.getByRole('navigation', { name: 'Loss breakdown views' })).toHaveClass('relative');
      // 400 − (330 − 90) / 2
      expect(scrollTo).toHaveBeenCalledWith({ left: 280 });
    } finally {
      proto.scrollTo = saved;
      left.mockRestore();
      width.mockRestore();
      client.mockRestore();
    }
  });

  it('is a segmented control on a raised track, so it reads as a level below the tab row (UI review X15)', () => {
    renderRow('');
    const nav = screen.getByRole('navigation', { name: 'Loss breakdown views' });
    expect(nav).toHaveClass('bg-surface-raised');
    expect(nav).not.toHaveClass('bg-card');
    expect(screen.getByRole('link', { name: 'Loss tree' })).toHaveClass('bg-surface-selected');
  });

  it('the first view is current when the parameter is absent or unknown', () => {
    renderRow('breakdown=nonsense');
    expect(screen.getByRole('link', { name: 'Loss tree' })).toHaveAttribute('aria-current', 'page');
  });

  it('one view is no choice: no row (a declared plant\'s Trends, page 4 ruling 2)', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/pla-analytics/trends']}>
        <ViewRow param="series" options={BREAKDOWN_MODES.slice(0, 1)} label="Trends views" />
      </MemoryRouter>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('with reset, every link drops those parameters; without it the links keep them', () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/pla-analytics/reconciliation?units=u1&periods=draft']}>
        <ViewRow param="inspection" options={INSPECTION_MODES} label="Reconciliation & data quality views" reset={['periods']} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Reconciliation status' })).toHaveAttribute('href', '/pla-analytics/reconciliation?units=u1');
    expect(screen.getByRole('link', { name: 'Actuals quality coverage' })).toHaveAttribute('href', '/pla-analytics/reconciliation?units=u1&inspection=quality');
    unmount();
    renderRow('units=u1&periods=draft');
    expect(screen.getByRole('link', { name: 'Loss events' })).toHaveAttribute('href', '/pla-analytics/losses?units=u1&periods=draft&breakdown=loss-events');
  });

  it('the next view for the foot strip, none after the last', () => {
    expect(nextViewMode(BREAKDOWN_MODES, null)?.label).toBe('Top opportunities');
    expect(nextViewMode(BREAKDOWN_MODES, 'repeat-causes')?.label).toBe('Loss events');
    expect(nextViewMode(BREAKDOWN_MODES, 'loss-events')).toBeNull();
    expect(nextViewMode(BREAKDOWN_MODES.filter((m) => m.value !== 'opportunities'), 'tree')?.label).toBe('Repeat causes');
  });
});
