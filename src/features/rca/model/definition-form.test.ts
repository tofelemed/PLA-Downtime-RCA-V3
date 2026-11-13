import { describe, expect, it } from 'vitest';
import type { RcaCaseView } from '@/api/v2/types/rca';
import { definitionFormOf } from './definition-form';
import { buildCreateBody, buildDefinitionPatch, emptyCaseForm } from './rca-form';

const caseOf = (priority: string | null) =>
  ({ title: 'Pump trips', description: null, status: 'Draft', consequenceClass: null, priority, unitId: null, targetCloseDate: null, rootCause: null, teamCharter: null, teamLeadId: null, teamMemberIds: [], templateId: null }) as unknown as RcaCaseView;

describe('page 19 R-1: the definition editor keeps an unset priority', () => {
  it('reads a stored priority as is and no priority as null, never "Medium"', () => {
    expect(definitionFormOf(caseOf(null), 'UTC').priority).toBeNull();
    expect(definitionFormOf(caseOf('High'), 'UTC').priority).toBe('High');
    expect(definitionFormOf(caseOf('Urgent'), 'UTC').priority).toBeNull();
  });

  it('the update sends no priority while it is unset, and the chosen one once picked', () => {
    const form = definitionFormOf(caseOf(null), 'UTC');
    expect(buildDefinitionPatch(form, 'UTC')).not.toHaveProperty('priority');
    expect(buildDefinitionPatch({ ...form, priority: 'High' }, 'UTC')).toMatchObject({ priority: 'High', title: 'Pump trips' });
  });

  it('a new investigation keeps its "Medium" default', () => {
    expect(emptyCaseForm(null).priority).toBe('Medium');
    expect(buildCreateBody({ ...emptyCaseForm(null), title: 'x' }, 'UTC')).toMatchObject({ priority: 'Medium' });
  });
});
