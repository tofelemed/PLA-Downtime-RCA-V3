import type { To } from 'react-router-dom';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import { KpiCard, KpiCardGrid, type KpiCardProps } from '@/features/ux-kit/kpi-card';
import { Quantity } from '@/features/ux-kit/quantity';
import { EntityIcon } from '@/lib/icons';
import type { StatementDrills } from '../model/statement-drills';

type KpiKey = 'planned' | 'actual' | 'shortfall' | 'netAccounted' | 'unaccounted';

interface KpiSpec {
  key: KpiKey;
  label: string;
  icon: KpiCardProps['icon'];
  iconTone: KpiCardProps['iconTone'];
  /** the one hover line: what the figure means */
  caption: string;
  drill: (drills: StatementDrills) => To;
}

const KPIS: readonly KpiSpec[] = [
  { key: 'planned', label: 'Planned production', icon: EntityIcon.plan, iconTone: 'neutral', caption: 'What the plan, or the OT system, expected the units to produce.', drill: (d) => d.rows },
  { key: 'actual', label: 'Actual good production', icon: EntityIcon.plant, iconTone: 'info', caption: 'What the units produced to specification.', drill: (d) => d.rows },
  { key: 'shortfall', label: 'Production shortfall', icon: EntityIcon.downtime, iconTone: 'danger', caption: 'Planned minus actual good: the production to explain. Negative is overproduction.', drill: (d) => d.rows },
  { key: 'netAccounted', label: 'Net accounted loss', icon: EntityIcon.lossBreakdown, iconTone: 'danger', caption: 'The losses given a cause, less the recovery that offsets them.', drill: (d) => d.net },
  { key: 'unaccounted', label: 'Unaccounted loss', icon: EntityIcon.reconciliation, iconTone: 'warning', caption: 'Shortfall no cause explains yet. Negative is over-accounted.', drill: (d) => d.unaccounted },
];

export interface StatementKpisProps {
  /** null: no complete period, or units that cannot be added; every card reads "—" */
  statement: LossStatementView | null;
  drills: StatementDrills;
}

/**
 * The statement's headline figures as KPI cards (owner P01: label, icon and value; the meaning on hover; the whole card
 * opens the rows behind it). The figures are the statement's own, as sent.
 */
export function StatementKpis({ statement, drills }: StatementKpisProps) {
  return (
    <KpiCardGrid testId="statement-kpis">
      {KPIS.map((kpi) => (
        <KpiCard
          key={kpi.key}
          label={kpi.label}
          value={statement ? <Quantity value={statement[kpi.key]} uom={statement.uom} /> : null}
          to={kpi.drill(drills)}
          icon={kpi.icon}
          iconTone={kpi.iconTone}
          caption={kpi.caption}
          testId={`statement-kpi-${kpi.key}`}
        />
      ))}
    </KpiCardGrid>
  );
}
