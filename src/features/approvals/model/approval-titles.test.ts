import { describe, expect, it } from 'vitest';
import { withYearOutside } from '@/features/event-hub/model/list-date';
import { approvalRecordLine, approvalTitleText, type TitleDates } from './approval-titles';

const opts = { timeZone: 'Asia/Tehran' };
const dates: TitleDates = { withYear: withYearOutside(opts, '2026-11-13T07:12:00Z') };

describe('approvalTitleText (page 41 ruling 9)', () => {
  it('starts with a capital', () => {
    expect(approvalTitleText('alternate route', dates)).toBe('Alternate route');
  });

  it('shows a leading production day in the short plant form', () => {
    expect(approvalTitleText('2026-10-17 · restatement 2', dates)).toBe('17 Oct · restatement 2');
  });

  it('drops a trailing separator', () => {
    expect(approvalTitleText('2026-10-29 · ', dates)).toBe('29 Oct');
  });

  it('carries the year outside the current plant year', () => {
    expect(approvalTitleText('2025-12-30 · Morning', dates)).toBe('30 Dec 2025 · Morning');
  });

  it('owner P02 D14: a period record reads by the shared period name; a whole day by its date', () => {
    expect(approvalTitleText('2026-11-08 · Shift Night', dates, 'period-review')).toBe('8 Nov · Night shift');
    expect(approvalTitleText('2026-11-08 · Day', dates, 'period-review')).toBe('8 Nov · Day shift');
    expect(approvalTitleText('2026-10-17 · Shift A', dates, 'change-proposal')).toBe('17 Oct · Shift A');
    expect(approvalTitleText('2026-10-28', dates, 'period-review')).toBe('28 Oct');
    expect(approvalTitleText('2025-12-30 · Shift Morning', dates, 'period-review')).toBe('30 Dec 2025 · Morning shift');
    // other kinds keep the server's words
    expect(approvalTitleText('2026-10-17 · restatement 2', dates, 'finance-posting')).toBe('17 Oct · restatement 2');
  });

  it('leaves a title without a date as it is, apart from the capital', () => {
    expect(approvalTitleText('USD → IRR', dates)).toBe('USD → IRR');
    expect(approvalTitleText('sustained rate', dates)).toBe('Sustained rate');
  });
});

describe('approvalRecordLine', () => {
  it('reads a version, a period revision, or nothing', () => {
    expect(approvalRecordLine({ kind: 'profile', version: 1 })).toBe('Version 1');
    expect(approvalRecordLine({ kind: 'period-review', version: 2 })).toBe('Revision 2');
    expect(approvalRecordLine({ kind: 'finance-posting', version: 3 })).toBe('Revision 3');
    expect(approvalRecordLine({ kind: 'adjustment', version: null })).toBeNull();
  });
});
