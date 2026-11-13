import { describe, expect, it } from 'vitest';
import { noPeriodText } from './empty-text';

const response = (ratio: number) => ({ coverage: { ratio } });

/** Page 15 ruling 18: with nothing calculated an empty card says so, not that the scope is healthy. */
describe('noPeriodText', () => {
  it('says no period is calculated when the coverage is 0', () => {
    expect(noPeriodText(response(0), 'No asset downtime in this window.')).toBe('No calculated period in this window.');
  });

  it("keeps the card's own text when some or every period is calculated, or before the response", () => {
    expect(noPeriodText(response(0.98), 'No asset downtime in this window.')).toBe('No asset downtime in this window.');
    expect(noPeriodText(response(1), 'No availability losses in this scope.')).toBe('No availability losses in this scope.');
    expect(noPeriodText(undefined, 'Own text.')).toBe('Own text.');
  });

  it('a card without its own text keeps the shared empty state (page 17 ruling 15)', () => {
    expect(noPeriodText(response(0), undefined)).toBe('No calculated period in this window.');
    expect(noPeriodText(response(0.5), undefined)).toBeUndefined();
    expect(noPeriodText(undefined, undefined)).toBeUndefined();
  });
});
