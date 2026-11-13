import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ChoiceField, TextField } from './form-controls';

/** One control height on every workspace form (design system §7: buttons and inputs 40 px; page 19 close). */
describe('RCA form controls', () => {
  it('a text field and a choice field are 40 px controls (h-10), as the kit forms', () => {
    render(
      <>
        <TextField id="t" label="Title" value="" onChange={() => undefined} />
        <ChoiceField id="c" label="Kind" value="" options={[{ value: 'a', label: 'A' }]} onChange={() => undefined} />
      </>,
    );
    expect(screen.getByLabelText('Title')).toHaveClass('h-10');
    expect(screen.getByLabelText('Kind')).toHaveClass('h-10');
  });
});
