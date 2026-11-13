import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useScrollToTop } from '../hooks/use-scroll-to-top';
import { eventPageTitle } from './event-trail';

describe('event page title (QA audit L16; the breadcrumb trail left with page 30)', () => {
  it('names the event the same way on its page and in the edit page breadcrumb', () => {
    const event = { unitId: 'u1', classification: { physicalType: 'downtime' } } as Parameters<typeof eventPageTitle>[0];
    expect(eventPageTitle(event, () => 'HDPE Extruder 1')).toBe('Downtime · HDPE Extruder 1');
  });

  it('opens a page at its top', () => {
    const page = document.scrollingElement ?? document.documentElement;
    page.scrollTop = 412;
    const { rerender } = renderHook(({ id }) => useScrollToTop(id), { initialProps: { id: 'e1' } });
    expect(page.scrollTop).toBe(0);
    page.scrollTop = 300;
    rerender({ id: 'e1' });
    expect(page.scrollTop).toBe(300);
    rerender({ id: 'e2' });
    expect(page.scrollTop).toBe(0);
  });
});
