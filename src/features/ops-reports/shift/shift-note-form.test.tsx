import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ShiftInstanceView } from '@/api/v2/types/ops-reports';

const world = vi.hoisted(() => ({ canWriteEvents: true, dirty: [] as boolean[], submit: vi.fn(async () => ({ id: 'n2' })) }));
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => ({ canWriteEvents: world.canWriteEvents }) }));
vi.mock('@/features/ux-kit/use-unsaved-changes-guard', () => ({
  useUnsavedChangesGuard: (dirty: boolean) => {
    world.dirty.push(dirty);
    return { confirmLeave: async () => true };
  },
}));
vi.mock('@/api/v2/queries/shift-handover', () => ({ useCreateShiftNote: () => ({ submit: world.submit, isPending: false, isError: false, error: null }) }));

const { ShiftNotesCard } = await import('./shift-notes-card');

const unit = (unitId: string, unitName: string): ShiftInstanceView => ({ unitId, unitName, crewName: 'A', from: '', to: '', excluded: false });
const open = (instances: ShiftInstanceView[] = [unit('u1', 'Extruder 1')]) =>
  render(
    <MemoryRouter>
      <ShiftNotesCard localDate="2026-11-12" shiftName="A" instances={instances} notes={[]} timeZone="Asia/Tehran" />
    </MemoryRouter>,
  );

afterEach(() => {
  world.canWriteEvents = true;
  world.dirty = [];
  world.submit.mockClear();
});

describe('page 40 Reports: the handover note form (ruling 19)', () => {
  it('one titled part "Note for the next shift", 40 px controls and one primary "Add note"', () => {
    open([unit('u1', 'Extruder 1'), unit('u2', 'Extruder 2')]);
    const part = screen.getByRole('group', { name: 'Note for the next shift' });
    expect(within(part).getByRole('combobox', { name: 'Unit' })).toHaveClass('h-10');
    expect(within(part).getByRole('textbox', { name: 'Note' })).toHaveAttribute('maxLength', '2000');
    const add = screen.getByRole('button', { name: 'Add note' });
    expect(add).not.toHaveClass('h-9');
    expect(add).toBeEnabled();
  });

  it('an empty note is not sent: the field shows the danger border (invalid) and says why', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Add note' }));
    const body = screen.getByRole('textbox', { name: 'Note' });
    expect(body).toHaveAttribute('aria-invalid', 'true');
    expect(body).toHaveAccessibleDescription('Write the note for the next shift.');
    expect(world.submit).not.toHaveBeenCalled();
  });

  it('a typed note is guarded against leaving; once added the field empties and the guard lets go', async () => {
    open();
    expect(world.dirty.at(-1)).toBe(false);
    fireEvent.change(screen.getByRole('textbox', { name: 'Note' }), { target: { value: 'Screen pack changed at 09:10.' } });
    expect(world.dirty.at(-1)).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Add note' }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Note' })).toHaveValue(''));
    expect(world.submit).toHaveBeenCalledWith({ unitId: 'u1', localDate: '2026-11-12', shiftName: 'A', body: 'Screen pack changed at 09:10.' });
    expect(world.dirty.at(-1)).toBe(false);
  });

  it('a reader who cannot add notes reads who can, in place of the form', () => {
    world.canWriteEvents = false;
    open();
    expect(screen.queryByTestId('shift-note-form')).toBeNull();
    expect(screen.getByText('Roles that record events add handover notes.')).toBeInTheDocument();
  });
});
