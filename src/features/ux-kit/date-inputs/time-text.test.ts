import { describe, expect, it } from 'vitest';
import { INVALID_TIME_MESSAGE, isCompleteTimeText, parseTimeText, timeToText } from './time-text';

describe('time-text (X23: the 24-hour time typed as HH:MM)', () => {
  it('reads HH:MM and the short forms, normalised to HH:MM', () => {
    expect(parseTimeText('08:30')).toEqual({ value: '08:30', error: null });
    expect(parseTimeText('0830')).toEqual({ value: '08:30', error: null });
    expect(parseTimeText('8:30')).toEqual({ value: '08:30', error: null });
    expect(parseTimeText('830')).toEqual({ value: '08:30', error: null });
    expect(parseTimeText(' 23:59 ')).toEqual({ value: '23:59', error: null });
    expect(parseTimeText('00:00')).toEqual({ value: '00:00', error: null });
  });

  it('reads Persian digits', () => {
    expect(parseTimeText('۰۸:۳۰')).toEqual({ value: '08:30', error: null });
    expect(parseTimeText('۲۳۵۹')).toEqual({ value: '23:59', error: null });
  });

  it('blank is no time, not an error', () => {
    expect(parseTimeText('')).toEqual({ value: '', error: null });
    expect(parseTimeText('   ')).toEqual({ value: '', error: null });
  });

  it('rejects anything that is not a 24-hour time', () => {
    for (const text of ['24:00', '12:60', '8', '08:3', 'ab:cd', '8:30 PM', '12:00 AM', '-1:00', '08.30']) {
      expect(parseTimeText(text)).toEqual({ value: '', error: INVALID_TIME_MESSAGE });
    }
    expect(INVALID_TIME_MESSAGE).toBe('Enter the time as HH:MM (24-hour).');
  });

  it('a whole entry is HH:MM or HHMM (ruling A); shorter text is not', () => {
    for (const text of ['08:30', '0830', '۰۸:۳۰', '25:00']) expect(isCompleteTimeText(text)).toBe(true);
    for (const text of ['8:30', '830', '08:3', '083', '', '08:30:00']) expect(isCompleteTimeText(text)).toBe(false);
  });

  it('shows the time in the plant digits', () => {
    expect(timeToText('08:30', 'latin')).toBe('08:30');
    expect(timeToText('08:30', 'persian')).toBe('۰۸:۳۰');
    expect(timeToText('', 'persian')).toBe('');
  });
});
