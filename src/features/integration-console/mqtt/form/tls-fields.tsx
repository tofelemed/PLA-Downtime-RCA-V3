import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/features/ux-kit/controls/input';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { Field } from '../../components/field';
import { NativeSelect } from '../../components/native-select';
import { TLS_MODES, type TlsMode } from '../model/mqtt-form';
import type { FormProps } from './form-props';

const MODE_LABELS: Record<TlsMode, string> = {
  system: 'System trust store',
  caPem: 'CA certificate pasted (PEM)',
  caRef: 'CA certificate by secret reference',
  insecure: 'Insecure: no certificate verification (dev only, logged on every connect)',
};

const SERVERNAME_RULE = 'The name the certificate is checked against. Only honored for brokers given by IP address (mqtt.js uses the URL host otherwise).';

/** TLS trust block of an mqtts:// broker: exactly one trust mode; the PEM may never hold a private key. Rules on hover. */
export function TlsFields({ form, errors, onChange }: FormProps) {
  return (
    <fieldset className="space-y-3 rounded-md border p-3" data-testid="mqtt-tls">
      <legend className="px-1 text-sm font-medium">TLS (mqtts://)</legend>
      <div className="flex items-end gap-2">
        <Field id="mqtt-tls-mode" label="Trust mode" error={errors.tlsMode} className="w-80 max-w-full">
          <NativeSelect size="form" id="mqtt-tls-mode" testId="mqtt-tls-mode" value={form.tlsMode} options={TLS_MODES.map((mode) => ({ value: mode, label: MODE_LABELS[mode] }))} onChange={(mode) => onChange({ tlsMode: mode as TlsMode })} />
        </Field>
        {form.tlsMode === 'insecure' && <WarnGlyph tone="danger" className="mb-2" text="Insecure mode disables certificate verification; Traverse Forge refuses it outside development." />}
      </div>
      {form.tlsMode === 'caPem' && (
        <Field id="mqtt-ca-pem" label="CA certificate (PEM)" error={errors.caPem}>
          <Textarea id="mqtt-ca-pem" rows={5} className="max-w-xl font-mono text-xs" title="BEGIN CERTIFICATE block(s) only, at most 64 KB; never a private key." value={form.caPem} onChange={(event) => onChange({ caPem: event.target.value })} />
        </Field>
      )}
      {form.tlsMode === 'caRef' && (
        <Field id="mqtt-ca-ref" label="CA secret reference" error={errors.caRef}>
          <Input id="mqtt-ca-ref" className="w-96 max-w-full font-mono" title="secrets:<id> of a stored CA certificate." value={form.caRef} onChange={(event) => onChange({ caRef: event.target.value })} />
        </Field>
      )}
      {form.tlsMode !== 'system' && (
        <Field id="mqtt-servername" label="Server name override (SNI, optional)" error={errors.servername}>
          <Input id="mqtt-servername" className="w-72 max-w-full" title={SERVERNAME_RULE} value={form.servername} onChange={(event) => onChange({ servername: event.target.value })} />
        </Field>
      )}
    </fieldset>
  );
}
