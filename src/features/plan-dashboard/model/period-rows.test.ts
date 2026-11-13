import { describe, expect, it } from 'vitest';
import { productColumnOf, producedText } from './period-rows';

const name = (id: string | null) => ({ p1: 'HDPE 5502', p2: 'HDPE 7000' })[id ?? ''] ?? 'Unknown';

describe('Actuals & quality tables (page 10 rulings 20, 24; X6)', () => {
  it('shows the Product column only when the rows name more than one product', () => {
    expect(productColumnOf(['p1', 'p1'], ['p1'], name)).toEqual({ column: false, title: null });
    expect(productColumnOf(['p1', 'p2'], ['p1', 'p2'], name)).toEqual({ column: true, title: null });
    expect(productColumnOf([], ['p1', 'p2'], name)).toEqual({ column: false, title: null });
  });

  it('names a shared product once in the title when the period has more than one', () => {
    expect(productColumnOf(['p2', 'p2'], ['p1', 'p2'], name)).toEqual({ column: false, title: 'HDPE 7000' });
  });

  it('Produced: the start in the short form, the end as a time on the same plant day', () => {
    const opts = { timeZone: 'Asia/Tehran' };
    expect(producedText('2026-10-29T04:30:00.000Z', '2026-10-29T08:30:00.000Z', opts)).toBe('29 Oct 08:00 → 12:00');
    expect(producedText('2026-10-29T16:30:00.000Z', '2026-10-29T22:30:00.000Z', opts)).toBe('29 Oct 20:00 → 30 Oct 02:00');
  });
});
