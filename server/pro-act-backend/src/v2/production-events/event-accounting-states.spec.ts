import { EntityManager } from 'typeorm';
import {
  eventAccountingStateOf,
  withAccountingStates,
} from './event-accounting-states';

describe('event accounting state (owner finding 2)', () => {
  it('shows open work first, approved only when every calculated period is approved', () => {
    expect(eventAccountingStateOf([])).toBe('none');
    expect(eventAccountingStateOf(['approved'])).toBe('approved');
    expect(eventAccountingStateOf(['approved', 'in_review'])).toBe('in_review');
    expect(eventAccountingStateOf(['draft', 'stale'])).toBe('stale');
    expect(eventAccountingStateOf(['approved', 'draft'])).toBe('draft');
  });

  it('decorates a page with one state query, one period query and one declared query; events without periods get "none" and null', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([
        { event_id: 'e1', state: 'approved' },
        { event_id: 'e1', state: 'in_review' },
      ])
      .mockResolvedValueOnce([
        {
          eventId: 'e1',
          periodId: 'p1',
          utcStart: new Date('2026-10-29T02:30:00Z'),
          utcEnd: new Date('2026-10-30T02:30:00Z'),
          localDate: '2026-10-29',
          shiftName: null,
        },
      ])
      .mockResolvedValueOnce([]);
    const manager = { query } as unknown as EntityManager;
    const views = await withAccountingStates(manager, 't1', [
      { id: 'e1' },
      { id: 'e2' },
    ]);
    expect(views).toEqual([
      {
        id: 'e1',
        accountingState: 'in_review',
        accountingPeriod: {
          periodId: 'p1',
          utcStart: '2026-10-29T02:30:00.000Z',
          utcEnd: '2026-10-30T02:30:00.000Z',
          localDate: '2026-10-29',
          shiftName: null,
        },
      },
      { id: 'e2', accountingState: 'none', accountingPeriod: null },
    ]);
    expect(query).toHaveBeenCalledTimes(3);
    for (const call of [1, 2, 3]) {
      expect(query).toHaveBeenNthCalledWith(call, expect.any(String), [
        't1',
        ['e1', 'e2'],
      ]);
    }
  });

  it('links a declared production loss to its matched period of the production date (I10), not the overlapped one', async () => {
    const dayPeriod = {
      eventId: 'e1',
      productionDate: '2026-10-29',
      eventShift: null,
      eventStart: new Date('2026-10-30T01:00:00Z'),
      eventEnd: new Date('2026-10-30T03:00:00Z'),
      periodId: 'p-day',
      utcStart: new Date('2026-10-29T02:30:00Z'),
      utcEnd: new Date('2026-10-30T02:30:00Z'),
      localDate: '2026-10-29',
      shiftName: null,
      grain: 'day',
      isExcluded: false,
    };
    const query = jest
      .fn()
      .mockResolvedValueOnce([{ event_id: 'e1', state: 'draft' }])
      .mockResolvedValueOnce([
        {
          eventId: 'e1',
          periodId: 'p-next',
          utcStart: new Date('2026-10-30T02:30:00Z'),
          utcEnd: new Date('2026-10-31T02:30:00Z'),
          localDate: '2026-10-30',
          shiftName: null,
        },
      ])
      .mockResolvedValueOnce([dayPeriod]);
    const [view] = await withAccountingStates(
      { query } as unknown as EntityManager,
      't1',
      [{ id: 'e1' }],
    );
    expect(view.accountingPeriod).toEqual({
      periodId: 'p-day',
      utcStart: '2026-10-29T02:30:00.000Z',
      utcEnd: '2026-10-30T02:30:00.000Z',
      localDate: '2026-10-29',
      shiftName: null,
    });
  });

  it('runs no query for an empty page', async () => {
    const query = jest.fn();
    await withAccountingStates({ query } as unknown as EntityManager, 't1', []);
    expect(query).not.toHaveBeenCalled();
  });
});
