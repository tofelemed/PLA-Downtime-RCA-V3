import { rejectedFields } from '../../../test/support/dto-validation';
import { DeclaredFiguresDto } from './declared-figures.dto';

describe('DeclaredFiguresDto (5.4, P05)', () => {
  it('declared figures without uom are refused naming the field', async () => {
    expect(
      await rejectedFields(DeclaredFiguresDto, {
        planned: 336,
        actual: 321.4,
        shortfall: 14.6,
      }),
    ).toEqual(['uom']);
  });

  it('a uom longer than the 50-character unit column is refused', async () => {
    expect(
      await rejectedFields(DeclaredFiguresDto, {
        shortfall: 14.6,
        uom: 'x'.repeat(51),
      }),
    ).toEqual(['uom']);
  });

  it('M7: a whitespace-only uom is refused (it would read as missing)', async () => {
    expect(
      await rejectedFields(DeclaredFiguresDto, { shortfall: 14.6, uom: '  ' }),
    ).toEqual(['uom']);
  });

  it('accepts figures with a uom', async () => {
    expect(
      await rejectedFields(DeclaredFiguresDto, { shortfall: 14.6, uom: 't' }),
    ).toEqual([]);
  });
});
