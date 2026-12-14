import { useState } from 'react';
import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { useSimulateRule } from '@/api/v2/queries/rules';
import type { RulesSchemaView, RuleView } from '@/api/v2/types/rules';
import { Button } from '@/features/ux-kit/controls/button';
import { NativeSelect } from '@/features/integration-console/components/native-select';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { Section } from '@/features/ux-kit/page-layout';
import { AdminRefusalAlert } from '../components/admin-refusal-alert';
import { SimulationResult } from './simulation-result';

const PRESETS = [
  { value: '24', label: 'Last 24 hours' },
  { value: '168', label: 'Last 7 days' },
  { value: '720', label: 'Last 30 days' },
];

interface SimulationFieldsProps {
  hours: string;
  setHours: (value: string) => void;
  unitId: string;
  setUnitId: (value: string) => void;
  version: string;
  setVersion: (value: string) => void;
  versions: ReadonlyArray<{ value: string; label: string }>;
}

/** Window, unit and definition, named by their options and sized to their content (owner 14 Dec 2026). */
function SimulationFields({ hours, setHours, unitId, setUnitId, version, setVersion, versions }: SimulationFieldsProps) {
  const units = useUnits();
  return (
    <>
      <div><NativeSelect id="sim-window" testId="sim-window" ariaLabel="Window" value={hours} onChange={setHours} options={PRESETS} /></div>
      <div><NativeSelect id="sim-unit" testId="sim-unit" ariaLabel="Unit" value={unitId} onChange={setUnitId} placeholder="All units in scope" options={flattenPages(units.data?.pages).map((unit) => ({ value: unit.id, label: unit.name }))} /></div>
      <div><NativeSelect id="sim-version" testId="sim-version" ariaLabel="Definition" value={version} onChange={setVersion} options={versions} /></div>
    </>
  );
}

function versionOptions(rule: RuleView) {
  return [
    ...(rule.draft ? [{ value: 'draft', label: 'Draft (not active)' }] : []),
    ...Array.from({ length: rule.activeVersion ?? 0 }, (_, index) => {
      const number = (rule.activeVersion ?? 0) - index;
      return { value: String(number), label: `Version ${number}${number === rule.activeVersion ? ' (in force)' : ''}` };
    }),
  ];
}

/**
 * Simulation step (NFR02): the server runs the draft (or a chosen version) over stored events of the window and records
 * the run; the "Result" card shows its counts and sample diffs as returned. Owner 14 Dec 2026: the framed "Simulation"
 * card holds the window, unit and definition and "Run simulation" (small) in its head.
 */
export function SimulationPanel({ rule, schema }: { rule: RuleView; schema: RulesSchemaView }) {
  const { canAuthorRules } = useCapabilities();
  const simulate = useSimulateRule();
  const [hours, setHours] = useState('168');
  const [unitId, setUnitId] = useState('');
  const [version, setVersion] = useState(rule.draft ? 'draft' : String(rule.activeVersion ?? ''));
  const versions = versionOptions(rule);
  const run = () => {
    const now = Date.now();
    simulate
      .submit({
        id: rule.id,
        body: {
          from: new Date(now - Number(hours) * 3_600_000).toISOString(),
          to: new Date(now).toISOString(),
          ...(unitId ? { unitIds: [unitId] } : {}),
          ...(version && version !== 'draft' ? { version: Number(version) } : {}),
        },
      })
      .catch(() => undefined);
  };
  if (!canAuthorRules) return <DataState state="no-permission" detail="Rule authors run simulations." />;
  const head = (
    <>
      <SimulationFields hours={hours} setHours={setHours} unitId={unitId} setUnitId={setUnitId} version={version} setVersion={setVersion} versions={versions} />
      <Button size="sm" onClick={run} disabled={simulate.isPending || versions.length === 0} data-testid="sim-run">
        Run simulation
      </Button>
    </>
  );
  return (
    <div className="space-y-4" data-testid="simulation-panel">
      <Section framed title="Simulation" actions={head}>
        {simulate.error ? <AdminRefusalAlert error={simulate.error} /> : null}
      </Section>
      {simulate.data && <SimulationResult result={simulate.data} schema={schema} />}
    </div>
  );
}
