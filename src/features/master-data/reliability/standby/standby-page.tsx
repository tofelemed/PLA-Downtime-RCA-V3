import { useState } from 'react';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Button } from '@/features/ux-kit/controls/button';
import { Section } from '@/features/ux-kit/page-layout';
import { ActionIcon } from '@/lib/icons';
import { CardHeadEnd } from '../shared/card-head-end';
import { ProductionRulesPage } from '../shared/production-rules-layout';
import { useReliabilityFormat, type ReliabilityFormat } from '../shared/use-reliability-format';
import { StandbyMetricsSection } from './standby-metrics-section';
import { StandbyRegisterDialog } from './standby-register-form';
import { StandbyRegistrationsTable } from './standby-registrations-table';

const REGISTRATIONS = 'Registrations';

interface RegistrationsCardProps {
  format: ReliabilityFormat;
  canWrite: boolean;
  onRegister: () => void;
}

/** The registrations card: "Register standby" (primary, small) at the right end of its head, for standby writers. */
function RegistrationsCard({ format, canWrite, onRegister }: RegistrationsCardProps) {
  const register = canWrite ? (
    <Button size="sm" onClick={onRegister} data-testid="standby-register-new">
      <ActionIcon.add aria-hidden="true" />
      Register standby
    </Button>
  ) : null;
  return (
    <Section framed title={REGISTRATIONS} actions={register ? <CardHeadEnd title={REGISTRATIONS}>{register}</CardHeadEnd> : undefined} attributes={{ 'data-testid': 'standby-registrations' }}>
      <StandbyRegistrationsTable format={format} canWrite={canWrite} />
    </Section>
  );
}

/**
 * `/master-data/standby-equipment` (SME D9, page 47; Configuration › Production rules › Standby equipment, owner 14 Dec
 * 2026): spare pumps and standby compressors in three cards one under another — Registrations, then the Measures and
 * the demand / test / running Log entries of the header window. Standby writers register, retire and import;
 * master-data administrators read.
 */
export function StandbyEquipmentPage() {
  const { canWriteStandby } = useCapabilities();
  const format = useReliabilityFormat();
  const [registering, setRegistering] = useState(false);
  return (
    <ProductionRulesPage alsoAllowed={canWriteStandby}>
      <RegistrationsCard format={format} canWrite={canWriteStandby} onRegister={() => setRegistering(true)} />
      <StandbyMetricsSection format={format} canWrite={canWriteStandby} />
      {registering && <StandbyRegisterDialog format={format} onClose={() => setRegistering(false)} />}
    </ProductionRulesPage>
  );
}
