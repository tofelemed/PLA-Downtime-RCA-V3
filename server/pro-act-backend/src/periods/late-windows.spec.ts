import { Logger } from '@nestjs/common';
import { SourceAuthorityPolicy } from '../domain/actuals/period/period-actuals.types';
import { SOURCE_AUTHORITY_DEFAULT } from './policy-bodies';
import { LATE_DATA_WINDOW_DEFAULT_DAYS, lateWindowsOf } from './late-windows';

const authority = (
  change: Partial<SourceAuthorityPolicy> = {},
): SourceAuthorityPolicy => ({ ...SOURCE_AUTHORITY_DEFAULT, ...change });

describe('late data windows per unit (5.13b, I12)', () => {
  it('lateWindowsOf takes the output, product-null version per unit, else 45 (T13b.2)', () => {
    expect(
      lateWindowsOf(new Map([['ext1', authority({ lateDataWindowDays: 7 })]]), [
        'ext1',
        'bag1',
      ]),
    ).toEqual(
      new Map([
        ['ext1', 7],
        ['bag1', 45],
      ]),
    );
  });

  it('a version restricted to one product does not set the unit window', () => {
    const windows = lateWindowsOf(
      new Map([
        ['ext1', authority({ lateDataWindowDays: 7, productId: 'p-1' })],
      ]),
      ['ext1'],
    );
    expect(windows.get('ext1')).toBe(LATE_DATA_WINDOW_DEFAULT_DAYS);
  });

  it('a unit without a version gets the default with one debug line, never a throw (T13b.1)', () => {
    const debug = jest
      .spyOn(Logger.prototype, 'debug')
      .mockImplementation(() => undefined);
    expect(lateWindowsOf(new Map(), ['bag1', 'ext1']).get('bag1')).toBe(45);
    expect(debug).toHaveBeenCalledTimes(1);
    debug.mockRestore();
  });
});
