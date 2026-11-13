import { describe, expect, it } from 'vitest';
import { blankFiguresText, isBlankFigure } from './restatement-rows';

const NONE = { old: null, new: null, delta: null };

describe('restatement rows without a figure', () => {
  it('a figure is blank only when neither revision nor the change has a value', () => {
    expect(isBlankFigure(NONE)).toBe(true);
    expect(isBlankFigure({ old: null, new: '5', delta: null })).toBe(false);
    expect(isBlankFigure({ old: '0', new: '0', delta: '0' })).toBe(false);
  });

  it('names the blank figures once, in lower case, in table order', () => {
    const text = blankFiguresText([
      { uom: 't', figures: { target: { old: '1', new: '1', delta: '0' }, gross: NONE } },
      { uom: 't', figures: { good: NONE, reject: NONE } },
      { uom: 'kg', figures: { gross: NONE } },
    ]);
    expect(text).toBe('No figure in either revision: gross production, good production, rejected.');
  });

  it('says nothing when every figure has a value', () => {
    expect(blankFiguresText([{ uom: 't', figures: { target: { old: '1', new: '2', delta: '1' } } }])).toBeNull();
    expect(blankFiguresText([])).toBeNull();
  });
});
