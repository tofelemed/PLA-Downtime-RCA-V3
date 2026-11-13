import { describe, expect, it } from 'vitest';
import { TAB_ROW_CLASSES, tabLinkClass } from './tab-link-class';

const classes = (value: string) => value.split(/\s+/);

/** C-2: one tab look for pages 18 and 19, taken from page 10's tab row (underline, one row that scrolls sideways). */
describe('tabLinkClass', () => {
  it('the current tab carries the primary underline and the strong text', () => {
    const current = classes(tabLinkClass(true));
    expect(current).toEqual(expect.arrayContaining(['border-b-2', 'border-primary', 'font-medium', 'text-foreground', 'whitespace-nowrap']));
    expect(current).not.toContain('border-transparent');
  });

  it('another tab has a transparent underline and muted text that darkens on hover', () => {
    const other = classes(tabLinkClass(false));
    expect(other).toEqual(expect.arrayContaining(['border-b-2', 'border-transparent', 'text-muted-foreground', 'hover:text-foreground']));
    expect(other).not.toContain('border-primary');
  });

  it('the row is one line that scrolls sideways under a bottom rule, each tab kept whole', () => {
    expect(classes(TAB_ROW_CLASSES.nav)).toEqual(expect.arrayContaining(['relative', 'overflow-x-auto', 'border-b']));
    expect(classes(TAB_ROW_CLASSES.list)).toEqual(expect.arrayContaining(['flex', 'flex-nowrap', '-mb-px']));
    expect(classes(TAB_ROW_CLASSES.item)).toContain('shrink-0');
  });
});
