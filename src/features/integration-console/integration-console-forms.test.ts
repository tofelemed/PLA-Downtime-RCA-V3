import { describe, expect, it } from 'vitest';
import { connectionPath, consolePath } from './paths';

describe('connectivity paths', () => {
  it('links tabs and records', () => {
    expect(consolePath()).toBe('/connectivity');
    expect(consolePath('quarantine')).toBe('/connectivity?tab=quarantine');
    expect(connectionPath('c1', 'jobs')).toBe('/connectivity/connections/c1?tab=jobs');
  });
});
