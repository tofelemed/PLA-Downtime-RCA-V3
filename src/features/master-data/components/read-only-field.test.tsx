import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReadOnlyField } from './read-only-field';

/** Pages 43–63 C-2: a read-only field with no stored value reads "Not set" (an absence word, never a bare dash). */
describe('ReadOnlyField', () => {
  it.each([[''], [null], [undefined]])('an empty value (%s) reads "Not set", muted', (value) => {
    render(<ReadOnlyField label="Location" value={value} />);
    const field = screen.getByRole('group', { name: 'Location' });
    expect(field).toHaveTextContent('Not set');
    expect(field).not.toHaveTextContent('—');
    expect(screen.getByText('Not set')).toHaveClass('text-muted-foreground');
  });

  it('a stored value reads as text, not muted', () => {
    render(<ReadOnlyField label="Code" value="EXT1-Main" />);
    expect(screen.getByText('EXT1-Main')).not.toHaveClass('text-muted-foreground');
  });
});
