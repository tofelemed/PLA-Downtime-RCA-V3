import type { ReactNode } from 'react';
import type { AuditSummaryView } from '@/api/v2/types/administration';
import { CategoryBarChart, TrendLineChart } from '@/components/reports/ReportCharts';
import { AUDIT_ACTION_LABELS, auditEntityLabel, labelOf } from '@/features/ux-kit/labels';
import { formatOperationalDate, useCalendarPreference } from '@/lib/dates';

/** One chart inside the Entry list card: a small title, no card of its own (no card inside a card). */
function ChartBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <figure className="min-w-0 space-y-1">
      <h3 className="text-[13px] font-semibold">{title}</h3>
      {children}
    </figure>
  );
}

/** Activity by day, action and record type (counts from the server; loaded only when opened). */
export function AuditCharts({ summary }: { summary: AuditSummaryView }) {
  const preference = useCalendarPreference();
  const byDay = summary.byDay.map((point) => ({ date: formatOperationalDate(point.day, preference), value: point.count }));
  const byAction = summary.byAction.map((row) => ({ label: labelOf(AUDIT_ACTION_LABELS, row.key), value: row.count }));
  const byEntity = summary.byEntityType.map((row) => ({ label: auditEntityLabel(row.key), value: row.count }));
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <ChartBlock title="By day">
        <TrendLineChart data={byDay} valueLabel="Entries" />
      </ChartBlock>
      <ChartBlock title="By action">
        <CategoryBarChart data={byAction} valueLabel="Entries" />
      </ChartBlock>
      <ChartBlock title="By record type">
        <CategoryBarChart data={byEntity} valueLabel="Entries" />
      </ChartBlock>
    </div>
  );
}
