import { EVENTS_SQL, EventRow, toEvent } from './loss-event-rows';

function row(over: Partial<EventRow> = {}): EventRow {
  return {
    id: 'e1',
    unit_id: 'u1',
    occurrence_id: 'o1',
    physical_type: 'downtime',
    start_time: new Date('2026-11-03T04:30:00Z'),
    end_time: new Date('2026-11-03T06:30:00Z'),
    schedule_class: 'unplanned',
    oee_component: 'none',
    impact_mode: 'full_stop',
    impact_fraction: null,
    quantity: null,
    quantity_uom: null,
    reason_code_id: null,
    reason_weights: null,
    impact_code_id: null,
    failure_mode: null,
    asset_id: null,
    planned_end_time: null,
    from_product_id: null,
    to_product_id: null,
    catalyst_family: null,
    operating_mode: null,
    stream_code: null,
    recovery_of_event_id: null,
    failure_severity: null,
    disposition_class: null,
    asset_type: null,
    reason_code: null,
    declared_figures: null,
    investigation_pending: false,
    created_at: new Date('2026-11-03T04:30:00Z'),
    production_date: null,
    shift_name: null,
    row_version: 1,
    revision_id: null,
    revision: null,
    ...over,
  };
}

describe('loss event rows: the coded component (5.6, O4)', () => {
  it('reads whether classification_basis names the OEE component', () => {
    expect(EVENTS_SQL).toContain(`"classification_basis" ? 'oeeComponent'`);
  });

  it('marks the event componentCoded only when the row says so', () => {
    expect(toEvent(row({ component_coded: true })).componentCoded).toBe(true);
    expect(toEvent(row({ component_coded: false }))).not.toHaveProperty(
      'componentCoded',
    );
  });
});
