import { describe, expect, it } from 'vitest';
import { eventSourceText, sourceNameOf } from '@/features/event-hub/model/source-ownership';
import { SOURCE_KIND_LABELS as STOP_SOURCE_KIND_LABELS } from '@/features/event-hub/stop-links/stop-links-text';
import { systemActorText } from './actor-labels';
import { SOURCE_KIND_LABELS, sourceNameText } from './event-labels';

const ENGINE = /engine/i;

/**
 * UI review 30.16 (fix round 3): the event card's Source read "State engine · Derived · …", and "engine" is not a screen
 * word. The derived-stop writer's stored name ("State engine") reads "Unit state", what derives the stop; the stored
 * value and every other source name stay as stored.
 */
describe('a source name in screen words (UI review 30.16)', () => {
  it('the derived-stop writer reads "Unit state"; other names and blanks as they are', () => {
    expect(sourceNameText('State engine')).toBe('Unit state');
    expect(sourceNameText(' State engine ')).toBe('Unit state');
    expect(sourceNameText('PI')).toBe('PI');
    expect(sourceNameText('MQTT downtime feed')).toBe('MQTT downtime feed');
    expect(sourceNameText('  ')).toBeNull();
    expect(sourceNameText(null)).toBeNull();
  });

  it('the event card’s Source line and the form’s source name use it', () => {
    const derived = { source: 'State engine', sourceKind: 'derived' as const };
    expect(eventSourceText(derived, SOURCE_KIND_LABELS.derived)).toBe('Unit state · Derived');
    expect(sourceNameOf(derived)).toBe('Unit state');
    expect(eventSourceText({ source: 'PI', sourceKind: 'source' }, SOURCE_KIND_LABELS.source)).toBe('PI · From a connected source');
  });

  it('who recorded a stop and the automatic actor carry no "engine"', () => {
    expect(STOP_SOURCE_KIND_LABELS.derived).toBe('Unit state');
    for (const stored of ['State engine', 'state-engine', 'state_engine']) expect(systemActorText(stored)).toBe('System (unit state)');
    for (const words of [...Object.values(STOP_SOURCE_KIND_LABELS), ...Object.values(SOURCE_KIND_LABELS)]) expect(words).not.toMatch(ENGINE);
  });
});
