import type { GatewayConnectionForm, GatewayFormErrors } from '../model/gateway-form';

export interface StepProps {
  form: GatewayConnectionForm;
  errors: GatewayFormErrors;
  onChange: (patch: Partial<GatewayConnectionForm>) => void;
}
