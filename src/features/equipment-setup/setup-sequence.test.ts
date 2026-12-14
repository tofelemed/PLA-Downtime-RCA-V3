import { describe, expect, it } from 'vitest';
import { NAVIGATION_ITEMS, type NavigationItem } from '@/features/auth/navigation-items';
import { MASTER_DATA_SECTIONS, masterDataGroupOf } from '@/features/master-data/components/master-data-sections';
import { nextSetupLink } from '@/features/ux-kit/save-result/next-setup-link';
import { capabilitiesOf } from '@/features/auth/capabilities';
import { SETUP_STEPS } from './setup-steps';

const pathOnly = (path: string) => path.split(/[?#]/)[0];
const stepPaths = SETUP_STEPS.map((step) => pathOnly(step.to({ unitId: '' })));

/** The pages of a menu entry in tab order: its tab row (`MASTER_DATA_SECTIONS` group), else its own page. */
function tabsOf(item: NavigationItem): string[] {
  const group = masterDataGroupOf(item.href);
  const tabs = group ? MASTER_DATA_SECTIONS.filter((section) => section.group === group).map((section) => section.to) : [];
  return tabs.length > 0 ? tabs : [item.href];
}

const entries = (section: NavigationItem['section']) => NAVIGATION_ITEMS.filter((item) => item.section === section && item.href !== '/equipment-setup');
const menuTabs = [...entries('setup'), ...entries('administration').filter((item) => item.href === '/connectivity')].flatMap(tabsOf);

describe('one setup sequence (owner 10 Dec 2026): menu, tabs and "Next:" follow SETUP_STEPS', () => {
  it('the Configuration entries are Plant setup … RCA library, each tab in step order', () => {
    expect(entries('setup').map((item) => item.name)).toEqual([
      'Plant setup', 'Plant & equipment', 'Codes & failures', 'Production rules', 'Shifts & rates', 'Loss accounting & valuation', 'RCA library',
    ]);
    expect(entries('setup').map((item) => tabsOf(item).map((to) => MASTER_DATA_SECTIONS.find((s) => s.to === to)?.label))).toEqual([
      ['Organizations & plants', 'Plant settings', 'Plant hierarchy'],
      ['Production units', 'Assets', 'Products', 'Plant flow'],
      ['Codes & rules', 'Failure dictionary'],
      ['Stop and plan policy', 'Unit impact rules', 'Standby equipment'],
      ['Calendars & crews', 'Profiles & rates'],
      ['Loss accounting rules', 'Valuation'],
      ['RCA templates', 'Cause library', 'Verification checklists', 'RCA triggers'],
    ]);
  });

  it('the Integration entry is Connectivity (owner 12 Dec 2026: no Unit state, Source priority or Enhanced historian)', () => {
    expect(entries('administration').filter((item) => item.href === '/connectivity').map((item) => item.name)).toEqual(['Connectivity']);
  });

  it('every Configuration tab is a step, and the menu tabs that are steps come in step order', () => {
    entries('setup').flatMap(tabsOf).forEach((to) => expect(stepPaths, to).toContain(to));
    const indexes = menuTabs.filter((to) => stepPaths.includes(to)).map((to) => stepPaths.indexOf(to));
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
  });

  it('User management (Administration) comes between Plant setup and Plant & equipment, Go live and Plans after Integration', () => {
    const at = (to: string) => stepPaths.indexOf(to);
    expect(at('/setup/hierarchy')).toBeLessThan(at('/users'));
    expect(at('/users')).toBeLessThan(at('/master-data/units'));
    expect(at('/master-data/rca/triggers')).toBeLessThan(at('/connectivity'));
    expect(at('/connectivity')).toBeLessThan(at('/equipment-setup/phase/validation'));
    expect(at('/equipment-setup/phase/validation')).toBeLessThan(at('/planning'));
  });

  it('"Next:" goes to the next tab, and from an entry\'s last tab to the next entry\'s first tab', () => {
    const admin = { capabilities: capabilitiesOf(['SuperAdmin']) };
    const next = (path: string) => nextSetupLink(path, admin)?.path;
    expect(next('/setup/plants')).toBe('/setup/plant-settings');
    expect(next('/setup/plant-settings')).toBe('/setup/hierarchy');
    expect(next('/setup/hierarchy')).toBe('/users');
    expect(next('/users')).toBe('/master-data/units');
    expect(next('/master-data/products')).toBe('/master-data/plant-flow');
    expect(next('/master-data/plant-flow')).toBe('/master-data/codes-rules');
    expect(next('/master-data/codes-rules')).toBe('/master-data/failure-dictionary');
    expect(next('/master-data/standby-equipment')).toBe('/setup/calendars');
    expect(next('/setup/profiles')).toBe('/setup/loss-accounting');
    expect(next('/setup/loss-accounting')).toBe('/finance');
    expect(next('/finance')).toBe('/master-data/rca/templates');
    expect(next('/master-data/rca/checklists')).toBe('/master-data/rca/triggers');
    expect(next('/master-data/rca/triggers')).toBe('/connectivity');
    expect(next('/connectivity')).toBe('/equipment-setup/phase/validation');
    expect(next('/equipment-setup/phase/validation')).toBe('/planning');
  });
});
