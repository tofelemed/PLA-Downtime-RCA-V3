import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ObjectSearchSelect } from './object-search-select';

const OPTIONS = [
  { value: 'u1', label: 'HDPE Extruder 1' },
  { value: 'u2', label: 'EXT-Line2' },
];

function renderSelect(selected: string[] = [], onChange = vi.fn()) {
  render(
    <div>
      <ObjectSearchSelect label="Units" allLabel="All units" manyLabel={(n) => `${n} units`} options={OPTIONS} selected={selected} onChange={onChange} />
      <button type="button">elsewhere</button>
    </div>,
  );
  return onChange;
}

/** Owner band rule (11 Nov 2026): the object selector is a search field with a dropdown — typing filters, the arrow lists everything. */
describe('ObjectSearchSelect', () => {
  it('is a search field named by its purpose that shows the selection, with no list until asked', () => {
    renderSelect();
    const field = screen.getByRole('combobox', { name: 'Units' });
    expect(field).toHaveAttribute('placeholder', 'All units');
    expect(field).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('typing filters the list', async () => {
    renderSelect();
    await userEvent.type(screen.getByRole('combobox', { name: 'Units' }), 'ext-');
    const options = screen.getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['EXT-Line2']);
  });

  it('the arrow lists every unit', async () => {
    renderSelect();
    await userEvent.click(screen.getByRole('button', { name: 'Show all units' }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['HDPE Extruder 1', 'EXT-Line2']);
    expect(screen.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true');
  });

  it('applies the choice when the list closes, not on every tick', async () => {
    const onChange = renderSelect();
    await userEvent.click(screen.getByRole('button', { name: 'Show all units' }));
    await userEvent.click(screen.getByRole('option', { name: 'EXT-Line2' }));
    expect(screen.getByRole('option', { name: 'EXT-Line2' })).toHaveAttribute('aria-selected', 'true');
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(onChange).toHaveBeenCalledWith(['u2']);
    expect(screen.getByRole('combobox', { name: 'Units' })).toHaveAttribute('placeholder', 'EXT-Line2');
  });

  it('keyboard: arrow down opens, Enter ticks the active unit, clicking elsewhere closes and applies', async () => {
    const onChange = renderSelect(['u1']);
    const field = screen.getByRole('combobox', { name: 'Units' });
    await userEvent.click(field);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(screen.getByRole('option', { name: 'EXT-Line2' })).toHaveAttribute('aria-selected', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'elsewhere' }));
    expect(onChange).toHaveBeenCalledWith(['u1', 'u2']);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('says when nothing matches and leaves the selection unchanged on close', async () => {
    const onChange = renderSelect();
    await userEvent.type(screen.getByRole('combobox', { name: 'Units' }), 'zzz');
    expect(screen.getByText('No match')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(onChange).not.toHaveBeenCalled();
  });
});

const PLANS = [
  { value: 'plan1', label: 'Extruder1 HD5502 — 17 Oct 2026' },
  { value: 'plan2', label: 'Extruder1 HD5502 — 18 Oct 2026' },
];

function renderSingle(selected: string[] = ['plan1'], onChange = vi.fn()) {
  render(
    <div>
      <ObjectSearchSelect mode="single" label="Plan" options={PLANS} selected={selected} onChange={onChange} />
      <button type="button">elsewhere</button>
    </div>,
  );
  return onChange;
}

/** Page 9 ruling 3: the object page's selector picks one object, applied at once (opt-in; the Units field stays multi-choice). */
describe('ObjectSearchSelect, single choice', () => {
  it('shows the chosen object as the placeholder', () => {
    renderSingle();
    expect(screen.getByRole('combobox', { name: 'Plan' })).toHaveAttribute('placeholder', 'Extruder1 HD5502 — 17 Oct 2026');
  });

  it('lists the objects without tick boxes, the chosen one selected, one choice only', async () => {
    renderSingle();
    await userEvent.click(screen.getByRole('button', { name: 'Open the plan list' }));
    const list = screen.getByRole('listbox', { name: 'Plan' });
    expect(list).toHaveAttribute('aria-multiselectable', 'false');
    expect(list.querySelectorAll('[role="option"] [aria-hidden]')).toHaveLength(0);
    expect(screen.getByRole('option', { name: 'Extruder1 HD5502 — 17 Oct 2026' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('option', { name: 'Extruder1 HD5502 — 18 Oct 2026' })).toHaveAttribute('aria-selected', 'false');
  });

  it('a click applies the choice at once and closes the list', async () => {
    const onChange = renderSingle();
    await userEvent.click(screen.getByRole('button', { name: 'Open the plan list' }));
    await userEvent.click(screen.getByRole('option', { name: 'Extruder1 HD5502 — 18 Oct 2026' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(['plan2']);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('Enter applies the active option and closes the list', async () => {
    const onChange = renderSingle();
    await userEvent.click(screen.getByRole('combobox', { name: 'Plan' }));
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith(['plan2']);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('choosing the object already open changes nothing', async () => {
    const onChange = renderSingle();
    await userEvent.click(screen.getByRole('button', { name: 'Open the plan list' }));
    await userEvent.click(screen.getByRole('option', { name: 'Extruder1 HD5502 — 17 Oct 2026' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});
