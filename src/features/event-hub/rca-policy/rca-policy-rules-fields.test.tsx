import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { RcaPolicyRules } from './rca-policy-api';
import { rulesDraftOf } from './rca-policy-rules-draft';
import { RcaPolicyRulesFields } from './rca-policy-rules-fields';

const RULES: RcaPolicyRules = {
  effectiveness: { baselineLookbackDays: 90, minExposureHours: 720, requiredReduction: 0.5, reviewDays: 90, zeroRepeatClasses: ['major'], minimumCoverage: 0.95 },
  fmea: { method: 'rpn', rpnThreshold: 100, severityReview: 9, priorityRules: [] },
  fiveWhy: { guidelineLevels: 5, minLevels: 1, evidencePerLevel: true, unsupportedRootCauses: [] },
  investigation: {
    minor: { methodGroups: [], minTeamMembers: 0 },
    significant: { methodGroups: [], minTeamMembers: 2 },
    major: { methodGroups: [], minTeamMembers: 3 },
  },
};

describe('RCA policy effectiveness fields', () => {
  it('shows the minimum state-data coverage for a verdict as a percent and sends edits', () => {
    const set = vi.fn();
    render(<RcaPolicyRulesFields draft={rulesDraftOf(RULES)} set={set} />);
    const field = screen.getByLabelText('Minimum state-data coverage for a verdict (%)');
    expect(field).toHaveValue('95');
    fireEvent.change(field, { target: { value: '90' } });
    expect(set).toHaveBeenCalledWith('minimumCoveragePercent', '90');
  });

  it('D-T4: offers the Critical tier ("not set — the default applies" on older versions) and critical zero-repeat', () => {
    const set = vi.fn();
    render(<RcaPolicyRulesFields draft={rulesDraftOf(RULES)} set={set} />);
    const tier = screen.getByTestId('rca-tier-critical');
    expect(tier).toHaveTextContent('Critical: method groups');
    expect(tier).toHaveTextContent('not set — the default applies');
    expect(screen.getByTestId('rca-tier-major')).not.toHaveTextContent('not set');
    fireEvent.click(screen.getByLabelText('Critical consequence'));
    expect(set).toHaveBeenCalledWith('zeroRepeatClasses', ['major', 'critical']);
    fireEvent.click(within(tier).getByRole('button', { name: 'Add a group' }));
    expect(set).toHaveBeenCalledWith('methodGroups', expect.objectContaining({ critical: [[]] }));
  });

  it('P03 D12: "Root cause without evidence blocks acceptance from" with the classes and "Never (advice only)"; a version without the rule shows Significant', () => {
    const set = vi.fn();
    render(<RcaPolicyRulesFields draft={rulesDraftOf(RULES)} set={set} />);
    const field = within(screen.getByTestId('rca-policy-methods')).getByLabelText('Root cause without evidence blocks acceptance from');
    expect(field).toHaveValue('significant');
    expect(within(field).getAllByRole('option').map((option) => option.textContent)).toEqual(['Minor', 'Significant', 'Major', 'Critical', 'Never (advice only)']);
    expect(field).toHaveAttribute('title', expect.stringContaining('blocks accepting the investigation'));
    // owner 14 Dec 2026: no hint text under the field, the rule on hover only
    expect(screen.queryByText(/blocks accepting the investigation/)).toBeNull();
    fireEvent.change(field, { target: { value: 'never' } });
    expect(set).toHaveBeenCalledWith('rootCauseEvidenceFrom', 'never');
    fireEvent.change(field, { target: { value: 'critical' } });
    expect(set).toHaveBeenCalledWith('rootCauseEvidenceFrom', 'critical');
  });

  it('Ask 4: method groups are picked by name; the last group of a required class cannot be removed', () => {
    const set = vi.fn();
    const draft = rulesDraftOf({ ...RULES, investigation: { ...RULES.investigation, significant: { methodGroups: [['timeline']], minTeamMembers: 2 } } });
    render(<RcaPolicyRulesFields draft={draft} set={set} />);
    const tier = screen.getByTestId('rca-tier-significant');
    const group = within(tier).getByRole('group', { name: 'Significant group 1' });
    expect(within(group).getAllByRole('button', { pressed: false }).map((button) => button.textContent)).toEqual(['5-Why', 'Fishbone', 'Logic tree', 'Fault tree', 'FMEA', 'Barrier analysis', 'Change analysis']);
    fireEvent.click(within(group).getByRole('button', { name: 'Fishbone' }));
    expect(set).toHaveBeenCalledWith('methodGroups', expect.objectContaining({ significant: [['timeline', 'fishbone']] }));
    const remove = within(tier).getByRole('button', { name: 'Remove group' });
    expect(remove).toHaveAttribute('aria-disabled', 'true');
    expect(remove).toHaveAccessibleDescription('A class needs at least one group.');
    fireEvent.click(remove);
    expect(set).toHaveBeenCalledTimes(1);
    // owner 14 Dec 2026: the rule is the tier heading's hover, not text under the fields
    expect(within(tier).getByText('Significant: method groups')).toHaveAttribute('title', expect.stringContaining('Accepting an investigation needs at least this many members; leave Critical’s fields empty to use the default.'));
  });
});
