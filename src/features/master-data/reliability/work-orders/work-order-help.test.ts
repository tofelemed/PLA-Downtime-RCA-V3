import { isValidElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { OPERATIONS_INFO, operationsHelp } from './work-order-help';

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

describe('work-order help (page 26 ruling 7; owner 15 Dec 2026: rule and data basis only)', () => {
  it('parts in order, title in sentence case, the section as eyebrow', () => {
    const operations = operationsHelp();
    expect(operations.title).toBe('About work-order operations');
    expect(operations.eyebrow).toBe('Reliability');
    expect(operations.sections.map((section) => section.heading)).toEqual(['What counts', 'Mean active repair time (MTTR)', 'Stop']);
  });

  it('words: today\'s definition word for word and oldest first; the formula and the linking rule; no code words', () => {
    expect(OPERATIONS_INFO).toBe('Maintenance operations from the CMMS, linked to the stops they repaired. Diagnosis, repair and functional test count as active repair; other operations do not.');
    const operations = allText(operationsHelp());
    expect(operations).toContain(OPERATIONS_INFO);
    expect(operations).toContain('oldest first');
    expect(operations).toContain('never the work order’s creation or closure');
    expect(operations).toContain('overlapping time counted once, minus waiting');
    expect(operations).toContain('Mean time to restore production');
    expect(operations).toContain('Not linked');
    expect(operations).not.toMatch(/upsert|server|payload|MQTT|gateway/i);
  });
});
