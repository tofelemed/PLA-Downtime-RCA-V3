import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { FORM_SELECT_CLASS, FormPart } from './form-part';

describe('FormPart (a titled part of a form, page 11 ruling 6)', () => {
  it('is a group named by its title, with the fields in two aligned columns', () => {
    render(
      <FormPart title="Correction" testId="part">
        <input aria-label="First" />
        <input aria-label="Second" />
      </FormPart>,
    );
    const group = screen.getByRole('group', { name: 'Correction' });
    expect(group).toHaveAttribute('data-testid', 'part');
    const grid = within(group).getByLabelText('First').parentElement as HTMLElement;
    expect(grid).toHaveClass('grid', 'gap-3', 'sm:grid-cols-2');
    expect(grid).toContainElement(within(group).getByLabelText('Second'));
    expect(group).not.toHaveAttribute('aria-describedby');
  });

  it('describes the group with its hint', () => {
    render(
      <FormPart title="Measurement window (optional)" hint="Within 29 Oct 00:00 – 30 Oct 00:00">
        <input aria-label="From" />
      </FormPart>,
    );
    const group = screen.getByRole('group', { name: 'Measurement window (optional)' });
    expect(group).toHaveAccessibleDescription('Within 29 Oct 00:00 – 30 Oct 00:00');
  });

  it('parts after the first are separated by a rule', () => {
    render(
      <div>
        <FormPart title="One">x</FormPart>
        <FormPart title="Two">y</FormPart>
      </div>,
    );
    for (const name of ['One', 'Two']) expect(screen.getByRole('group', { name })).toHaveClass('border-t', 'first:border-t-0');
  });

  it('opt-in untitled: a lone field already named by its label keeps the rule but no group title (page 35, 35.3)', () => {
    render(
      <div>
        <FormPart title="One">x</FormPart>
        <FormPart testId="reason">
          <label htmlFor="r">Change reason</label>
          <input id="r" />
        </FormPart>
      </div>,
    );
    const part = screen.getByTestId('reason');
    expect(part.tagName).toBe('DIV');
    expect(part).toHaveClass('border-t', 'pt-4', 'first:border-t-0');
    expect(part.querySelector('legend')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Change reason' })).toBeNull();
    expect(screen.getAllByText('Change reason')).toHaveLength(1);
    expect(screen.getByLabelText('Change reason').parentElement).toHaveClass('grid', 'gap-3', 'sm:grid-cols-2');
  });

  it('gives a form select the 32 px height of the inputs beside it, 40 px below 768 px (P01 D3)', () => {
    expect(FORM_SELECT_CLASS.split(' ')).toEqual(expect.arrayContaining(['h-8', 'max-md:h-10', 'w-full', 'rounded-md', 'border-input']));
  });
});
