import { isValidElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { OPERATIONS_INFO, importHelp, operationsHelp } from './work-order-help';

/** Every string of a help, nested elements included. */
function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join(' ');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

const allText = (help: CardHelpContent) =>
  help.sections.map((section) => [section.heading, textOf(section.text), ...(section.lines ?? []).map(textOf), ...(section.terms ?? []).flatMap((term) => [term.term, textOf(term.text)])].join(' ')).join(' ');

describe('work-order help (page 26 ruling 7)', () => {
  it('parts in order, titles in sentence case, the section as eyebrow', () => {
    const operations = operationsHelp();
    expect(operations.title).toBe('About work-order operations');
    expect(operations.eyebrow).toBe('Asset reliability');
    expect(operations.sections.map((section) => section.heading)).toEqual(['What it shows', 'Columns', 'Where the operations count', 'Filters', 'When values are missing']);
    const imports = importHelp();
    expect(imports.title).toBe('About the CMMS import');
    expect(imports.sections.map((section) => section.heading)).toEqual(['What it does', 'Check and Import', 'Times', 'After the import']);
  });

  it('words: today\'s definition word for word and oldest first; the matching rule in words; no code words', () => {
    expect(OPERATIONS_INFO).toBe('Maintenance operations from the CMMS, linked to the stops they repaired. Diagnosis, repair and functional test count as active repair; other operations do not.');
    const operations = allText(operationsHelp());
    expect(operations).toContain(OPERATIONS_INFO);
    expect(operations).toContain('oldest first, 20 per page');
    expect(operations).toContain('Mean active repair time (MTTR)');
    expect(operations).toContain('Mean time to restore production');
    for (const word of ['Still running', 'Not linked', 'Asset not in the active list', 'Other (not counted)']) expect(operations).toContain(word);
    const imports = allText(importHelp());
    expect(imports).toContain('A row replaces the stored operation with the same work-order and operation numbers, or adds it; a row without a stop is linked to the stop of its asset running at the operation start.');
    expect(imports).toContain('never the work order’s creation or closure');
    for (const text of [operations, imports]) expect(text).not.toMatch(/upsert|server|payload/i);
  });
});
