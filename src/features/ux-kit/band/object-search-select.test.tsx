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

  it('is a 36 px band field by default; the opt-in form size is 40 px, level with the form controls beside it (page 35, 35.1)', () => {
    const { unmount } = render(<ObjectSearchSelect label="Units" allLabel="All units" options={OPTIONS} selected={[]} onChange={vi.fn()} />);
    expect(screen.getByRole('combobox', { name: 'Units' }).parentElement).toHaveClass('h-9');
    unmount();
    render(<ObjectSearchSelect mode="single" size="form" label="Plan to copy" allLabel="Choose a plan" options={OPTIONS} selected={[]} onChange={vi.fn()} />);
    const field = screen.getByRole('combobox', { name: 'Plan to copy' }).parentElement;
    expect(field).toHaveClass('h-10');
    expect(field).not.toHaveClass('h-9');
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
/** Page 13 F2: a band line of several search fields keeps one line at 1440 when each has a fixed width (opt-in). */
describe('ObjectSearchSelect width', () => {
  it('a multi field is at least 14 rem by default; `widthClass` replaces that with a fixed width', () => {
    const { unmount } = render(<ObjectSearchSelect label="Units" allLabel="All units" options={OPTIONS} selected={[]} onChange={vi.fn()} />);
    expect(screen.getByRole('combobox', { name: 'Units' }).parentElement).toHaveClass('min-w-[14rem]');
    unmount();
    render(<ObjectSearchSelect label="Products" allLabel="All products" options={OPTIONS} selected={[]} onChange={vi.fn()} widthClass="sm:w-40" />);
    const field = screen.getByRole('combobox', { name: 'Products' }).parentElement;
    expect(field).toHaveClass('sm:w-40');
    expect(field).not.toHaveClass('min-w-[14rem]');
  });

  it('page 25 ruling 21: a single field takes an opt-in width and keeps max-w-full; without it it stays w-80', () => {
    const { unmount } = render(<ObjectSearchSelect mode="single" label="Knowledge entry" options={OPTIONS} selected={[]} onChange={vi.fn()} widthClass="sm:w-[32rem]" />);
    const field = screen.getByRole('combobox', { name: 'Knowledge entry' }).parentElement;
    expect(field).toHaveClass('sm:w-[32rem]');
    expect(field).toHaveClass('max-w-full');
    expect(field).not.toHaveClass('w-80');
    unmount();
    render(<ObjectSearchSelect mode="single" label="Plan" options={OPTIONS} selected={[]} onChange={vi.fn()} />);
    expect(screen.getByRole('combobox', { name: 'Plan' }).parentElement).toHaveClass('w-80', 'max-w-full');
  });

  it('page 21 S4: a single field is 20 rem by default; `widthClass` replaces that too (opt-in)', () => {
    const { unmount } = render(<ObjectSearchSelect mode="single" label="Plan" options={OPTIONS} selected={[]} onChange={vi.fn()} />);
    expect(screen.getByRole('combobox', { name: 'Plan' }).parentElement).toHaveClass('w-80');
    unmount();
    render(<ObjectSearchSelect mode="single" label="Units" options={OPTIONS} selected={[]} onChange={vi.fn()} widthClass="sm:w-56" />);
    const field = screen.getByRole('combobox', { name: 'Units' }).parentElement;
    expect(field).toHaveClass('sm:w-56', 'max-w-full');
    expect(field).not.toHaveClass('w-80');
  });
});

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

/** UI review 9.4 and 9.1: the object's own name in the field, in full on hover; with nothing chosen, the list opens on focus. */
describe('ObjectSearchSelect, single choice: shown name', () => {
  const WITH_UNITS = PLANS.map((plan) => ({ ...plan, label: `${plan.label} · HDPE Extruder 1` }));

  it('shows the chosen object\'s own name while its option says more, with the whole name as its tooltip', async () => {
    render(<ObjectSearchSelect mode="single" label="Plan" options={WITH_UNITS} selected={['plan1']} selectedLabel="Extruder1 HD5502 — 17 Oct 2026" onChange={vi.fn()} />);
    const field = screen.getByRole('combobox', { name: 'Plan' });
    expect(field).toHaveAttribute('placeholder', 'Extruder1 HD5502 — 17 Oct 2026');
    expect(field).toHaveAttribute('title', 'Extruder1 HD5502 — 17 Oct 2026');
    expect(field).toHaveClass('text-ellipsis');
    await userEvent.click(screen.getByRole('button', { name: 'Open the plan list' }));
    expect(screen.getByRole('option', { name: 'Extruder1 HD5502 — 17 Oct 2026 · HDPE Extruder 1' })).toBeInTheDocument();
  });

  it('single mode without a separate name sets the title to the option text; multi mode has no title', () => {
    const { unmount } = render(<ObjectSearchSelect mode="single" label="Plan" options={PLANS} selected={['plan2']} onChange={vi.fn()} />);
    expect(screen.getByRole('combobox', { name: 'Plan' })).toHaveAttribute('title', 'Extruder1 HD5502 — 18 Oct 2026');
    unmount();
    renderSelect(['u1']);
    expect(screen.getByRole('combobox', { name: 'Units' })).not.toHaveAttribute('title');
  });

  it('with openOnFocus and nothing chosen, focusing the field opens the list', async () => {
    render(<ObjectSearchSelect mode="single" label="Plan" allLabel="Choose a plan" options={PLANS} selected={[]} openOnFocus onChange={vi.fn()} />);
    const field = screen.getByRole('combobox', { name: 'Plan' });
    expect(field).toHaveAttribute('placeholder', 'Choose a plan');
    await userEvent.click(field);
    expect(screen.getByRole('listbox', { name: 'Plan' })).toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });

  it('without openOnFocus, focus alone opens nothing', async () => {
    renderSingle();
    await userEvent.click(screen.getByRole('combobox', { name: 'Plan' }));
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('opt-in onQueryChange hears the typed text and its reset when a choice closes the list (page 19 ruling 2: a server search)', async () => {
    const onQueryChange = vi.fn();
    render(<ObjectSearchSelect mode="single" label="Investigation" options={PLANS} selected={['plan1']} onChange={vi.fn()} onQueryChange={onQueryChange} />);
    await userEvent.type(screen.getByRole('combobox', { name: 'Investigation' }), 'ext');
    expect(onQueryChange).toHaveBeenLastCalledWith('ext');
    await userEvent.keyboard('{Escape}');
    expect(onQueryChange).toHaveBeenLastCalledWith('');
  });

  it('page 59: with max, the unticked options are disabled at the limit and the list says why; without it nothing changes', async () => {
    const three = [...OPTIONS, { value: 'u3', label: 'Pelletizer' }];
    const onChange = vi.fn();
    const { unmount } = render(<ObjectSearchSelect label="Signals" allLabel="Choose signals" manyLabel={(n) => `${n} signals`} options={three} selected={['u1', 'u2']} onChange={onChange} max={{ count: 2, reason: 'At most 2 signals per trend.' }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Show all signals' }));
    expect(screen.getByText('At most 2 signals per trend.')).toBeInTheDocument();
    const blocked = screen.getByRole('option', { name: /Pelletizer/ });
    expect(blocked).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(blocked);
    expect(blocked).toHaveAttribute('aria-selected', 'false');
    unmount();
    render(<ObjectSearchSelect label="Signals" allLabel="Choose signals" options={three} selected={['u1', 'u2']} onChange={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Show all signals' }));
    expect(screen.queryByText(/At most/)).toBeNull();
    expect(screen.getByRole('option', { name: /Pelletizer/ })).not.toHaveAttribute('aria-disabled');
  });
});
