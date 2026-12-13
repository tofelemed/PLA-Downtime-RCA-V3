import type { CapacityGapRowView } from '@/api/v2/types/capacity-gap';
import type { RateKind } from '@/api/v2/types/profiles';
import { formatRatio } from '@/features/downtime-analysis/model/kpi-display';
import { KpiCard, KpiCardGrid, type KpiIconTone } from '@/features/ux-kit/kpi-card';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { EntityIcon, type AppIcon } from '@/lib/icons';
import { CHAIN_KINDS, kindLabel, rateUnit } from './capacity-gap-model';

/** What each rate is, in one hover line (D-T1, SME Q16). */
const MEANING: Readonly<Record<(typeof CHAIN_KINDS)[number], string>> = {
  nameplate: 'Design reference rate of the unit',
  demonstrated: 'Proven achievable rate',
  sustained: 'Approved sustainable rate: the capacity ledger and OEE measure against it',
  planning: 'The rate a plan splits its target at',
};

const ICONS: Readonly<Record<(typeof CHAIN_KINDS)[number], AppIcon>> = {
  nameplate: EntityIcon.unit,
  demonstrated: EntityIcon.event,
  sustained: EntityIcon.oee,
  planning: EntityIcon.plan,
};

/** The utilisation ratio the server states beside a rate: sustained of nameplate, planning of sustained. */
const RATIO_OF: Partial<Record<RateKind, RateKind>> = { sustained: 'nameplate', planning: 'sustained' };

function captionOf(row: CapacityGapRowView, kind: (typeof CHAIN_KINDS)[number], percent: (ratio: string) => string): string {
  if (row.rates[kind].value === null) return `Not set: no approved ${kindLabel(kind).toLowerCase()} rate in force`;
  const denominator = RATIO_OF[kind];
  const ratio = denominator ? row.ratios.find((entry) => entry.numerator === kind && entry.denominator === denominator)?.ratio ?? null : null;
  return ratio === null ? MEANING[kind] : `${MEANING[kind]} · ${kindLabel(kind)} ÷ ${kindLabel(denominator as RateKind)}: ${percent(ratio)}`;
}

export interface RateLadderKpisProps {
  row: CapacityGapRowView;
  /** the profile with every rate version (Profiles & rates), for roles that open it */
  profileTo?: string;
}

/**
 * The profile's four chain rates as KPI cards (owner P01: label, icon and value; the meaning and the server's utilisation
 * ratio on hover); each opens the profile with its rate versions. A kind not set is "—", never estimated.
 */
export function RateLadderKpis({ row, profileTo }: RateLadderKpisProps) {
  const { digits } = useNumberFormat();
  const percent = (ratio: string) => formatRatio(ratio, 1, digits);
  return (
    <KpiCardGrid columns={4} testId="capacity-kpis">
      {CHAIN_KINDS.map((kind) => {
        const view = row.rates[kind];
        const tone: KpiIconTone = kind === 'sustained' ? 'info' : 'neutral';
        return (
          <KpiCard
            key={kind}
            label={kindLabel(kind)}
            value={view.value === null ? null : <Quantity value={view.value} uom={rateUnit(view)} />}
            icon={ICONS[kind]}
            iconTone={tone}
            caption={captionOf(row, kind, percent)}
            to={profileTo}
            testId={`capacity-kpi-${kind}`}
          />
        );
      })}
    </KpiCardGrid>
  );
}
