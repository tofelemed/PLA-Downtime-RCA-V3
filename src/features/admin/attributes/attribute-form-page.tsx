import { useParams } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageGate } from '../shared/page-gate';
import { NewAttributePage } from './attribute-new';
import { AttributeRecord } from './attribute-record';

/**
 * `/admin/attributes/new?level=Unit` (the step form) and `/admin/attributes/:attributeId` (the attribute's facts, Edit in
 * a dialog), both "Admin panel › …" (owner 14 Dec 2026).
 */
export function AttributeFormPage() {
  const { canReachAdminPanel } = useCapabilities();
  const { attributeId } = useParams();
  return (
    <PageGate title="Custom attribute" allowed={canReachAdminPanel} deniedText="Your roles in this plant do not include Custom attribute." eyebrow="Administration">
      {attributeId ? <AttributeRecord id={attributeId} /> : <NewAttributePage />}
    </PageGate>
  );
}
