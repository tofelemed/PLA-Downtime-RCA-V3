import { describe, expect, it } from 'vitest';
import type { EventRevisionView } from '@/api/v2/types/events';
import { revisionText } from './event-header';
import { latestRevisionNumber } from './source-facts';

const revision = (number: number) => ({ revision: number }) as EventRevisionView;

describe('event revision number (owner finding: header "revision 7", History 1–6; page 30 ruling 7)', () => {
  it('shows the newest revision of the history, not the record version counter', () => {
    const revisions = [revision(1), revision(6), revision(3)];
    expect(revisionText(latestRevisionNumber(revisions))).toBe('Revision 6');
  });

  it('shows nothing while the history is not loaded', () => {
    expect(latestRevisionNumber([])).toBeNull();
    expect(revisionText(null)).toBeNull();
  });
});
