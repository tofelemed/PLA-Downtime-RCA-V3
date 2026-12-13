import { describe, expect, it } from 'vitest';
import { BAD_ACTORS_HELP } from './bad-actors-help';

const textOf = () => BAD_ACTORS_HELP.sections.flatMap((section) => [section.text, ...(section.lines ?? [])]).filter(Boolean).join('\n');

describe('Downtime by asset "?" (owner 13 Dec 2026: the formula only, trimmed)', () => {
  it('the share formula and the allocation rule only', () => {
    expect(BAD_ACTORS_HELP.sections.map((section) => section.heading)).toEqual(['Formula', 'Rule']);
    expect(textOf()).toContain('Share = the asset’s allocated stop time ÷ all asset rows');
    expect(textOf()).toContain('the asset rows add up to the unit downtime');
  });
});
