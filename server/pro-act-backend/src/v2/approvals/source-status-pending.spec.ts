import { STATUS_MAPPING_STATES } from '../../periods/entities/source-status-mapping.entity';
import { WORKFLOW_APPROVALS } from './approval-workflows';

const sourceStatus = WORKFLOW_APPROVALS.find(
  (item) => item.kind === 'source-status',
);

/** Whether the inbox's equality predicate on `state` holds for a row in `state`. */
function holds(predicate: string, state: string): boolean {
  const literal = /^(?:r\.)?state = '([^']*)'$/.exec(predicate)?.[1];
  return literal === state;
}

/** Page 57 B4: a retired draft of source status rules leaves the approvals inbox. */
describe('source status rules in the approval inbox', () => {
  it('only drafts are pending: a retired or approved version is not', () => {
    expect(sourceStatus?.pending).toBe("r.state = 'draft'");
    expect(
      STATUS_MAPPING_STATES.filter((state) =>
        holds(sourceStatus?.pending ?? '', state),
      ),
    ).toEqual(['draft']);
    expect(holds(sourceStatus?.pending ?? '', 'retired')).toBe(false);
  });
});
