import { describe, expect, it } from 'vitest';
import { TAB_ROW_CLASSES, tabLinkClass } from './tab-link-class';

const classes = (value: string) => value.split(/\s+/);

/**
 * One tab look app-wide (design system §13 rule 7, the PLA / Downtime page nav): the selected tab is `surface.selected`
 * with `action.primary` text; one row that scrolls sideways on a phone under a bottom rule. Pages 10, 18 and 19.
 */
describe('tabLinkClass', () => {
  it('the current tab is the selected surface with primary text, as the analysis page nav', () => {
    const current = classes(tabLinkClass(true));
    expect(current).toEqual(expect.arrayContaining(['rounded-md', 'bg-surface-selected', 'text-action-primary', 'font-semibold', 'whitespace-nowrap']));
    expect(current).not.toContain('border-b-2');
  });

  it('another tab has muted text that darkens on hover, with the hover surface', () => {
    const other = classes(tabLinkClass(false));
    expect(other).toEqual(expect.arrayContaining(['rounded-md', 'text-muted-foreground', 'hover:bg-accent', 'hover:text-foreground']));
    expect(other).not.toContain('bg-surface-selected');
  });

  it('the row is one line that scrolls sideways under a bottom rule, each tab kept whole', () => {
    expect(classes(TAB_ROW_CLASSES.nav)).toEqual(expect.arrayContaining(['relative', 'overflow-x-auto', 'border-b', 'pb-2']));
    expect(classes(TAB_ROW_CLASSES.list)).toEqual(expect.arrayContaining(['flex', 'flex-nowrap', 'gap-1']));
    expect(classes(TAB_ROW_CLASSES.item)).toContain('shrink-0');
  });
});
