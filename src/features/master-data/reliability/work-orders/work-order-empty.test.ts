import { describe, expect, it } from 'vitest';
import { emptyOf } from './work-order-empty';

describe('emptyOf (page 26 ruling 14)', () => {
  it('names the stop first, then the asset, then tells writers to import and readers that nothing is imported', () => {
    expect(emptyOf({ writer: true, assetId: 'a1', eventId: 'e1' })).toEqual({ title: 'No operations', text: 'No operations linked to this stop.' });
    expect(emptyOf({ writer: true, assetId: 'a1' })).toEqual({ title: 'No operations', text: 'No operations on this asset.' });
    expect(emptyOf({ writer: true })).toEqual({ title: 'No operations', text: 'Import the CMMS export to record active repair time.' });
    expect(emptyOf({ writer: false })).toEqual({ title: 'No operations', text: 'No operations imported yet.' });
    expect(emptyOf({})).toEqual({ title: 'No operations', text: 'No operations imported yet.' });
  });
});
