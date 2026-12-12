import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Input } from '@/features/ux-kit/controls/input';
import { FormButtons } from './form-buttons';
import { FormDialog } from './form-dialog';
import { NativeSelect } from './native-select';

/** Pages 43–63 C-2: the Setup dialogs and forms use 40 px controls; nothing forces the compact 36 px fields any more. */
describe('Setup dialog at 40 px', () => {
  it('the dialog body no longer forces its inputs and selects to h-9', () => {
    render(
      <FormDialog open onOpenChange={vi.fn()} title="Add rate version" testId="dialog">
        <Input aria-label="Rate" />
        <NativeSelect id="kind" ariaLabel="Kind" size="form" value="" options={[{ value: 'a', label: 'A' }]} onChange={vi.fn()} />
      </FormDialog>,
    );
    const dialog = screen.getByTestId('dialog');
    expect(dialog.innerHTML).not.toContain('h-9');
    expect(within(dialog).getByRole('textbox', { name: 'Rate' })).toHaveClass('h-8');
    expect(within(dialog).getByRole('combobox', { name: 'Kind' })).toHaveClass('h-8');
  });

  it('says its info as one description line under the title, not behind an ⓘ (page 52 C10)', () => {
    render(
      <FormDialog open onOpenChange={vi.fn()} title="Add crew" info="Crews only label shifts; they never change shift times." testId="dialog">
        <Input aria-label="Crew name" />
      </FormDialog>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Add crew' });
    expect(dialog).toHaveAccessibleDescription('Crews only label shifts; they never change shift times.');
    expect(within(dialog).queryByRole('button', { name: /About/ })).toBeNull();
  });

  it('the form buttons are the default 40 px size', () => {
    render(<FormButtons label="Add draft rate" onSave={vi.fn()} onCancel={vi.fn()} />);
    for (const name of ['Cancel', 'Add draft rate']) {
      const button = screen.getByRole('button', { name });
      expect(button).toHaveClass('h-8');
      expect(button).not.toHaveClass('h-9');
    }
  });
});

const FEATURES = join(process.cwd(), 'src', 'features');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('no compact fields in the Setup forms', () => {
  it('no form or dialog applies COMPACT_FIELDS', () => {
    const users = sourceFiles(FEATURES)
      .filter((path) => !path.endsWith('compact-fields.ts'))
      .filter((path) => readFileSync(path, 'utf8').includes('COMPACT_FIELDS'))
      .map((path) => relative(FEATURES, path).replace(/\\/g, '/'));
    expect(users).toEqual([]);
  });
});
