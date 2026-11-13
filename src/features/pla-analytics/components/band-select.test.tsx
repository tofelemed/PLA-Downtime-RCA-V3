import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BandSelect } from './band-select';

const LABELS: Readonly<Record<string, string>> = { plan: 'Plan ledger', capacity: 'Capacity ledger' };

describe('band select (owner D8; page 10 ruling 5)', () => {
  it('without reasons every option is enabled and reads its label', () => {
    const onChange = vi.fn();
    render(<BandSelect id="ledger" label="Ledger" value="plan" options={['plan', 'capacity']} labelOf={(v) => LABELS[v]} onChange={onChange} />);
    const select = screen.getByRole('combobox', { name: 'Ledger' });
    expect([...select.querySelectorAll('option')].map((o) => [o.textContent, o.disabled])).toEqual([['Plan ledger', false], ['Capacity ledger', false]]);
    fireEvent.change(select, { target: { value: 'capacity' } });
    expect(onChange).toHaveBeenCalledWith('capacity');
  });

  it('an option with a reason is disabled and says why after a dash', () => {
    render(<BandSelect id="ledger" label="Ledger" value="plan" options={['plan', 'capacity']} labelOf={(v) => LABELS[v]} reasonOf={(v) => (v === 'capacity' ? 'not computed (declared basis)' : null)} onChange={() => undefined} />);
    const option = screen.getByRole('option', { name: 'Capacity ledger — not computed (declared basis)' }) as HTMLOptionElement;
    expect(option.disabled).toBe(true);
    expect((screen.getByRole('option', { name: 'Plan ledger' }) as HTMLOptionElement).disabled).toBe(false);
  });

  it('widthClass sets the width of the closed field; without it the select keeps its own width (page 10 check)', () => {
    const { unmount } = render(<BandSelect id="ledger" label="Ledger" value="plan" options={['plan', 'capacity']} labelOf={(v) => LABELS[v]} widthClass="sm:w-44" onChange={() => undefined} />);
    expect(screen.getByRole('combobox', { name: 'Ledger' })).toHaveClass('sm:w-44');
    unmount();
    render(<BandSelect id="ledger" label="Ledger" value="plan" options={['plan', 'capacity']} labelOf={(v) => LABELS[v]} onChange={() => undefined} />);
    expect(screen.getByRole('combobox', { name: 'Ledger' }).className).not.toMatch(/w-44/);
  });
});
