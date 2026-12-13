import type { ProductionEventView } from '@/api/v2/types/events';
import { useAssetDirectory } from '@/api/v2/queries/assets';
import { useAssetNames } from '@/features/ux-kit/labels';
import type { EventFormState } from '../hooks/use-event-form';
import type { SourceOverrides } from '../hooks/use-source-overrides';
import { assetLabel, impactBasisText } from '../model/impact-basis';
import { otSourceText } from '../model/source-ownership';
import { ImpactFields } from './impact-fields';
import { SourceOwnedField } from './source-owned-field';

export interface ImpactSectionProps {
  form: EventFormState;
  overrides: SourceOverrides;
  event: ProductionEventView | null;
}

/**
 * The impact of a stop with its stored basis on the label's hover (Marun E2E 1.5); a source-owned impact stays locked
 * until the section's Override. The basis is the server's `impactBasis`, never the source label.
 */
export function ImpactSection({ form, overrides, event }: ImpactSectionProps) {
  const assets = useAssetNames();
  const directory = useAssetDirectory();
  const { values } = form;
  if (values.physicalType !== 'downtime') return <ImpactFields form={form} />;
  const basisText = impactBasisText({
    basis: values.impactBasis,
    sourceKind: event?.sourceKind ?? null,
    source: event?.source ?? null,
    assetName: values.assetId ? (assetLabel(directory.assets.find((a) => a.id === values.assetId)) ?? assets.nameOf(values.assetId)) : null,
  });
  return (
    <SourceOwnedField fields={['impactMode']} overrides={overrides}>
      <ImpactFields form={form} basisText={basisText && otSourceText(basisText)} />
    </SourceOwnedField>
  );
}
