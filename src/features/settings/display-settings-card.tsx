import { useMemo, useState } from 'react';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import type { CalendarSystem, DigitSystem } from '@/lib/dates';
import { CardEditButton } from './card-edit-button';
import { previewOf } from './display-preview';
import { DisplaySettingsDialog } from './display-settings-dialog';
import { FactList } from './fact-list';
import { calendarPreferenceOf, useActingTenant } from './use-tenant-display-settings';
import { READ_ONLY_REASON } from './week-start-choices';

const CALENDAR_NAMES: Readonly<Record<CalendarSystem, string>> = { gregorian: 'Gregorian', persian: 'Persian (Jalali / Shamsi)' };
const DIGIT_NAMES: Readonly<Record<DigitSystem, string>> = { latin: 'Latin', persian: 'Persian' };

/**
 * Plant settings › Date and number display (owner 14 Dec 2026): the calendar, the digits and a preview as label/value
 * rows; "Edit" at the head's end opens the dialog, closed with the reason on hover for readers who may not change it.
 */
export function DisplaySettingsCard() {
  const tenant = useActingTenant();
  const zone = usePlantTimezone();
  const { canManagePlantSettings } = useCapabilities();
  const [editing, setEditing] = useState(false);
  const calendar = tenant.data?.calendarSystem;
  const digits = tenant.data?.digits;
  const saved = useMemo(() => calendarPreferenceOf({ calendarSystem: calendar, digits }), [calendar, digits]);
  const state = dataStateOf(tenant);
  const edit =
    state === 'ready' ? (
      <CardEditButton label="Edit date and number display" blockedReason={canManagePlantSettings ? null : READ_ONLY_REASON} onClick={() => setEditing(true)} />
    ) : undefined;
  return (
    <Section framed id="display" title="Date and number display" actions={edit} attributes={{ 'data-testid': 'plant-display-settings' }}>
      <DataState state={state} error={tenant.error} onRetry={() => void tenant.refetch()}>
        <FactList
          testId="display-settings-values"
          facts={[
            ['Calendar', CALENDAR_NAMES[saved.calendar]],
            ['Digits', DIGIT_NAMES[saved.digits]],
            ['Preview', <span key="preview" data-testid="calendar-preview">{previewOf(zone.timezone, saved)}</span>],
          ]}
        />
      </DataState>
      {editing && <DisplaySettingsDialog saved={saved} timeZone={zone.timezone} onClose={() => setEditing(false)} />}
    </Section>
  );
}
