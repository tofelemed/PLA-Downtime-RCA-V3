import type { PlantView } from '@/api/v2/types/administration';
import { useSaveWeekendDays, useSaveWeekStart } from './use-tenant-display-settings';
import { WeekStartForm } from './week-start-form';
import { WeekendDaysForm } from './weekend-days-form';

export interface ReportingWeekFormsProps {
  plant: Partial<Pick<PlantView, 'weekStart' | 'weekendDays'>> | undefined;
  canEdit: boolean;
}

/** The reporting week card's two forms (Task 1.6): the week start and the weekend days, each saved on its own. */
export function ReportingWeekForms({ plant, canEdit }: ReportingWeekFormsProps) {
  const saveWeek = useSaveWeekStart();
  const saveWeekend = useSaveWeekendDays();
  return (
    <div className="space-y-6">
      <WeekStartForm saved={plant?.weekStart ?? ''} canEdit={canEdit} pending={saveWeek.isPending} error={saveWeek.error} onSave={(weekStart) => saveWeek.mutate(weekStart)} />
      <WeekendDaysForm saved={plant?.weekendDays ?? []} canEdit={canEdit} pending={saveWeekend.isPending} error={saveWeekend.error} onSave={(days) => saveWeekend.mutate(days)} />
    </div>
  );
}
