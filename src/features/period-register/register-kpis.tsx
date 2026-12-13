import type { To } from 'react-router-dom';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import { KpiCard, KpiCardGrid, type KpiCardProps } from '@/features/ux-kit/kpi-card';
import { Quantity } from '@/features/ux-kit/quantity';
import { EntityIcon } from '@/lib/icons';

type KpiKey = 'planned' | 'actual' | 'shortfall' | 'unaccounted';

interface KpiSpec {
  key: KpiKey;
  label: string;
  icon: KpiCardProps['icon'];
  iconTone: KpiCardProps['iconTone'];
  caption: string;
}

/** The Accounting statement's own labels, icons and hover lines (same word, same figure; owner P02 D6). */
const KPIS: readonly KpiSpec[] = [
  { key: 'planned', label: 'Planned production', icon: EntityIcon.plan, iconTone: 'neutral', caption: 'What the plan, or the OT system, expected the units to produce.' },
  { key: 'actual', label: 'Actual good production', icon: EntityIcon.plant, iconTone: 'info', caption: 'What the units produced to specification.' },
  { key: 'shortfall', label: 'Production shortfall', icon: EntityIcon.downtime, iconTone: 'danger', caption: 'Planned minus actual good: the production to explain. Negative is overproduction.' },
  { key: 'unaccounted', label: 'Unaccounted loss', icon: EntityIcon.reconciliation, iconTone: 'warning', caption: 'Shortfall no cause explains yet. Negative is over-accounted.' },
];

export interface RegisterKpisProps {
  /** the window statement's total; null while it loads, without a complete period, or across units of measure */
  statement: LossStatementView | null;
  /** the Accounting statement with the register's scope */
  to: To;
}

/**
 * The register's four KPI cards (owner P02 D6): the server's window statement for the same units, window and revision
 * as the list, label + icon + value, the meaning on hover; each card opens the Accounting statement with that scope.
 */
export function RegisterKpis({ statement, to }: RegisterKpisProps) {
  return (
    <KpiCardGrid testId="register-kpis" columns={4}>
      {KPIS.map((kpi) => (
        <KpiCard
          key={kpi.key}
          label={kpi.label}
          value={statement ? <Quantity value={statement[kpi.key]} uom={statement.uom} /> : null}
          to={to}
          icon={kpi.icon}
          iconTone={kpi.iconTone}
          caption={kpi.caption}
          testId={`register-kpi-${kpi.key}`}
        />
      ))}
    </KpiCardGrid>
  );
}
