import { describe, expect, it } from 'vitest';
import { historyReason, staleReasonText, staleSentence, withTriggerWords } from './stale-reason';

describe('the stale reason in words (UI review 10.3, X21)', () => {
  it('takes the trigger code from the server’s sentence and names it', () => {
    expect(staleReasonText('inputs changed after submission (loss_event_changed)')).toBe('loss event changed');
    expect(staleReasonText('inputs changed after submission (adjustment_approved)')).toBe('actuals adjustment approved');
  });

  it('names a bare code; an unknown code is humanized', () => {
    expect(staleReasonText('stop_incidents_changed')).toBe('stops changed');
    expect(staleReasonText('actuals_revised')).toBe('actuals revised');
    expect(staleReasonText('inputs changed after submission (meter_swap_recorded)')).toBe('meter swap recorded');
  });

  it('is null without a reason', () => {
    expect(staleReasonText(null)).toBeNull();
    expect(staleReasonText('')).toBeNull();
  });

  it('gives the history’s sentence once, without the code', () => {
    expect(staleSentence('inputs changed after submission (loss_event_changed)')).toBe('Inputs changed after submission (loss event changed)');
    expect(staleSentence(null)).toBe('Inputs changed after submission');
  });

  it('a history reason: the stale sentence in words, other reasons as written, "—" without one', () => {
    expect(historyReason('stale', 'inputs changed after submission (loss_event_changed)')).toBe('Inputs changed after submission (loss event changed)');
    expect(historyReason('revise', 'inputs changed after submission (adjustment_approved)')).toBe('Inputs changed after submission (actuals adjustment approved)');
    expect(historyReason('reject', 'the 12 t share needs the OT confirmation')).toBe('the 12 t share needs the OT confirmation');
    expect(historyReason('approve', null)).toBe('—');
  });
});

describe('withTriggerWords', () => {
  it('puts the trailing trigger code in words and leaves other text alone', () => {
    expect(withTriggerWords('Revision 2 · inputs changed after submission (loss_event_changed)')).toBe('Revision 2 · inputs changed after submission (loss event changed)');
    expect(withTriggerWords('Unaccounted above tolerance (4 t)')).toBe('Unaccounted above tolerance (4 t)');
  });
});
