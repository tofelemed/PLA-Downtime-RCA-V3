import { aliasMapOf, applyAlias, CODE_FIELDS } from './alias-map';

/** One alias table per connection (06 §4.2): the plant's code for a code the gateway sends. */
describe('alias map', () => {
  it('matches aliases ignoring case and passes other codes through', () => {
    const map = aliasMapOf([
      { field: 'unit', sourceCode: 'EXT1', targetCode: 'Extruder1' },
    ]);
    expect([
      applyAlias(map, 'unit', 'ext1'),
      applyAlias(map, 'unit', 'POLY1'),
      applyAlias(map, 'reason', 'EXT1'),
    ]).toEqual(['Extruder1', 'POLY1', 'EXT1']);
  });

  it('keeps one target per field and source code (the first wins)', () => {
    const map = aliasMapOf([
      { field: 'reason', sourceCode: 'VIB', targetCode: 'MECH-VIBRATION' },
      { field: 'reason', sourceCode: 'vib', targetCode: 'SPEED-LOSS' },
      { field: 'equipment', sourceCode: 'VIB', targetCode: 'EXT1-GP' },
    ]);
    expect(applyAlias(map, 'reason', 'Vib')).toBe('MECH-VIBRATION');
    expect(applyAlias(map, 'equipment', 'vib')).toBe('EXT1-GP');
  });

  it('an empty map changes nothing', () => {
    expect(applyAlias(aliasMapOf([]), 'shift', 'Day')).toBe('Day');
  });

  it('names the five code fields of the contract', () => {
    expect(CODE_FIELDS).toEqual([
      'unit',
      'equipment',
      'reason',
      'shift',
      'product',
    ]);
  });
});
