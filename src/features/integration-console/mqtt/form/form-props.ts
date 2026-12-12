import type { GatewayConnectionForm, GatewayFormErrors } from '../model/gateway-form';

export interface FormProps {
  form: GatewayConnectionForm;
  errors: GatewayFormErrors;
  onChange: (patch: Partial<GatewayConnectionForm>) => void;
}
