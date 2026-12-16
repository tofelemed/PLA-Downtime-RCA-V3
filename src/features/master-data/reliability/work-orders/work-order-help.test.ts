import { isValidElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { operationsHelp } from './work-order-help';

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

describe('work-order help (page 26 ruling 7; owner 15–16 Dec 2026: rule and data basis only, a few lines)', () => {
  it('parts in order, title in sentence case, the section as eyebrow', () => {
    const operations = operationsHelp();
    expect(operations.title).toBe('About work-order operations');
    expect(operations.eyebrow).toBe('Reliability');
    expect(operations.sections.map((section) => section.heading)).toEqual(['Rules']);
    expect(operations.sections[0].lines).toHaveLength(3);
  });

  it('words: what counts as active repair and the order; the formula and the linking rule; no code words', () => {
    const operations = allText(operationsHelp());
    expect(operations).toContain('Active repair = diagnosis, repair and functional test operations, at their actual start and end');
    expect(operations).toContain('oldest first');
    expect(operations).toContain('overlaps counted once');
    expect(operations).toContain('never the stop’s own time to restore production');
    expect(operations).toContain('Not linked');
    expect(operations).not.toMatch(/upsert|server|payload|MQTT|gateway/i);
  });
});
