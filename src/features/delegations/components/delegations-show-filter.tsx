import { BandSelect } from '@/features/pla-analytics/components/band-select';
import type { DelegationsShow } from './delegations-band';

const SHOWS: readonly DelegationsShow[] = ['in_force', 'all'];
const LABELS: Readonly<Record<DelegationsShow, string>> = { in_force: 'In force', all: 'All delegations' };

/**
 * The delegations card's one filter (owner 14 Dec 2026), in its head after the title: In force or All delegations,
 * named by its options and sized to them; the page keeps it in the URL (`?show=all`, In force = no key).
 */
export function DelegationsShowFilter({ show, onChange }: { show: DelegationsShow; onChange: (next: DelegationsShow) => void }) {
  return <BandSelect<DelegationsShow> id="delegations-show" label="Show" value={show} options={SHOWS} labelOf={(value) => LABELS[value]} onChange={onChange} widthClass="w-auto" />;
}
