import { Link } from 'react-router-dom';
import { DerivedStopPreview } from '@/features/master-data/reliability/policy/derived-stop-preview';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { FLAT_EXIT } from '../components/band-links';
import { IntegrationCard } from '../components/integration-card';
import { DERIVED_STOPS_HELP, REMAINING_SETUP_HELP } from './model/setup-help';

interface ReadinessProps {
  unitId: string;
  timezone: string;
}

const REMAINING: ReadonlyArray<{ label: string; to: (unitId: string) => string }> = [
  // the card's name on Stop and plan policy (page 51 fix round 4, 51.2); the link opens that page for the unit
  { label: 'Stop detection', to: (unitId) => `/master-data/stop-policy?unitId=${unitId}` },
  { label: 'Profiles and approved rates', to: () => '/setup/profiles' },
  { label: 'Published calendars', to: () => '/setup/calendars' },
  { label: 'Plans and period accounting', to: () => '/planning' },
  { label: 'Valuation', to: () => '/finance' },
];

function RemainingSetup({ unitId }: { unitId: string }) {
  return (
    <IntegrationCard title="Remaining setup" help={REMAINING_SETUP_HELP}>
      <nav aria-label="Remaining extruder setup" className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {REMAINING.map((link) => (
          <Link key={link.label} className={FLAT_EXIT} to={link.to(unitId)}>
            {link.label}
            <ExitGlyph />
          </Link>
        ))}
      </nav>
    </IntegrationCard>
  );
}

/**
 * The chosen unit's readiness (page 56 C21): one framed card each, one help each. Signals, the approved output source
 * and the stored state coverage went with the `measurement` topic (owner 12 Dec 2026).
 */
export function UnitReadiness({ unitId, timezone }: ReadinessProps) {
  return (
    <div className="space-y-4">
      <IntegrationCard title="Derived stops and slowdowns" help={DERIVED_STOPS_HELP}>
        <DerivedStopPreview key={unitId} unitId={unitId} timezone={timezone} />
      </IntegrationCard>
      <RemainingSetup unitId={unitId} />
    </div>
  );
}
