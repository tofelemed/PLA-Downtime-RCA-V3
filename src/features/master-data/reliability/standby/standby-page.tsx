import { useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import { resolveView, viewHref, type ViewMode } from '@/features/pla-analytics/model/view-modes';
import { AddDialog, useAddDialog } from '@/features/ux-kit/add-dialog';
import { PageFootStrip } from '@/features/ux-kit/band';
import { Section } from '@/features/ux-kit/page-layout';
import { useLatestLinkClick } from '@/features/ux-kit/use-latest-link-click';
import { ActionIcon } from '@/lib/icons';
import { MasterDataLayout } from '../../components/master-data-layout';
import { useReliabilityFormat, type ReliabilityFormat } from '../shared/use-reliability-format';
import { registrationsHelp } from './standby-help';
import { StandbyMetricsSection } from './standby-metrics-section';
import { StandbyRegisterForm } from './standby-register-form';
import { StandbyRegistrationsTable } from './standby-registrations-table';

/** Two distinct questions (page 47 ruling 19): which equipment is on standby duty, and how it performed in a window. */
const VIEWS: readonly ViewMode[] = [
  { value: 'registrations', label: 'Registrations' },
  { value: 'measures', label: 'Measures' },
];
const VIEW_CHOICE = { param: 'view', options: VIEWS };

interface RegistrationsViewProps {
  format: ReliabilityFormat;
  canWrite: boolean;
  onRegister: () => void;
}

/**
 * The Registrations view: one framed card with "Register standby" in its head, then "Next: Measures →". The view row
 * already names the view, so the card's title is for screen readers only (UI review 47.5).
 */
function RegistrationsView({ format, canWrite, onRegister }: RegistrationsViewProps) {
  const location = useLocation();
  const latestClick = useLatestLinkClick();
  const register = canWrite ? (
    <Button onClick={onRegister} data-testid="standby-register-new">
      <ActionIcon.add aria-hidden="true" />
      Register standby
    </Button>
  ) : undefined;
  return (
    <>
      <Section framed titleHidden title="Registrations" actions={register} help={registrationsHelp()} attributes={{ 'data-testid': 'standby-registrations' }}>
        <StandbyRegistrationsTable format={format} canWrite={canWrite} />
      </Section>
      <PageFootStrip next={{ to: viewHref(location, VIEW_CHOICE, 'measures'), label: 'Measures', onClick: latestClick((address) => viewHref(address, VIEW_CHOICE, 'measures')) }} />
    </>
  );
}

/**
 * `/master-data/standby-equipment` (SME D9, page 47): spare pumps and standby compressors in two views — Registrations,
 * and Measures with the window in its band and the demand / test / running log below. Standby writers register,
 * retire and import; master-data administrators read.
 */
export function StandbyEquipmentPage() {
  const { canWriteStandby } = useCapabilities();
  const format = useReliabilityFormat();
  const adding = useAddDialog();
  const location = useLocation();
  const view = resolveView(VIEWS, new URLSearchParams(location.search).get('view'));
  return (
    <MasterDataLayout title="Standby equipment" eyebrow="Configuration" alsoAllowed={canWriteStandby}>
      <ViewRow param="view" options={VIEWS} label="Standby views" />
      {view === 'measures' ? (
        <StandbyMetricsSection format={format} canWrite={canWriteStandby} />
      ) : (
        <RegistrationsView format={format} canWrite={canWriteStandby} onRegister={adding.open} />
      )}
      <AddDialog open={adding.isOpen} onOpenChange={adding.setOpen} title="Register standby equipment" testId="standby-register-dialog">
        <StandbyRegisterForm format={format} onSaved={adding.saved} onCancel={adding.close} />
      </AddDialog>
      {adding.resultElement}
    </MasterDataLayout>
  );
}
