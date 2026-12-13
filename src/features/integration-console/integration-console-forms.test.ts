import { describe, expect, it } from 'vitest';
import { connectionPath, consolePath, rejectedMessagesPath } from './paths';

describe('connectivity paths', () => {
  it('links tabs and records', () => {
    expect(consolePath()).toBe('/connectivity');
    expect(consolePath('rejected')).toBe('/connectivity?tab=rejected');
    expect(rejectedMessagesPath('c1')).toBe('/connectivity?tab=rejected&connection=c1');
    expect(connectionPath('c1')).toBe('/connectivity/connections/c1');
  });
});
