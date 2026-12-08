import { slicesConflict } from './plan-overlap';

const slice = (
  productId: string,
  stream: 'sequential' | 'independent' | 'shared',
  from: string,
  to: string,
) => ({
  productId,
  stream,
  activeFrom: new Date(from),
  activeTo: new Date(to),
});

describe('slicesConflict (P02: single-stream plans overlap per unit)', () => {
  it('two sequential plans of different products on one unit in overlapping weeks conflict', () => {
    expect(
      slicesConflict(
        slice('HD5502', 'sequential', '2026-11-05', '2026-11-12'),
        slice('TRAIN-B', 'sequential', '2026-11-02', '2026-11-09'),
      ),
    ).toBe(true);
  });

  it('a sequential slice conflicts with an overlapping independent slice of another product', () => {
    expect(
      slicesConflict(
        slice('HD5502', 'independent', '2026-11-05', '2026-11-12'),
        slice('TRAIN-B', 'sequential', '2026-11-02', '2026-11-09'),
      ),
    ).toBe(true);
  });

  it('independent-stream slices of two products on one unit do not conflict (per-product rule kept)', () => {
    expect(
      slicesConflict(
        slice('HD5502', 'independent', '2026-11-05', '2026-11-12'),
        slice('TRAIN-B', 'independent', '2026-11-02', '2026-11-09'),
      ),
    ).toBe(false);
  });

  it('the same product conflicts whatever the stream', () => {
    expect(
      slicesConflict(
        slice('HD5502', 'shared', '2026-11-05', '2026-11-12'),
        slice('HD5502', 'shared', '2026-11-02', '2026-11-09'),
      ),
    ).toBe(true);
  });

  it('touching half-open windows never conflict', () => {
    expect(
      slicesConflict(
        slice('HD5502', 'sequential', '2026-11-09', '2026-11-12'),
        slice('TRAIN-B', 'sequential', '2026-11-02', '2026-11-09'),
      ),
    ).toBe(false);
  });
});
