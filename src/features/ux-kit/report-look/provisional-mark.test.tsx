import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProvisionalMark } from './provisional-mark';
import { ReportLookContext } from './index';

/** Owner rule: a status badge carries tone, glyph and word; "Provisional" is a pending state (warning, skill §4). */
describe('ProvisionalMark', () => {
  it('is a warning badge with its glyph and the word', () => {
    render(
      <ReportLookContext.Provider value={{ provisional: true, ownEmpty: false }}>
        <ProvisionalMark when />
      </ReportLookContext.Provider>,
    );
    const mark = screen.getByTestId('provisional-mark');
    expect(mark).toHaveTextContent('Provisional');
    expect(mark).toHaveAttribute('data-tone', 'warning');
    expect(mark.querySelector('svg')).not.toBeNull();
  });

  it('shows nothing with approved figures only', () => {
    render(
      <ReportLookContext.Provider value={{ provisional: false, ownEmpty: false }}>
        <ProvisionalMark when />
      </ReportLookContext.Provider>,
    );
    expect(screen.queryByTestId('provisional-mark')).toBeNull();
  });
});
